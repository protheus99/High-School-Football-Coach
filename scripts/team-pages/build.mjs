// Writes the school pages. Run it after changing team.css, school.js, the teams below or their stories:
// `node scripts/team-pages/build.mjs` (scripts/hub-pages/build.mjs runs it too).
// 1. The two shared pages that serve every school (docs/DYNAMIC-SCHOOL-PAGES-PLAN.md): public/team_page/index.html and
//    public/start/index.html. They hold only what is the same for every school; public/team-pages/school.js fills them
//    in the visitor's browser from public/school-data/.
// 2. Until the release that redirects them to the shared page, the 5 first pages as files of their own:
//    public/<state>/<school>/index.html ("Can you help ... win state?") and its start/ page ("what to expect", then New
//    Game). Their stories are in scripts/data/school-stories.json, which the shared page shows as well.
// The team page's "Where they play" and "2027 preview" cards come from scripts/team-pages/cards.json, which
// scripts/hub-pages/build.mjs writes (and then runs this script), so the numbers match the class pages. Layout approved
// in the "School page links up" mockup (2026-12-12): no logo, the button under the headline so it shows as the page
// opens on any phone, "You can do it." without a button, the two cards, then a second button ("Beat the odds.").
// The pages share public/team-pages/team.css and team.js. Copy rules: written for the team's fans, no game terms or
// stats, never the word "bracket", never the number of states.
import { execFileSync } from 'child_process';
import { createHash } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SITE = 'https://footballcoachgame.com';

// The state's data file in src/data (the same list the game plays)

const CLOSE = (venue) => `Find the best prospects and convince them to join your school. Call the plays on Friday night. Win the playoffs and lift the state trophy at ${venue}.`;
const CLOSE_DYNASTY = 'Find the best prospects and convince them to join your school. Call the plays on Friday night. Win state, win it again, and chase a national title.';

// The marketing test pages (2026-10-24): a powerhouse, a rebuilder and three schools picked at random.
// school: the name in the game's data; full: the headline name; short: the button name (16 letters at most);
// venue: the state's title game stadium (the game's state rules).
const TEAMS = [
  {
    state: 'Alabama', school: 'Thompson', full: 'Thompson High School', short: 'Thompson', scenario: 'POWERHOUSE', goal: 'build a dynasty',
    venue: 'Hancock Whitney Stadium', close: CLOSE_DYNASTY
  },
  {
    state: 'Georgia', school: 'Valdosta', full: 'Valdosta High School', short: 'Valdosta', scenario: 'RECLAIM',
    venue: 'Mercedes-Benz Stadium'
  },
  {
    state: 'California', school: 'Folsom', full: 'Folsom High School', short: 'Folsom', scenario: 'OPEN',
    venue: 'Saddleback College'
  },
  {
    state: 'Florida', school: 'Jupiter', full: 'Jupiter High School', short: 'Jupiter', scenario: 'RECLAIM',
    venue: 'Pitbull Stadium'
  },
  {
    state: 'Texas', school: 'Cypress Lakes', full: 'Cypress Lakes High School', short: 'Cypress Lakes', scenario: 'RECLAIM',
    venue: 'AT&T Stadium'
  }
];
const STORIES = JSON.parse(readFileSync(join(root, 'scripts', 'data', 'school-stories.json'), 'utf8')).stories;

// A file's address changes with its content, so a returning visitor never keeps an old copy
const version = (file) => createHash('sha1').update(readFileSync(join(root, 'public', 'team-pages', file), 'utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 8);
const CSS_VERSION = version('team.css');
const JS_VERSION = version('school.js');

// Each school's cards (scripts/hub-pages/build.mjs writes them from its 10,000-season run)
const CARDS_FILE = join(root, 'scripts', 'team-pages', 'cards.json');
const CARDS = existsSync(CARDS_FILE) ? JSON.parse(readFileSync(CARDS_FILE, 'utf8')).cards : {};

const slugify = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function schoolData(state, name) {
  const data = JSON.parse(readFileSync(join(root, 'src', 'data', 'teams', `${state.toLowerCase().replace(/ /g, '_')}.json`), 'utf8'));
  for (const cls of data.classes) for (const district of cls.districts) for (const s of district.schools) if (s.name === name) return s;
  throw new Error(`${name} is not in the ${state} data`);
}

// The field behind the page: the school's color darkened (72% of it, like a night game), so white text always reads
function darken(hex, keep = 0.72) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * keep));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
}

