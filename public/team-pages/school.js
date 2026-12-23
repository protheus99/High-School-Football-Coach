// The school pages' template and loader (written by hand). One shared page serves every school:
//   /team_page/?state=texas&school=cypress-lakes   "Can you help ... win state?"
//   /start/?state=texas&school=cypress-lakes       "what to expect", then New Game
// The shells (public/team_page/index.html and public/start/index.html, written by scripts/team-pages/build.mjs) ask for
// the school's class file in their <head>; this script fills the page from it (public/school-data/, written by
// scripts/hub-pages/build.mjs). Everything up to "In the browser" is plain functions from data to HTML, with no browser
// calls: the build and the tests (src/sim/tests/schoolPages.test.ts) run them in Node.
// Copy rules: written for the team's fans, no game terms, never the word "bracket", never the number of states, and
// nothing that reads like a real coaching job.

export const SITE = 'https://footballcoachgame.com';
export const FINE = 'Football Coach High School Edition is an independent game, not affiliated with or endorsed by any school or athletic association. All players, games and results are fictional.';
export const NOTE = 'Simulated results from Football Coach, these results are for entertainment only and are not linked to real games or any prediction.';
export const NEUTRAL = { title: 'Find your school · Football Coach High School Edition', description: 'A high school football game: find your school, take over the program and win state.' };

const MAX_MATES = 8; // a longer district names the 8 nearest in the forecast and counts the rest
const GOLD = '#FBBF24';

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const slugify = (text) => String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
/** The name as fans say it ("Auburn" for Auburn High), for sentences: the data gives it where it differs. */
const sayName = (s) => s.say ?? s.name;
const listWords = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const link = (href, text) => (href ? `<a href="${esc(href)}">${esc(text)}</a>` : esc(text));
const article = (word) => (/^([AEIO]|8)/.test(word) ? 'an' : 'a');

export const pagePath = (state, address) => `/team_page/?state=${slugify(state)}&school=${address}`;
export const startPath = (state, address) => `/start/?state=${slugify(state)}&school=${address}`;
export const gamePath = (state, address) => `/?state=${slugify(state)}&school=${address}&src=team_page`;

/** "2 of 10" / "1 in 48" / "0 of 10,000": the class pages' chance words. */
export function chanceWords(p) {
  if (p * 10000 < 1) return '0 of 10,000';
  if (p >= 0.95) return '9 of 10';
  if (p >= 0.25) return `${Math.round(p * 10)} of 10`;
  const n = 1 / p;
  let step = 1;
  for (const st of [1, 5, 10, 50, 100, 500]) if (n >= st * 10) step = st;
  return `1 in ${(Math.round(n / step) * step).toLocaleString('en-US')}`;
}
/** "1 in 5,000", "3 in 10": the same chance inside a sentence. */
const odds = (p) => chanceWords(p).replace(' of ', ' in ');
const nth = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;

// ---------- Colors: the school's own, kept readable ----------