// The school's second color names it in the headline when it reads on the darkened field; gold otherwise
function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
}

// The picture search engines should show for the page: square, so a thumbnail crop keeps the whole logo
const PRIMARY_IMAGE = '<script type="application/ld+json">{"@context":"https://schema.org","@type":"WebPage","primaryImageOfPage":{"@type":"ImageObject","url":"https://footballcoachgame.com/og-image-square.jpg","width":1200,"height":1200}}</script>';

// noindex: the page stays out of search results (the start step is reached only from its team page)
function head(t, title, description, path, color, noindex = false, extra = '') {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<title>${esc(title)} · Football Coach High School Edition</title>
<meta name="description" content="${esc(description)}" />
<link rel="canonical" href="${SITE}${path}" />
${noindex ? '<meta name="robots" content="noindex, follow" />\n' : ''}<link rel="icon" href="/favicon.ico" />
<meta name="theme-color" content="${color}" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="Football Coach High School Edition" />
<meta property="og:url" content="${SITE}${path}" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(description)}" />
<meta property="og:image" content="${SITE}/og-image.jpg" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta name="twitter:card" content="summary_large_image" />
${PRIMARY_IMAGE}
${extra}<link rel="stylesheet" href="/team-pages/team.css?v=${CSS_VERSION}" />
</head>`;
}

const FINE = 'Football Coach High School Edition is an independent game, not affiliated with or endorsed by any school or athletic association. All players, games and results are fictional.';
const NOTE = 'Simulated results from Football Coach, these results are for entertainment only and are not linked to real games or any prediction.';

/** "2 of 10" / "1 in 48" / "0 of 10,000": the class pages' chance words, split into the big number and the rest. */
function tileChance(p) {
  if (p * 10000 < 1) return '0 of 10,000';
  if (p >= 0.95) return '9 of 10';
  if (p >= 0.25) return `${Math.round(p * 10)} of 10`;
  const n = 1 / p;
  let step = 1;
  for (const st of [1, 5, 10, 50, 100, 500]) if (n >= st * 10) step = st;
  return `1 in ${(Math.round(n / step) * step).toLocaleString('en-US')}`;
}
const listWords = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const link = (href, text) => (href ? `<a href="${esc(href)}">${esc(text)}</a>` : esc(text));

/** "Where the Spartans play" and "2027 preview", or nothing when the school has no card yet. */
function cardsHtml(t, s, card) {
  if (!card) return '';
  const rivals = card.rivals.map((r) => link(r.href, r.name));
  const where = `  <section class="where">
    <h2>Where the ${esc(s.mascot)} play</h2>
    <p>${esc(t.short)} plays in ${link(card.clsHref, card.cls)}, ${esc(card.district)}${rivals.length ? `, with ${listWords(rivals)}` : ''}.</p>
  </section>`;
  const tile = (big, small) => `      <div class="tile"><b>${esc(big)}</b><span>${esc(small)}</span></div>`;
  const forecast = card.clsHref ? `the ${link(card.clsHref, `${card.clsShort} forecast`)} has every school’s chances` : 'every school played every game';
  const preview = `  <section class="preview">
    <div class="hd"><h2>2027 preview</h2><span class="tag">${esc(card.label)}</span></div>
    <p class="lede">We played Football Coach’s 2027 season 10,000 times; ${forecast}. In the game, ${esc(t.short)}…</p>
    <div class="tiles">
${tile(tileChance(card.po), 'seasons make the playoffs')}
${tile(tileChance(card.dt), `seasons win ${card.unit}`)}
${tile(tileChance(card.title), `seasons ${card.win ?? 'win state'} (${card.rank} in ${card.clsShort})`)}
${tile(card.record, 'a typical regular season')}
    </div>
    <p class="note">${esc(NOTE)}</p>
  </section>`;
  return `${where}\n${preview}\n`;
}

/** The trail for search engines (not shown): Football Coach › Texas › Class 6A › Cypress Lakes. */
function breadcrumbs(t, path, card) {
  const items = [['Football Coach', '/'], [t.state, card?.statePath ?? `/${slugify(t.state)}/`]];
  if (card?.clsHref) items.push([card.clsShort, card.clsHref]);
  items.push([t.short, path]);
  const list = items.map(([name, href], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${SITE}${href}` }));
  return `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: list })}</script>\n`;
}