const rgb = (hex) => [16, 8, 0].map((k) => (parseInt(hex.slice(1), 16) >> k) & 255);
const shade = (hex, keep) => '#' + rgb(hex).map((v) => Math.round(v * keep).toString(16).padStart(2, '0')).join('').toUpperCase();
const brightness = (hex) => rgb(hex).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0) / 255;
const light = (hex) => rgb(hex).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
/** The contrast between two colors (WCAG): 4.5 reads at any size, 3 reads for large text. */
export const contrast = (a, b) => {
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
/** The color darkened to `keep`, and further until white text on it reaches the contrast asked for. */
const readable = (hex, keep, min) => {
  let k = keep;
  while (contrast(shade(hex, k), '#FFFFFF') < min) k -= 0.04;
  return shade(hex, k);
};

/** The page's colors. A school with no colors on file gets the neutral theme, never made-up colors. */
export function theme(s) {
  const primary = s.colors?.[0] ?? '#334155';
  const second = s.colors?.[1] ?? GOLD;
  const field = readable(primary, 0.72, 5.1); // gold reads on it too
  const accent = brightness(second) > 0.45 && second.toUpperCase() !== '#FFFFFF' && contrast(second, field) >= 3 ? second : GOLD;
  // On the white cards: the school's color, or amber where it would vanish or look black
  const edge = !s.colors || brightness(primary) < 0.08 ? '#B45309' : readable(primary, 1, 4.5);
  return { field, accent, edge, style: `--sc:${primary};--field:${field};--accent:${accent};--edge:${edge}` };
}

// ---------- The page ----------

const SCENARIO = { POWER: 'POWERHOUSE', RECLAIM: 'RECLAIM' };
export const scenarioOf = (s) => SCENARIO[s.group] ?? 'OPEN';
/** A class whose champion isn't a state champion (California's sections, private leagues) "wins the title". */
const winOf = (cls, s) => s.goal ?? cls.win;
const isTitle = (cls, s) => winOf(cls, s) === 'win the title';
const goalOf = (cls, s) => (s.group === 'POWER' ? 'build a dynasty' : winOf(cls, s));
const venueOf = (cls, s) => s.venue ?? cls.venue;
/** "North (Akron)" where the state has another North. */
const listName = (x) => (x.twin ? `${sayName(x)} (${x.city})` : sayName(x));

/** The schools nearest in the forecast, by place in the list, so every school is some neighbor's neighbor. */
function nearest(schools, s, count) {
  const ranked = [...schools].sort((a, b) => a.rank - b.rank);
  const at = ranked.indexOf(s);
  const near = new Set(
    ranked
      .map((x, i) => ({ x, gap: Math.abs(i - at) }))
      .filter(({ x }) => x !== s)
      .sort((a, b) => a.gap - b.gap)
      .slice(0, count)
      .map(({ x }) => x)
  );
  return schools.filter((x) => near.has(x));
}

/** The schools the page links to: its district mates (8 at most), or its nearest classmates when it has none. */
export function neighbors(cls, s) {
  const district = cls.schools.filter((x) => x.d === s.d);
  if (!cls.districts[s.d].phrase || district.length < 2) return { near: true, mates: nearest(cls.schools, s, 5), more: 0, district: cls.districts[s.d].phrase };
  const mates = nearest(district, s, MAX_MATES);
  return { mates, more: district.length - 1 - mates.length, district: cls.districts[s.d].phrase };
}

function whereHtml(cls, s) {
  const { mates, more, district, near } = neighbors(cls, s);
  const names = mates.map((x) => link(cls.closed ? null : pagePath(cls.state, x.a), listName(x)));
  const name = esc(sayName(s));
  const inClass = link(cls.clsHref ?? cls.stateHref, cls.cls);
  const all = more ? [...names, `${more} more school${more === 1 ? '' : 's'}`] : names;
  // Level 3 of the wording test says it's a game here too: search engines quote this paragraph
  let text = `${variantOf(cls.state, s.a).level ? 'In the game, ' : ''}${name} plays in ${inClass}${district ? `, ${esc(district)}` : ''}`;
  if (!names.length) text += '.';
  else if (near) text += `. In Football Coach’s 2027 forecast, the school${names.length === 1 ? '' : 's'} closest to them ${names.length === 1 ? 'is' : 'are'} ${listWords(names)}.`;
  else text += `, with ${listWords(all)}.`;
  return `  <section class="where">
    <h2>${s.mascot ? `Where the ${esc(s.mascot)} play` : `Where ${name} plays`}</h2>
    <p>${text.replace(/\.(<\/a>)?\.$/, '.$1')}</p>
  </section>`;
}

function previewHtml(cls, s) {
  const rank = `${nth(s.rank)} of ${cls.n}`;
  const district = cls.districts[s.d].phrase;
  const tiles = [
    [chanceWords(s.po), 'seasons make the playoffs'],
    district ? [chanceWords(s.dt), `seasons win the ${cls.unit}`] : [rank, `in ${cls.clsShort}’s forecast`],
    [chanceWords(s.title), `seasons ${cls.win}${district ? ` (${rank} in ${cls.clsShort})` : ''}`],
    ...(s.record ? [[s.record, 'a typical regular season']] : [])
  ];
  const forecast = cls.clsHref ? `the ${link(cls.clsHref, `${cls.clsShort} forecast`)} has every school’s chances` : 'every school played every game';
  return `  <section class="preview">
    <div class="hd"><h2>2027 preview</h2><span class="tag">${esc(s.label)}</span></div>
    <p class="lede">We played Football Coach’s 2027 season 10,000 times; ${forecast}. In the game, ${esc(sayName(s))}…</p>
    <div class="tiles">
${tiles.map(([big, small]) => `      <div class="tile"><b>${esc(big)}</b><span>${esc(small)}</span></div>`).join('\n')}
    </div>
    <p class="note">${esc(NOTE)}</p>
  </section>`;
}

const recruit = 'Find the best prospects and convince them to join your school. Call the plays on Friday night.';
function closeLine(cls, s) {
  if (s.group === 'POWER') return `${recruit} Win state, win it again, and chase a national title.`;
  const venue = venueOf(cls, s);
  return `${recruit} Win the playoffs and lift the ${isTitle(cls, s) ? 'trophy' : 'state trophy'}${venue ? ` at ${venue}` : ''}.`;
}

/** The story card opens like the page's description (search engines often quote it): the level's opener and lead. */
function leadIn(cls, s) {
  const who = s.mascot ? the(s.mascot) : sayName(s).replace(/\.$/, '');
  return `${leadSentence(variantOf(cls.state, s.a), who)} `;
}

/** The school page's <main>. */
export function schoolHtml(cls, s) {
  const button = (spot) => `<a class="play" data-spot="${spot}" href="${esc(startPath(cls.state, s.a))}">🏈 Coach ${esc(s.btn)} now</a>`;
  return `  <section class="hero">
    <h1>Can you help <em>${esc(s.head)}</em> ${esc(goalOf(cls, s))}?</h1>
    ${button('top')}
  </section>
  <section class="story">
    <h2>${esc(s.story.h)}</h2>
    <p class="legacy">${esc(leadIn(cls, s))}${esc(s.story.l)}</p>
    <p class="push">${esc(s.story.p)}</p>
  </section>
  <section class="go">
    <h2>You can do it.</h2>
    <p>${esc(closeLine(cls, s))}</p>
  </section>
${whereHtml(cls, s)}
${previewHtml(cls, s)}
  <section class="go again">
    <h2>Beat the odds.</h2>
    <p>Those 10,000 seasons were played without you. Take over ${s.mascot ? `the ${esc(s.mascot)}` : esc(sayName(s))} and write a different ending.</p>
    ${button('bottom')}
  </section>
  <p class="fine">${FINE}</p>`;
}

/** The start step's <main>. */
export function startHtml(cls, s) {
  const venue = venueOf(cls, s);
  const at = venue ? ` at ${venue}` : '';
  const steps = [
    ['Build your team', 'Find prospects, set the depth chart, pick your strategy.'],
    ['Coach them up', 'Run practice and set the tone for the season.'],
    ['Take the field', 'Call the plays on Friday night.'],
    ['Lead them to glory', s.group === 'POWER' ? `Win state${at}, then win it again.` : `Win the playoffs and lift the trophy${at}.`]
  ];
  return `  <section class="hero">
    <a class="logo" href="/"><img src="/logo/football-coach-logo.webp" alt="Football Coach High School Edition" width="840" height="459" /></a>
    <h1>Welcome to <em>${esc(s.head)}</em>, Coach.</h1>
  </section>
  <section class="steps">
    <ol class="season">
${steps.map(([b, line], i) => `      <li><span class="n">${i + 1}</span><div><b>${esc(b)}</b><span class="t">${esc(line)}</span></div></li>`).join('\n')}
    </ol>
    <a class="play" data-spot="start" href="${esc(gamePath(cls.state, s.a))}&amp;v=page">🏈 Let’s go</a>
    <p class="next">Next: name your coach and you’re on the sideline.</p>
  </section>`;
}

// ---------- What search engines read ----------

const EDITION = 'Football Coach High School Edition';

// The wording test (docs/SEO-TEST.md, which gives the variants their numbers): 2 levels, "plain" and "says game", and
// at each the same 3 title patterns and 3 description patterns. A school page has one level for both, one title and
// one description, picked by its address alone, so they never change while the test runs and a Search Console export
// can be sorted by them. Don't change any words until the results are read.
/** step: added to a pattern's first number (the numbers in between were the dropped "Coach Mode" level). */
export const LEVELS = [
  { step: 0, title: '', desc: '' },
  { step: 2, title: 'Football Game: ', desc: 'High school football game: ' }
];
export const TITLES = [
  { first: 1, text: (school, goal) => `Can you help ${school} ${goal}?` },
  { first: 7, text: (school, goal) => `Can ${school} ${goal}?` },
  { first: 10, text: (school, goal) => `At ${school}, think you can ${goal}?` }
];
export const DESCRIPTIONS = [
  { first: 1, lead: (team) => `Take over ${team}`, close: 'Can you do better?' },
  // "Can you change that?" reads backwards after good odds
  { first: 4, lead: (team) => `Coach ${team}`, close: 'Can you change that?', favorite: 'Can you finish the job?' },
  { first: 10, lead: (team) => `Build ${team} your way`, close: 'Make it happen.' }
];
const GOOD_ODDS = 0.35; // shown as "4 in 10" or better

/** A school's variants: level 0 or 1, t and d the places in TITLES and DESCRIPTIONS, title and desc their numbers. */
export function variantOf(state, address) {
  let h = 2166136261;
  for (const ch of `${slugify(state)}/${address}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  // Mixed once more, so the three picks don't move together
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  const cell = ((h ^ (h >>> 13)) >>> 0) % (LEVELS.length * TITLES.length * DESCRIPTIONS.length);
  const d = cell % DESCRIPTIONS.length;
  const t = Math.floor(cell / DESCRIPTIONS.length) % TITLES.length;
  const level = Math.floor(cell / (DESCRIPTIONS.length * TITLES.length));
  const number = (letter, pattern) => `${letter}${String(pattern.first + LEVELS[level].step).padStart(2, '0')}`;
  return { level, t, d, title: number('T', TITLES[t]), desc: number('D', DESCRIPTIONS[d]) };
}

/** The school in a title. A name other states use too ("Lincoln High School") says its state, so no two titles match. */
const titleName = (cls, s) => (s.shared ? `${s.head}${s.twin ? ',' : ' in'} ${cls.state}` : s.head);

/** The level's opener and the pattern, with no site name after it (owner, 2026-12-23: Google drops it anyway). */
function titleText(cls, s, v) {
  return `${LEVELS[v.level].title}${TITLES[v.t].text(titleName(cls, s), winOf(cls, s))}`;
}

const the = (name) => (/^the /i.test(name) ? name : `the ${name}`);

/** The first sentence says it's a game at every level: "High school football game:" already has. */
const leadSentence = (v, team) => `${LEVELS[v.level].desc}${DESCRIPTIONS[v.d].lead(team)}${v.level ? '' : ' in this game'}.`;

/** What you do, the sim's odds in words, and a closing line. A number always says it's from the sim. */
function descriptionText(cls, s, v) {
  const pattern = DESCRIPTIONS[v.d];
  const bare = sayName(s);
  const team = `${s.mascot ? the(`${bare} ${s.mascot}`) : bare}${s.twin ? ` of ${s.city}` : ''}`.replace(/\.$/, '');
  const close = s.title >= GOOD_ODDS ? pattern.favorite ?? pattern.close : pattern.close;
  const chance = s.title > 0 ? odds(s.title) : null;
  const make = (c, year) => {
    const fact = chance
      ? `Our ${year}sim gives ${s.mascot ? 'them' : 'the school'} ${/^(8|11|18)\b/.test(chance) ? 'an' : 'a'} ${chance} shot at the ${c} title.`
      : `In 10,000 runs of our ${year}sim, ${s.mascot ? 'they' : 'the school'} never won the ${c} title.`;
    return `${leadSentence(v, team)} ${fact} ${close}`;
  };
  // About as much as a search result shows: a long one drops the state from the class (a shared name keeps it), then the year
  const short = s.shared ? cls.cls : cls.clsShort;
  const tries = [make(cls.cls, '2027 '), make(short, '2027 '), make(short, '')];
  return tries.find((x) => x.length <= 155) ?? tries[2];
}

/** Every tag in the <head> that belongs to the school. */
export function schoolMeta(cls, s) {
  const bare = sayName(s);
  const variant = variantOf(cls.state, s.a);
  const canonical = SITE + pagePath(cls.state, s.a);
  const trail = [['Football Coach', `${SITE}/`], [cls.state, SITE + cls.stateHref], ...(cls.clsHref ? [[cls.clsShort, SITE + cls.clsHref]] : []), [bare, canonical]];
  return {
    title: titleText(cls, s, variant),
    description: descriptionText(cls, s, variant),
    canonical,
    noindex: !!(s.noindex || cls.closed), // closed: scripts/hub-pages/closed.json
    breadcrumbs: { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: trail.map(([n, item], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item })) }
  };
}

// ---------- No such school, or no connection ----------

const findCard = (href, title, text, button) => `  <section class="go again">
    <h2>${esc(title)}</h2>
    <p>${esc(text)}</p>
    <a class="play" href="${esc(href)}">🏈 ${esc(button)}</a>
  </section>
  <p class="fine">${FINE}</p>`;

/** "We couldn't find that school.", with the state's schools of that name. index: the state's file, or null for an unknown state. */
export function notFoundHtml(index, address) {
  const same = index?.clashes?.[address] ?? [];
  const list = same.length
    ? `  <section class="where same">
    <h2>${esc(index.state)} has ${same.length} schools called ${esc(same[0].name)}</h2>
    <ul>
${same.map((x) => `      <li>${link(pagePath(index.state, x.a), `${x.name}${x.city ? ` (${x.city})` : ''}`)} · ${esc(x.cls)}</li>`).join('\n')}
    </ul>
  </section>
`
    : '';
  return `  <section class="hero">
    <h1>We couldn’t find that school.</h1>
    <p class="why">${same.length ? `More than one school in ${esc(index.state)} has that name.` : 'The link may be old, or the name is spelled another way.'}</p>
  </section>
${list}${findCard(index ? `/${slugify(index.state)}/` : '/', 'Pick any school.', 'Every real high school in Football Coach is waiting for a coach.', 'Find a school')}`;
}

/** The data didn't arrive: the button to New Game still works. */
export function failedHtml(state, address) {
  return `  <section class="hero">
    <h1>This page didn’t load.</h1>
    <p class="why">Check your connection and reload the page, or go straight to the game.</p>
  </section>
${findCard(state && address ? gamePath(state, address) : '/', 'Ready to coach?', 'The game opens with this school picked.', 'Open the game')}`;
}

// ---------------------------------------------------------------------------------------------------------------
// In the browser: the shells mark <html data-school-page>
// ---------------------------------------------------------------------------------------------------------------

function setTag(selector, tag, attrs) {
  let el = document.head.querySelector(selector);
  if (!el) document.head.appendChild((el = document.createElement(tag)));
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
}
const noindex = () => setTag('meta[name="robots"]', 'meta', { name: 'robots', content: 'noindex, follow' });

async function fill() {
  const main = document.querySelector('main');
  const start = document.documentElement.dataset.schoolPage === 'start';
  const { state, address, data } = window.schoolPage; // set by the shell's <head>
  const show = (html) => {
    main.innerHTML = html;
    main.removeAttribute('aria-busy');
  };
  let found;
  try {
    found = await data; // { index, cls }: index null for an unknown state, cls null for an unknown school
  } catch (e) {
    document.body.classList.remove('start');
    return show(failedHtml(state, address));
  }
  const s = found.cls?.schools.find((x) => x.a === address);
  if (!s) {
    document.title = 'School not found · Football Coach';
    noindex();
    document.body.classList.remove('start');
    return show(notFoundHtml(found.index, address));
  }
  const { cls } = found;
  const look = theme(s);
  document.body.setAttribute('style', look.style);
  setTag('meta[name="theme-color"]', 'meta', { name: 'theme-color', content: look.field });
  const variant = variantOf(cls.state, s.a);
  Object.assign(document.body.dataset, { wording: `${variant.title}-${variant.desc}`, state: cls.state, school: s.a, scenario: scenarioOf(s), game: gamePath(cls.state, s.a), page: start ? 'start' : 'team' });
  if (start) document.title = `Welcome to ${s.head}, Coach · ${EDITION}`;
  else {
    const meta = schoolMeta(cls, s);
    document.title = meta.title;
    setTag('meta[name="description"]', 'meta', { name: 'description', content: meta.description });
    setTag('link[rel="canonical"]', 'link', { rel: 'canonical', href: meta.canonical });
    if (meta.noindex) noindex();
    const crumbs = document.createElement('script');
    crumbs.type = 'application/ld+json';
    crumbs.textContent = JSON.stringify(meta.breadcrumbs);
    document.head.appendChild(crumbs);
  }
  show(start ? startHtml(cls, s) : schoolHtml(cls, s));
  // The buttons' test, the events and the cookie question: the same script as before, once the page is in place
  const script = document.createElement('script');
  script.src = '/team-pages/team.js';
  document.body.appendChild(script);
}

if (typeof document !== 'undefined' && document.documentElement.dataset.schoolPage) fill();