const LOGO = '<a class="logo" href="/"><img src="/logo/football-coach-logo.webp" alt="Football Coach High School Edition" width="840" height="459" /></a>';

// ---------------------------------------------------------------------------------------------------------------
// 1. The shared pages
// ---------------------------------------------------------------------------------------------------------------

// No canonical, no robots tag and no og:url on the school page: a fixed one would tell search engines and Facebook that
// every school is the same page. school.js adds the school's own. Link previews run no scripts, so every school shares
// one neutral preview. The two data requests start here, before the stylesheet, so the page fills as early as it can.
const ASK = `(function () {
  var q = new URLSearchParams(location.search);
  var clean = function (k) { return (q.get(k) || '').toLowerCase().replace(/[^a-z0-9-]/g, ''); };
  var state = clean('state'), address = clean('school');
  // A missing state's file comes back as a 404, or as the game's own page: both mean there is no such state
  var read = function (file) {
    return fetch('/school-data/' + state + '/' + file + '.json?v=${JS_VERSION}').then(function (r) {
      if (r.status === 404 || !/json/.test(r.headers.get('content-type') || '')) return null;
      if (!r.ok) throw new Error(r.status);
      return r.json();
    });
  };
  window.schoolPage = { state: state, address: address, data: !state ? Promise.resolve({ index: null, cls: null }) : read('index').then(function (index) {
    var file = index && index.schools[address];
    return file ? read(file).then(function (cls) { if (!cls) throw new Error('no class file'); return { index: index, cls: cls }; }) : { index: index, cls: null };
  }) };
  window.schoolPage.data.catch(function () {}); // school.js shows the message
})();`;
const PREVIEW = 'Find your school in Football Coach High School Edition';
const PREVIEW_LINE = 'Take over any high school football program in the country, call the plays on Friday night and win state.';

function shell(start) {
  const title = start ? 'Get ready to coach · Football Coach' : 'Football Coach High School Edition';
  return `<!doctype html>
<html lang="en" data-school-page="${start ? 'start' : 'team'}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<title>${title}</title>
<script>
${ASK}
</script>
<meta name="description" content="${PREVIEW_LINE}" />
${start ? '<meta name="robots" content="noindex, follow" />\n' : ''}<link rel="icon" href="/favicon.ico" />
<meta name="theme-color" content="#1E293B" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="Football Coach High School Edition" />
<meta property="og:title" content="${PREVIEW}" />
<meta property="og:description" content="${PREVIEW_LINE}" />
<meta property="og:image" content="${SITE}/og-image.jpg" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta name="twitter:card" content="summary_large_image" />
${PRIMARY_IMAGE}
<link rel="stylesheet" href="/team-pages/team.css?v=${CSS_VERSION}" />
<script type="module" src="/team-pages/school.js?v=${JS_VERSION}"></script>
</head>
<body${start ? ' class="start"' : ''} style="--sc:#334155;--field:#1E293B;--accent:#FBBF24;--edge:#B45309">
<main aria-busy="true">
  <section class="hero wait">
    <p class="hold" role="status"><span>Loading the school…</span></p>
  </section>
  <noscript><p class="why">This page needs JavaScript. <a href="/">Open Football Coach</a></p></noscript>
</main>
</body>
</html>
`;
}
for (const [dir, start] of [['team_page', false], ['start', true]]) {
  mkdirSync(join(root, 'public', dir), { recursive: true });
  writeFileSync(join(root, 'public', dir, 'index.html'), shell(start));
  console.log(`/${dir}/  (shared)`);
}

// ---------------------------------------------------------------------------------------------------------------
// 2. The first 5 pages as files of their own (until the release redirects them)
// ---------------------------------------------------------------------------------------------------------------

// The list the game reads for the title screen's line about the team pages (src/data/teamPages.json)
const links = [];
for (const t of TEAMS) {
  const s = schoolData(t.state, t.school);
  if (t.short.length > 16) throw new Error(`${t.short}: the button name is over 16 letters`);
  const stateSlug = slugify(t.state);
  const schoolSlug = slugify(t.school);
  const path = `/${stateSlug}/${schoolSlug}/`;
  const game = `/?state=${stateSlug}&school=${schoolSlug}&src=team_page`;
  const goal = t.goal ?? 'win state';
  const accent = luminance(s.secondaryColor) > 0.45 && s.secondaryColor.toUpperCase() !== '#FFFFFF' ? s.secondaryColor : '#FBBF24';
  const field = s.primaryColor;
  const edge = luminance(field) < 0.08 ? '#FBBF24' : field; // a black school color would vanish as a thin edge
  const data = `data-state="${esc(t.state)}" data-school="${esc(schoolSlug)}" data-scenario="${t.scenario}" data-game="${esc(game)}"`;
  const style = `--sc:${field};--field:${darken(field)};--accent:${accent};--edge:${edge}`;
  const title = `Can you help ${t.full} ${goal}?`;
  const description = `Can you help the ${t.short} ${s.mascot} ${goal}? Take over the program in Football Coach High School Edition.`;

  const story = STORIES[`${t.state}|${schoolSlug}`];
  const card = CARDS[`${t.state}|${schoolSlug}`];
  if (!card) console.warn(`${path}: no cards yet (run node scripts/hub-pages/build.mjs, which writes them and runs this script)`);
  const button = (spot) => `<a class="play" data-spot="${spot}" href="start/">🏈 Coach ${esc(t.short)} now</a>`;
  const teamPage = `${head(t, title, description, path, darken(field), false, breadcrumbs(t, path, card))}
<body ${data} data-page="team" style="${style}">
<main>
  <section class="hero">
    <h1>Can you help <em>${esc(t.full)}</em> ${esc(goal)}?</h1>
    ${button('top')}
  </section>
  <section class="story">
    <h2>${esc(story.h)}</h2>
    <p class="legacy">${esc(story.l)}</p>
    <p class="push">${esc(story.p)}</p>
  </section>
  <section class="go">
    <h2>You can do it.</h2>
    <p>${esc(t.close ?? CLOSE(t.venue))}</p>
  </section>
${cardsHtml(t, s, card)}  <section class="go again">
    <h2>Beat the odds.</h2>
    <p>Those 10,000 seasons were played without you. Take over the ${esc(s.mascot)} and write a different ending.</p>
    ${button('bottom')}
  </section>
  <p class="fine">${FINE}</p>
</main>
<script src="/team-pages/team.js"></script>
</body>
</html>
`;

  const steps = [
    ['Build your team', 'Find prospects, set the depth chart, pick your strategy.'],
    ['Coach them up', 'Run practice and set the tone for the season.'],
    ['Take the field', 'Call the plays on Friday night.'],
    ['Lead them to glory', t.goal ? `Win state at ${t.venue}, then win it again.` : `Win the playoffs and lift the trophy at ${t.venue}.`]
  ];
  const startPage = `${head(t, `Welcome to ${t.full}, Coach`, description, `${path}start/`, darken(field), true)}
<body ${data} data-page="start" class="start" style="${style}">
<main>
  <section class="hero">
    ${LOGO}
    <h1>Welcome to <em>${esc(t.full)}</em>, Coach.</h1>
  </section>
  <section class="steps">
    <ol class="season">
${steps.map(([b, line], i) => `      <li><span class="n">${i + 1}</span><div><b>${esc(b)}</b><span class="t">${esc(line)}</span></div></li>`).join('\n')}
    </ol>
    <a class="play" data-spot="start" href="${esc(game)}&amp;v=page">🏈 Let’s go</a>
    <p class="next">Next: name your coach and you’re on the sideline.</p>
  </section>
</main>
<script src="/team-pages/team.js"></script>
</body>
</html>
`;

  const dir = join(root, 'public', stateSlug, schoolSlug);
  mkdirSync(join(dir, 'start'), { recursive: true });
  writeFileSync(join(dir, 'index.html'), teamPage);
  writeFileSync(join(dir, 'start', 'index.html'), startPage);
  console.log(`${path}  (${t.scenario})`);
  links.push({ state: t.state, school: schoolSlug, short: t.short, full: t.full, path });
}
writeFileSync(join(root, 'src', 'data', 'teamPages.json'), JSON.stringify(links, null, 2) + '\n');
console.log(`src/data/teamPages.json  (${links.length} teams)`);

// The sitemap and the vendor list pick up the pages just written
execFileSync(process.execPath, [join(root, 'scripts', 'site-map', 'build.mjs')], { stdio: 'inherit' });
