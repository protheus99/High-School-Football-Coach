// Writes the state and class pages: public/<state>/index.html ("Georgia high school football 2027") and
// public/<state>/<class>/index.html ("Class 7A"), the hub pages that lead to the school pages. Plain HTML, no script:
// search engines read the finished page. Run after the team data or rules change: `node scripts/hub-pages/build.mjs`.
//
// The design and copy were approved in the "State and classification pages (mockup)" canvas (2026-12-08 to 12-11):
// - The numbers come from playing every class 10,000 times (forecast.mjs). Results from the game, never real ones.
// - Schools the game moves into a top class for its scenarios are listed under their REAL class here
//   (src/data/associationClasses.json, or expansion/overrides/class-moves.csv when that file isn't in the repo yet).
// - One word for the classification ("class"), the state's own word for its subgroups, full class names for search.
// - Links between states live in the text (a paragraph per page), not in lists; the footer's few state links rotate
//   with each build.
// - Pages join the search index slowly: only the states opened in indexing.json are indexed and in the sitemap; the
//   rest are built with noindex, follow until their wave. `--open-wave` (the weekly job) opens the next wave when due.
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { forecastClass, rng } from './forecast.mjs';
import { bracketTown, buttonName, cityName, headlineName, jobGroup, readLegends, readLevels, sayName } from '../lib/schoolWords.mjs';
import { classStories, readStories } from '../lib/schoolStories.mjs';
import { titlesFor } from '../../public/team-pages/school.js';
import {
  BIG, NEIGHBORS, NUM, bodiesFine, bodyShort, chance, className, classOrder, esc, isPrivate, listWords, of10k, ordinal, slugify, unitWord
} from './names.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SITE = 'https://footballcoachgame.com';
const YEAR = 2027;
const MIN_PAGE = 6; // a class needs this many schools for a page of its own

// Indexing waves (scripts/hub-pages/indexing.json): an opened state's page and every class page go in the sitemap;
// everything else is built with noindex, follow until its wave opens.
const WAVES_FILE = path.join(root, 'scripts', 'hub-pages', 'indexing.json');
const WAVES = JSON.parse(fs.readFileSync(WAVES_FILE, 'utf8'));
const OPENED_NOW = [];
if (process.argv.includes('--open-wave') && WAVES.next.length) {
  const today = new Date().toISOString().slice(0, 10);
  const last = Object.values(WAVES.opened).sort().at(-1);
  const days = (Date.parse(today) - Date.parse(last)) / 86400000;
  if (days >= WAVES.everyDays) {
    for (const st of WAVES.next.splice(0, WAVES.waveSize)) {
      WAVES.opened[st] = today;
      OPENED_NOW.push(st);
    }
    fs.writeFileSync(WAVES_FILE, JSON.stringify(WAVES, null, 2) + '\n');
    console.log(`Opened to search engines: ${OPENED_NOW.join(', ')} (${WAVES.next.length} states still waiting).`);
  } else console.log(`No wave today: the last opened ${last}, the next opens ${WAVES.everyDays - days} days from now.`);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `opened=${OPENED_NOW.join(', ')}\n`);
}
const INDEXED = Object.keys(WAVES.opened);

// ---------------------------------------------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------------------------------------------

const teamsDir = path.join(root, 'src', 'data', 'teams');
const STATES = fs
  .readdirSync(teamsDir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(fs.readFileSync(path.join(teamsDir, f), 'utf8')));

// Every state is in exactly one of the two lists, so none is left out of the waves or opened twice
{
  const listed = [...INDEXED, ...WAVES.next];
  const names = STATES.map((st) => st.state);
  const problems = [
    ...names.filter((n) => !listed.includes(n)).map((n) => `${n} is in neither list`),
    ...listed.filter((n) => !names.includes(n)).map((n) => `${n} is not a state the game has`),
    ...listed.filter((n, i) => listed.indexOf(n) !== i).map((n) => `${n} is listed twice`)
  ];
  if (problems.length) throw new Error(`scripts/hub-pages/indexing.json: ${problems.join('; ')}`);
}

/** The per-class rules, read from the generated src/data/stateClassRules.ts (one JSON object per line). */
const RULES = new Map();
for (const line of fs.readFileSync(path.join(root, 'src', 'data', 'stateClassRules.ts'), 'utf8').split('\n')) {
  const m = /^\s*(\{"state".*\}),?\s*$/.exec(line);
  if (!m) continue;
  const r = JSON.parse(m[1]);
  RULES.set(`${r.state}|${r.className}`, r);
}

/** The game's national strength per state (src/sim/stateRules.ts STATE_TALENT), so ratings match the game's. */
const STATE_TALENT = (() => {
  const src = fs.readFileSync(path.join(root, 'src', 'sim', 'stateRules.ts'), 'utf8');
  const block = /export const STATE_TALENT[^{]*\{([\s\S]*?)\};/.exec(src)[1];
  const out = {};
  for (const m of block.matchAll(/(?:'([^']+)'|(\w+)):\s*(-?[\d.]+)/g)) out[m[1] ?? m[2]] = +m[3];
  return out;
})();
const programTalent = (p, st) => Math.round((p - 75) * 0.3 + Math.max(0, p - 90) * 0.4 + (STATE_TALENT[st] ?? 0));

/** Real association classes for the schools the game plays elsewhere on purpose: id → class. */
function realClasses() {
  const json = path.join(root, 'src', 'data', 'associationClasses.json');
  if (fs.existsSync(json)) {
    const data = JSON.parse(fs.readFileSync(json, 'utf8'));
    return { byId: new Map(Object.entries(data).map(([id, v]) => [id, v.class])), byName: new Map() };
  }
  // Before associationClasses.json lands: the research folder beside the repo (outside git)
  let dir = root;
  for (let i = 0; i < 6; i++) {
    const csv = path.join(dir, 'expansion', 'overrides', 'class-moves.csv');
    if (fs.existsSync(csv)) {
      const byName = new Map();
      const rows = fs.readFileSync(csv, 'utf8').trim().split(/\r?\n/).slice(1);
      for (const row of rows) {
        const cells = row.split(',');
        const m = /\(was ([^)]+)\)\s*$/.exec(row);
        if (m) byName.set(`${cells[0]}|${cells[3]}|${cells[1]}`, m[1].trim());
      }
      return { byId: new Map(), byName };
    }
    dir = path.dirname(dir);
  }
  console.warn('No real-class list found: scenario programs stay in their game class on the pages.');
  return { byId: new Map(), byName: new Map() };
}

const norm = (n) => n.toLowerCase().replace(/\b(high|school|area|senior)\b/g, '').replace(/[^a-z0-9]/g, '');

/** A state's classes for the pages: each school in its real class, ordered biggest first. */
function pageClasses(st, real) {
  const classes = st.classes.map((c) => ({
    key: c.className,
    rules: RULES.get(`${st.state}|${c.className}`),
    districts: c.districts.map((d) => ({ name: d.name, schools: d.schools.slice() }))
  }));
  const byKey = new Map(classes.map((c) => [c.key, c]));
  for (const c of classes)
    for (const d of c.districts)
      for (const s of d.schools.slice()) {
        let target = real.byId.get(s.id);
        if (!target)
          for (const [k, v] of real.byName) {
            const [rs, gc, name] = k.split('|');
            if (rs === st.state && gc === c.key && (norm(name) === norm(s.name) || name.split(/ \/ | \(/).some((p) => norm(p) === norm(s.name)))) target = v;
          }
        if (!target || target === c.key || !byKey.has(target)) continue; // a real class the game doesn't have yet: stay
        d.schools.splice(d.schools.indexOf(s), 1);
        const into = byKey.get(target).districts.reduce((a, b) => (b.schools.length < a.schools.length ? b : a));
        into.schools.push(s);
      }
  const order = classOrder(st.state, classes.map((c) => c.key));
  return order.map((k) => byKey.get(k)).filter((c) => c.districts.some((d) => d.schools.length));
}

// ---------------------------------------------------------------------------------------------------------------
// The 10,000-season run (cached: it only reruns when the data, the rules or the model change)
// ---------------------------------------------------------------------------------------------------------------

const real = realClasses();
const WORLD = STATES.map((st) => ({ state: st.state, slug: slugify(st.state), classes: pageClasses(st, real) }));

const cacheDir = path.join(os.tmpdir(), 'hsfhc-hub-pages');
const modelSrc = fs.readFileSync(path.join(root, 'scripts', 'hub-pages', 'forecast.mjs'), 'utf8');
const sig = crypto.createHash('sha1').update(modelSrc).update(JSON.stringify(WORLD.map((w) => w.classes.map((c) => [c.key, c.rules, c.districts])))).digest('hex').slice(0, 16);
const cacheFile = path.join(cacheDir, `forecast-${sig}.json`);
let FORECAST = {};
if (fs.existsSync(cacheFile)) FORECAST = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
else {
  const t0 = Date.now();
  for (const w of WORLD)
    for (const c of w.classes) {
      const teams = [];
      c.districts.forEach((d, di) => d.schools.forEach((s) => teams.push({ id: s.id, name: s.name, prestige: s.prestige ?? 50, d: di })));
      FORECAST[`${w.state}|${c.key}`] = forecastClass(`${w.state}|${c.key}`, teams, c.districts.length, c.rules);
    }
  fs.mkdirSync(cacheDir, { recursive: true });
  fs.writeFileSync(cacheFile, JSON.stringify(FORECAST));
  console.log(`Played every class 10,000 times in ${Math.round((Date.now() - t0) / 1000)}s`);
}

// ---------------------------------------------------------------------------------------------------------------
// Class facts: names, ranking, strength
// ---------------------------------------------------------------------------------------------------------------

// Every school's address on the site, and the classes kept out of search engines in an emergency (closed.json: their
// schools lose their links here and on the cards, and their place in the sitemap)
const SCHOOL_SLUGS = JSON.parse(fs.readFileSync(path.join(root, 'scripts', 'data', 'school-slugs.json'), 'utf8'));
const CLOSED = JSON.parse(fs.readFileSync(path.join(root, 'scripts', 'hub-pages', 'closed.json'), 'utf8'));

for (const w of WORLD) {
  const info = new Map();
  for (const c of w.classes) for (const d of c.districts) for (const s of d.schools) info.set(s.id, s); // by id: 35 names repeat in a state
  w.info = info;
  const folders = new Set();
  w.classes.forEach((c) => {
    const { full, alt } = className(w.state, c.key, c.rules);
    const f = FORECAST[`${w.state}|${c.key}`];
    c.full = full;
    c.alt = alt;
    c.slug = slugify(full);
    c.private = isPrivate(w.state, c.key, c.rules);
    c.unit = unitWord(c.rules);
    c.teams = f.teams;
    c.dgames = f.dgames;
    c.n = f.teams.length;
    c.page = c.n >= MIN_PAGE;
    c.folder = c.slug; // its file in public/school-data/<state>/
    for (let n = 2; folders.has(c.folder); n++) c.folder = `${c.slug}-${n}`;
    folders.add(c.folder);
    c.closed = !!CLOSED[w.state]?.includes(c.folder);
    // The school's name on the page, with its town when the class has that name twice ("West (Iowa City)")
    const times = {};
    for (const t of f.teams) times[t.name] = (times[t.name] ?? 0) + 1;
    for (const t of f.teams) t.show = times[t.name] > 1 && info.get(t.id).city ? `${t.name} (${cityName(info.get(t.id).city)})` : t.name;
    c.href = c.page ? `/${w.slug}/${c.slug}/` : null;
    c.ranked = f.teams.slice().sort((a, b) => b.title - a.title || (info.get(b.id)?.prestige ?? 0) - (info.get(a.id)?.prestige ?? 0));
    c.ranked.forEach((t, i) => (t.rank = i + 1));
    const talents = f.teams.map((t) => programTalent(info.get(t.id)?.prestige ?? 50, w.state)).sort((a, b) => b - a);
    c.str = talents.slice(0, 10).reduce((a, b) => a + b, 0) / Math.min(10, talents.length);
    const best = f.teams.slice().sort((a, b) => (info.get(b.id)?.prestige ?? 0) - (info.get(a.id)?.prestige ?? 0))[0];
    c.best = best;
    c.max = talents[0] ?? 0;
  });
  w.publicClasses = w.classes.filter((c) => !c.private);
  w.classes = [...w.publicClasses, ...w.classes.filter((c) => c.private)];
  w.unit = (() => {
    const counts = {};
    for (const c of w.publicClasses.length ? w.publicClasses : w.classes) counts[c.unit] = (counts[c.unit] ?? 0) + 1;
    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
  })();
  w.rules = (w.publicClasses[0] ?? w.classes[0]).rules;
  w.body = bodyShort(w.state, w.rules);
  w.total = w.classes.reduce((a, c) => a + c.n, 0);
}
for (const [st, list] of Object.entries(CLOSED).filter(([k]) => k !== '_note'))
  for (const folder of list) if (!WORLD.find((w) => w.state === st)?.classes.some((c) => c.folder === folder)) throw new Error(`scripts/hub-pages/closed.json: ${st} has no class "${folder}"`);
const BY_STATE = new Map(WORLD.map((w) => [w.state, w]));

// The national table: every enrollment class with at least ten schools, by the strength of its ten best programs
const NATIONAL = WORLD.flatMap((w) => w.publicClasses.filter((c) => c.n >= 10).map((c) => ({ w, c }))).sort((a, b) => b.c.str - a.c.str);
const NATIONAL_MAX = Math.max(...NATIONAL.map((x) => x.c.max));

// ---------------------------------------------------------------------------------------------------------------
// Copy
// ---------------------------------------------------------------------------------------------------------------

const A = (href, text) => (href ? `<a href="${href}">${esc(text)}</a>` : `<b>${esc(text)}</b>`);
/** A school's page, or null while its class is closed. Only class pages link schools: homepage -> state -> class -> school. */
const schoolHref = (w, c, t) => (c.closed ? null : `/team_page/?state=${w.slug}&amp;school=${SCHOOL_SLUGS[w.state][t.id]}`);
const schoolLink = (w, c, t) => A(schoolHref(w, c, t), t.show);
/** The private leagues by name (TAPPS, SPC), or none when the classes are the association's own private classes. */
const leagues = (priv) => [...new Set(priv.map((c) => c.full.split(' ')[0]).filter((x) => !['Private', 'Class', 'Division', 'National'].includes(x)))];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const plural = (word, n) => (n === 1 ? word : /(s|x|ch|sh)$/.test(word) ? `${word}es` : `${word}s`);

function cleanVenue(v) {
  if (!v || /rotating|not confirmed|tbd/i.test(v)) return null;
  return v.split(' (')[0].split(';')[0].trim() || null;
}

/** How a class fills its playoffs, as the forecast plays it. */
function playoffLine(c, w) {
  const p = c.rules?.playoffs ?? {};
  const unit = c.unit;
  const split = (p.bracketNames?.length ?? 1) > 1 ? `, split into ${listWords(p.bracketNames)}` : '';
  if (p.qualifiersPerDistrict && (p.selection === 'DISTRICT_FINISH' || p.format === 'DISTRICT_FINISH') && c.districts.length > 1) {
    const q = p.qualifiersPerDistrict;
    return `The top ${NUM[q] ?? q} in every ${unit} make${q === 1 ? 's' : ''} the playoffs${split}.`;
  }
  const nb = p.bracketNames?.length ?? 1;
  if (nb > 1) {
    // Each bracket fills its own field (as the forecast plays it)
    const pool = Math.ceil(c.n / nb);
    let f = p.fieldSize ? Math.min(p.fieldSize, Math.max(2, Math.ceil(pool * 0.75))) : 2;
    if (!p.fieldSize) while (f * 2 <= Math.max(2, Math.floor(pool / 2))) f *= 2;
    const by = p.split === 'SELECT' ? 'Select and Non-Select schools play for separate titles' : `schools play in ${listWords(p.bracketNames)} by size`;
    return `The ${c.n} schools are split in two for the playoffs: ${by}. The best ${f} in each make it${p.championsSeededFirst ? `, with ${unit} champions seeded first` : ''}.`;
  }
  if (p.fieldSize) {
    const f = Math.min(p.fieldSize, Math.max(2, Math.ceil(c.n * 0.75)));
    if (p.winThreshold) return `Teams with ${p.winThreshold} or more wins qualify, up to ${f} of the ${c.n} schools${split}.`;
    return `The best ${f} of the ${c.n} schools make the playoffs${p.championsSeededFirst ? `, with ${unit} champions seeded first` : ''}${split}.`;
  }
  let size = 2;
  while (size * 2 <= Math.max(2, Math.floor(c.n / 2))) size *= 2;
  return `In the game, the best ${Math.min(size, c.n)} of the ${c.n} schools make the playoffs.`;
  // (w kept for future per-state wording)
}

function aboutClass(w, c, i) {
  const list = w.publicClasses;
  const n = list.length;
  let set;
  if (w.state === 'California') set = `${c.full} is one of the CIF’s ${w.classes.length} sections. It groups schools by area and crowns its own champions.`;
  else if (c.private && w.classes.filter((x) => x.private).length === 1) set = `${c.full} is where ${w.state}’s private schools play for their own state title.`;
  else if (c.private) set = `${c.full} is one of ${w.state}’s private-school leagues, with its own playoffs.`;
  else {
    const k = list.indexOf(c);
    const where = k === 0 ? 'holds the state’s biggest schools' : k === n - 1 ? `holds the smallest schools Football Coach plays in ${w.state}` : `is the ${ordinal(k + 1)}-biggest of ${w.state}’s ${n} classes`;
    set = `The ${w.body} sorts schools into classes by enrollment. ${c.full} ${where}.`;
  }
  // How it compares nationally (this class, not the state)
  let nat;
  const k = NATIONAL.findIndex((x) => x.c === c);
  const label = (x) => `${x.w.state} ${x.c.full}`;
  if (k === 0) nat = `Across the country in Football Coach, no class has a stronger top 10 than ${c.full}, and ${label(NATIONAL[1])} is the closest.`;
  else if (k > 0 && k <= 2) nat = `Across the country in Football Coach, only ${listWords(NATIONAL.slice(0, k).map(label))} ${k === 1 ? 'has' : 'have'} a stronger top 10 than ${c.full}.`;
  else if (k > 2) nat = `Across the country in Football Coach, ${c.full}’s top 10 ranks ${ordinal(k + 1)} of ${NATIONAL.length} classes.`;
  else nat = `${c.full} is too small to rank against the country’s classes in Football Coach.`;
  const elite = c.teams.filter((t) => programTalent(w.info.get(t.id)?.prestige ?? 0, w.state) === NATIONAL_MAX).map((t) => t.show);
  if (elite.length) nat += ` ${listWords(elite.slice(0, 3))} ${elite.length === 1 ? 'rates' : 'rate'} as high as any team in the country.`;
  else if (c.best) nat += ` ${c.best.show} is its highest-rated program.`;
  // How the title is decided
  const p = c.rules?.playoffs ?? {};
  const rounds = (p.rounds ?? []).filter(Boolean);
  const venue = cleanVenue(p.championshipVenue);
  let title = c.districts.length > 1 ? `${cap(c.unit)} games decide each ${c.unit}. ` : '';
  title += playoffLine(c, w);
  if (rounds.length >= 2) title += ` The playoffs run ${NUM[rounds.length] ?? rounds.length} rounds, from the ${rounds[0]} to the ${rounds[rounds.length - 1]}.`;
  if (venue) title += ` The title game is at ${venue}.`;
  return [
    ['How the class is set', set],
    ['How it compares nationally', nat],
    ['How the title is decided', title]
  ];
}

/** The comparison paragraph: three states, two class levels each, written out (2026-12-11). */
const PHRASES = {
  SE: ['{a} rates stronger at the top, while {b} is about level with {me}.', '{a} is a step up, and {b} plays at about the same level.'],
  SW: ['{a} rates stronger at the top and {b} a step behind.', '{a} is a step up and {b} a step down.'],
  SS: ['both {a} and {b} rate stronger at the top.', '{a} and {b} are both a step up.'],
  EW: ['{a} is the closest match, with {b} a step behind.', '{a} matches it best, and {b} runs a level lower.', '{a} lines up closest, with {b} just below.'],
  EE: ['{a} and {b} are both about level with {me}.', '{a} and {b} rate about the same at the top.', '{a} and {b} sit right alongside it.'],
  ES: ['{a} is about level with {me}, and {b} a step up.', '{a} matches it, with {b} a level higher.'],
  WS: ['{a} is a step behind and {b} a step up.', '{a} runs a level lower and {b} a level higher.'],
  WE: ['{a} is a step behind, and {b} is about level with {me}.', '{a} runs a level lower, with {b} right alongside.']
};

function compareStates(w) {
  const mine = w.publicClasses[0];
  const strength = (s) => BY_STATE.get(s)?.publicClasses[0]?.str ?? 0;
  const near = (NEIGHBORS[w.state] ?? []).filter((s) => BY_STATE.get(s)?.publicClasses.length).sort((a, b) => Math.abs(strength(a) - (mine?.str ?? 0)) - Math.abs(strength(b) - (mine?.str ?? 0)));
  const picks = near.slice(0, 2);
  for (const s of BIG.slice().sort((a, b) => Math.abs(strength(a) - (mine?.str ?? 0)) - Math.abs(strength(b) - (mine?.str ?? 0))))
    if (picks.length < 3 && s !== w.state && !picks.includes(s)) picks.push(s);
  return picks;
}

/** links: whether the schools it names are links (class pages) or bold (state pages). */
function compareProse(w, c, links = true) {
  const school = (st, cls, t) => (links ? schoolLink(st, cls, t) : A(null, t.show));
  const me = `${w.state} ${c.full}`;
  const out = [];
  const seen = {};
  let nb = 0;
  let other = 0;
  let ww = 0;
  const rowsAll = [];
  for (const s of compareStates(w)) {
    const o = BY_STATE.get(s);
    const paged = o.publicClasses.filter((x) => x.page);
    const cs = paged.filter((x) => x.n >= 20).length >= 2 ? paged.filter((x) => x.n >= 20) : paged;
    if (!cs.length) continue;
    const i = cs.reduce((bi, x, k) => (Math.abs(x.str - c.str) < Math.abs(cs[bi].str - c.str) ? k : bi), 0);
    const j = i > 0 ? i - 1 : i + 1;
    const pick = [...new Set([i, j])].filter((k) => k < cs.length).sort((a, b) => a - b).map((k) => cs[k]);
    const tag = (x) => (x.str - c.str > 0.7 ? 'S' : x.str - c.str < -0.7 ? 'W' : 'E');
    rowsAll.push(...pick.map((x) => ({ o, x })));
    const sa = A(`/${o.slug}/`, o.state);
    const a = A(pick[0].href, pick[0].full);
    const b = pick[1] ? A(pick[1].href, pick[1].full) : null;
    const lead = (NEIGHBORS[w.state] ?? []).includes(s)
      ? [`Next door in ${sa}, `, `Across the state line in ${sa}, `][nb++ % 2]
      : [`In ${sa}, `, `Over in ${sa}, `][other++ % 2];
    const t = pick.map(tag).join('');
    let body;
    if (!b) body = t === 'S' ? `${a} rates stronger at the top.` : t === 'W' ? `${a} rates below ${esc(me)} at the top.` : `${a} is about level with ${esc(me)}.`;
    else if (PHRASES[t]) {
      const list = PHRASES[t];
      body = list[(seen[t] = (seen[t] ?? -1) + 1) % list.length].replace('{a}', a).replace('{b}', b).replace('{me}', esc(me));
    } else {
      body = [`${a} and ${b} both rate below ${esc(me)} at the top`, `${a} and ${b} trail ${esc(me)} at the top too`, `${a} and ${b} sit a level below as well`][ww % 3];
      ww++;
      const theirMax = Math.max(...pick.map((x) => x.max));
      if (c.max > theirMax) body += [`, and ${school(w, c, c.best)} would rate above any of their teams.`, `, and none of their teams rates as high as ${school(w, c, c.best)}.`][(seen.above = (seen.above ?? -1) + 1) % 2];
      else {
        const top = pick.slice().sort((x, y) => y.max - x.max)[0];
        body += (ww - 1) % 2 === 0 ? `, though ${school(o, top, top.best)} rates as high as anyone in ${esc(me)}.` : `, even if ${school(o, top, top.best)} can match anyone in it.`;
      }
    }
    out.push(lead + body);
  }
  if (!rowsAll.length) return '';
  const big = rowsAll.reduce((a, b) => (b.x.n > a.x.n ? b : a));
  const size =
    c.n > big.x.n
      ? `At ${c.n.toLocaleString('en-US')} schools, ${esc(c.full)} is bigger than any of these classes, so it takes more to finish on top.`
      : `${esc(c.full)} is also a tighter field: ${c.n} schools, against ${big.x.n.toLocaleString('en-US')} in ${esc(big.o.state)} ${esc(big.x.full)}.`;
  return `${out.join(' ')} ${size}`;
}

// ---------------------------------------------------------------------------------------------------------------
// Page parts
// ---------------------------------------------------------------------------------------------------------------

const BUILD_DAY = new Date().toISOString().slice(0, 10);
// The stylesheet's address changes with its content, so a returning visitor never keeps an old copy
const CSS_VERSION = crypto.createHash('sha1').update(fs.readFileSync(path.join(root, 'public', 'hub-pages', 'hub.css'))).digest('hex').slice(0, 8);

// The picture search engines should show for the page (the logo on the stadium background, square so a thumbnail
// crop keeps all of it; the logo image on the page is see-through and its white letters vanish on a white result)
const PRIMARY_IMAGE = '<script type="application/ld+json">{"@context":"https://schema.org","@type":"WebPage","primaryImageOfPage":{"@type":"ImageObject","url":"https://footballcoachgame.com/og-image-square.jpg","width":1200,"height":1200}}</script>';

function head({ title, description, pathName, index, kind }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}" />
<link rel="canonical" href="${SITE}${pathName}" />
<meta name="page-kind" content="${kind}" />
${index ? '' : '<meta name="robots" content="noindex, follow" />\n'}<link rel="icon" href="/favicon.ico" />
<meta name="theme-color" content="#0e1726" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="Football Coach High School Edition" />
<meta property="og:url" content="${SITE}${pathName}" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(description)}" />
<meta property="og:image" content="${SITE}/og-image.jpg" />
<meta name="twitter:card" content="summary_large_image" />
${PRIMARY_IMAGE}
<link rel="stylesheet" href="/hub-pages/hub.css?v=${CSS_VERSION}" />
</head>`;
}

const TOP = `<header class="top"><a class="logo" href="/" aria-label="Football Coach home"><img src="/logo/football-coach-logo.webp" alt="Football Coach" width="840" height="459" /></a><a class="play" href="/">Play free</a></header>`;

function trail(parts, dark = false) {
  const items = parts.map(([name, href]) => (href ? `<a href="${href}">${esc(name)}</a>` : `<span aria-current="page">${esc(name)}</span>`));
  return `<nav aria-label="Breadcrumb" class="trail${dark ? ' dark' : ''}">${items.join(' <span aria-hidden="true">›</span> ')}</nav>`;
}

function breadcrumbLd(parts) {
  const items = parts.map(([name, href], i) => ({ '@type': 'ListItem', position: i + 1, name, ...(href ? { item: href.startsWith('http') ? href : SITE + href } : {}) }));
  return `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items })}</script>`;
}

// The link cascade, picked again with each build: the homepage links the top states (FEATURED) plus a few more that
// change daily (HOME_EXTRA); those state pages split every other state between their footers, so each state is at
// most two clicks from the homepage. Every other page links three to five states at random.
// The homepage's top states, in this order (the user's pick, 2026-12-11); every other state rotates in after them
const FEATURED = ['Texas', 'Georgia', 'Florida', 'California', 'Pennsylvania', 'Ohio'];
const HOME_EXTRA = (() => {
  const r = rng(`home|${BUILD_DAY}`);
  return WORLD.filter((w) => !FEATURED.includes(w.state))
    .map((w) => [r.next(), w.state])
    .sort((a, b) => a[0] - b[0])
    .slice(0, 3)
    .map((x) => x[1])
    .sort((a, b) => a.localeCompare(b));
})();
const CASCADE = (() => {
  const r = rng(`cascade|${BUILD_DAY}`);
  const top = [...FEATURED, ...HOME_EXTRA];
  const rest = WORLD.filter((w) => !top.includes(w.state))
    .map((w) => [r.next(), w])
    .sort((a, b) => a[0] - b[0])
    .map((x) => x[1]);
  const map = new Map(top.map((st) => [st, []]));
  rest.forEach((w, i) => map.get(top[i % top.length]).push(w));
  for (const list of map.values()) list.sort((a, b) => a.state.localeCompare(b.state));
  return map;
})();

/** The states a page's footer links: a homepage state's share of the cascade, else three to five at random. */
function otherStates(w, pathName) {
  if (pathName === `/${w.slug}/` && CASCADE.has(w.state)) return CASCADE.get(w.state);
  const r = rng(`${pathName}|${BUILD_DAY}`);
  const pool = WORLD.filter((x) => x !== w).map((x) => [r.next(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  return pool.slice(0, 3 + Math.floor(r.next() * 3));
}

function footer(w, parts, pathName) {
  const others = otherStates(w, pathName)
    .map((x) => `<a href="/${x.slug}/">${esc(x.state)}</a>`)
    .join('');
  return `<footer>
${trail(parts, true)}
<div class="others"><div class="label cond">Other states:</div><div>${others}</div></div>
<p class="fine">Every prediction here comes from Football Coach playing the ${YEAR} season 10,000 times. They are results from the game, not real ones. Football Coach High School Edition is an independent game, not affiliated with or endorsed by the ${esc(bodiesFine(w.state, w.rules))} or any school.</p>
</footer>`;
}

const dot = (color) => `<span class="dot" aria-hidden="true" style="background:${esc(color || '#8a8f99')}"></span>`;
const record = (t) => `${t.med}–${Math.max(1, t.games - t.med)}`;
const titleWord = (w, c) => (c.private || w.state === 'California' ? 'Title' : 'State title');

// ---------------------------------------------------------------------------------------------------------------
// State page
// ---------------------------------------------------------------------------------------------------------------

function statePage(w) {
  const pathName = `/${w.slug}/`;
  const index = INDEXED.includes(w.state);
  const crumbs = [['Football Coach', '/'], [w.state, null]];
  const pub = w.publicClasses;
  const priv = w.classes.filter((c) => c.private);
  const first = pub[0] ?? w.classes[0];
  const last = pub[pub.length - 1] ?? first;
  const nUnits = w.classes.reduce((a, c) => a + c.districts.length, 0);
  const alt = first.alt ? ` (${first.alt})` : '';
  const title = `${w.state} High School Football ${YEAR} Predictions | Football Coach`;
  const description = `Every ${w.body} school is in Football Coach. We played ${YEAR} 10,000 times: the top three in every class, from ${first.full}${alt} to ${last.full}.`;
  let hero;
  if (w.state === 'California') hero = `Every CIF school is in Football Coach, across all ${w.classes.length} sections.`;
  else hero = pub.length > 1 ? `Every ${w.body} school is in Football Coach, from ${first.full} down to ${last.full}${priv.length === 1 ? `, plus the ${priv[0].full}` : priv.length ? ', plus the private leagues' : ''}.` : `Every ${w.body} school is in Football Coach.`;

  const sizes = w.classes.flatMap((c) => c.districts.map((d) => d.schools.length)).filter((x) => x > 0);
  let divide;
  if (w.state === 'California') divide = `The CIF splits ${w.state}’s ${w.total.toLocaleString('en-US')} schools into ${w.classes.length} sections by area, and each section crowns its own champions. Every section is split into ${plural(w.unit, 2)}.`;
  else if (w.state === 'New York') divide = `New York’s ${w.total.toLocaleString('en-US')} schools play in several groups: the NYSPHSAA sections, Long Island’s Sections 8 and 11, New York City’s PSAL and the Catholic CHSFL. Each sorts its schools by size.`;
  else {
    divide = `The ${w.body} splits ${w.state}’s ${w.total.toLocaleString('en-US')} schools into ${pub.length} ${plural('class', pub.length)} by school size`;
    divide += pub.length > 1 ? `, from ${first.full}${alt}, the biggest, down to ${last.full}.` : '.';
    if (priv.length) divide += leagues(priv).length ? ` Private schools in ${listWords(leagues(priv).slice(0, 4))} play their own playoffs.` : ` Private schools play in their own ${plural('class', priv.length)}, with their own playoffs.`;
    const lo = Math.min(...sizes.filter((x) => x >= 3));
    const hi = Math.max(...sizes);
    divide += hi <= 14 && lo < hi ? ` Every class is split into ${plural(w.unit, 2)} of ${lo} to ${hi} schools.` : ` Every class is split into ${plural(w.unit, 2)}.`;
  }
  const games = w.rules?.season?.games ?? 10;
  let season = `How a season works in Football Coach: ${NUM[games] ?? games} games, and ${w.unit} games decide the ${w.unit}. `;
  season += `In ${first.full}, ${playoffLine(first, w).replace(/^The /, 'the ').replace(/^In the game, the /, 'the ').replace(/^Teams /, 'teams ')}`;
  const venue = cleanVenue(first.rules?.playoffs?.championshipVenue);
  if (venue) season += ` State finals are at ${venue}.`;

  // Other states in the text: three comparable states and how many classes they have
  const comp = compareStates(w).map((s) => BY_STATE.get(s));
  const othersText =
    comp.length > 1
      ? `Other football states split up differently: ${listWords(comp.map((o, i) => `${A(`/${o.slug}/`, o.state)} ${i === 0 ? 'has ' : ''}${o.state === 'California' ? `${o.classes.length} sections` : `${o.publicClasses.length} ${plural('class', o.publicClasses.length)}`}`))}.`
      : '';

  const rows = w.classes
    .map((c) => `<tr><td>${c.href ? `<a href="${c.href}"><b>${esc(c.full)}</b></a>` : `<b>${esc(c.full)}</b>`}${c.alt ? `<br><span class="sub">${esc(c.alt)}</span>` : ''}</td><td class="num">${c.n}</td><td class="num">${c.districts.length}</td></tr>`)
    .join('\n');

  const classCard = (c) => {
    const top = c.ranked
      .slice(0, 3)
      .map((t) => `<li><span class="rank cond">${t.rank}</span><div class="who">${dot(w.info.get(t.id)?.primaryColor)}${A(null, t.show)}<span class="sub">${titleWord(w, c)} ${chance(t.title)}</span></div></li>`)
      .join('');
    return `<div class="card pad classcard">
<div class="head"><h3 class="cond">${esc(c.full)}</h3>${c.alt ? `<span class="sub">${esc(c.alt)}</span>` : ''}<span class="sub">${c.n} schools · ${c.districts.length} ${plural(c.unit, c.districts.length)}</span></div>
<ol class="top3">${top}</ol>
${c.href ? `<a class="cta" href="${c.href}">See all ${c.n} ${esc(c.full)} schools <span aria-hidden="true">›</span></a>` : ''}
</div>`;
  };
  const privCard = priv.length
    ? `<div class="card pad classcard">
<div class="head"><h3 class="cond">Private schools</h3><span class="sub">${esc(leagues(priv).length ? listWords(leagues(priv)) : `${w.body} private ${plural('class', priv.length)}`)}</span><span class="sub">${priv.reduce((a, c) => a + c.n, 0)} schools · ${priv.length} ${plural(leagues(priv).length ? 'league' : 'class', priv.length)}, each with its own champion</span></div>
<div>${priv
        .map((c) => {
          const fav = c.ranked[0];
          const line = c.n > 2 ? `${c.n} schools · ${esc(fav.show)} wins it ${chance(fav.title)}` : `${c.n} schools`;
          const inner = `<span class="col"><span class="name">${esc(c.full)}</span><span class="sub">${line}</span></span>`;
          return c.href ? `<a class="rowlink" href="${c.href}">${inner}<span class="go" aria-hidden="true">›</span></a>` : `<div class="rowlink">${inner}</div>`;
        })
        .join('\n')}</div>
</div>`
    : '';

  const second = w.state === 'California' ? pub[0] : pub[1] ?? pub[0];
  const prose = second ? compareProse(w, second, false) : '';
  const html = `${head({ title, description, pathName, index, kind: 'state' })}
<body>
<div class="page" id="top">
${TOP}
${trail(crumbs)}
<main>
<section class="hero">
<h1 class="cond"><span class="big">${esc(w.state)}</span><span class="kicker">High school football ${YEAR}</span></h1>
<p>${esc(hero)} We played the ${YEAR} season 10,000 times to see who comes out on top in each class.</p>
<div class="tiles"><div class="tile"><b class="cond">${w.total.toLocaleString('en-US')}</b><span>schools</span></div><div class="tile"><b class="cond">${w.classes.length}</b><span>${w.state === 'California' ? 'sections' : 'classes'}</span></div><div class="tile"><b class="cond">${nUnits}</b><span>${plural(w.unit, 2)}</span></div></div>
</section>
<section class="sec">
<h2 class="cond">How ${esc(w.state)} is divided</h2>
<p>${esc(divide)}</p>
<div class="card"><table class="split"><thead><tr><th scope="col">${w.state === 'California' ? 'Section' : 'Class'}</th><th scope="col" class="num">Schools</th><th scope="col" class="num">${esc(cap(plural(w.unit, 2)))}</th></tr></thead><tbody>
${rows}
</tbody></table></div>
<p class="lede">${esc(season)}</p>
${othersText ? `<p>${othersText}</p>` : ''}
</section>
<section class="sec">
<h2 class="cond">Every ${w.state === 'California' ? 'section' : 'class'}</h2>
<p class="lede">The top three in each, by how often they win it in the game.</p>
${pub.map(classCard).join('\n')}
${privCard}
</section>
${prose ? `<section class="sec">
<h2 class="cond">${esc(w.state)} vs other states</h2>
<p class="lede">Football Coach rates every class in the country by its 10 best teams. Here is where ${esc(w.state)}’s ${w.state === 'California' ? 'biggest section' : pub.indexOf(second) === 1 ? 'second-biggest class' : 'top class'}, ${A(second.href, second.full)}, lands.</p>
<p>${prose}</p>
</section>` : ''}
</main>
${footer(w, [['Football Coach', '/'], [w.state, null]], pathName)}
</div>
${breadcrumbLd([['Football Coach', '/'], [w.state, pathName]])}
</body>
</html>
`;
  write(pathName, html);
  return { pathName, index, title };
}

// ---------------------------------------------------------------------------------------------------------------
// Class page
// ---------------------------------------------------------------------------------------------------------------

function classPage(w, c) {
  const pathName = c.href;
  const index = INDEXED.includes(w.state);
  const statePath = `/${w.slug}/`;
  const alt = c.alt ? ` (${c.alt})` : '';
  const title = `${w.state} ${c.full}${alt} Football ${YEAR} Predictions & Top 25 | Football Coach`;
  const description = `Who wins ${c.full} in ${YEAR}? Football Coach played the season 10,000 times: the top 25, every ${c.unit} race and who makes the playoffs.`;
  const info = w.info;
  const unitLabel = (d) => (/^\d/.test(d.name) ? `${cap(c.unit)} ${d.name}` : d.name);

  const top = c.ranked
    .slice(0, 25)
    .map(
      (t) =>
        `<li><span class="rank cond">${t.rank}</span><div class="body"><div class="line1">${dot(info.get(t.id)?.primaryColor)}<span class="school">${schoolLink(w, c, t)}</span><span class="sub">${esc(info.get(t.id)?.mascot ?? '')}</span></div><div class="sub">Typical record ${record(t)} · ${titleWord(w, c)} ${chance(t.title)}</div></div></li>`
    )
    .join('\n');

  const dists = c.districts.map((d, di) => {
    const members = c.teams.filter((t) => t.d === di).sort((a, b) => b.dt - a.dt);
    const show = new Map(members.map((t) => [t.id, t.show]));
    const top4 = members.slice(0, 4).map((t) => t.id);
    const k = members.length <= 5 ? 2 : members.length <= 7 ? 3 : 4;
    const PRI = ['0,1', '1,2', '0,2', '2,3', '1,3', '0,3'];
    const games = c.dgames
      .filter((g) => g.d === di && top4.includes(g.h) && top4.includes(g.a))
      .sort((a, b) => PRI.indexOf([top4.indexOf(a.h), top4.indexOf(a.a)].sort().join(',')) - PRI.indexOf([top4.indexOf(b.h), top4.indexOf(b.a)].sort().join(',')))
      .slice(0, k);
    const keys = games
      .map((g) => {
        const line = g.hw >= 0.45 && g.hw <= 0.55 ? 'About even' : `${show.get(g.hw > 0.5 ? g.h : g.a)} wins ${Math.min(9, Math.round(Math.max(g.hw, 1 - g.hw) * 10))} of 10`;
        return `<li><b>${esc(show.get(g.a))} at ${esc(show.get(g.h))}</b><span class="sub">${esc(line)}</span></li>`;
      })
      .join('');
    const chips = members
      .slice()
      .sort((a, b) => a.show.localeCompare(b.show))
      .map((t) => {
        const inner = `${dot(info.get(t.id)?.primaryColor)}${esc(t.show)}`;
        return c.closed ? `<span>${inner}</span>` : `<a href="${schoolHref(w, c, t)}">${inner}</a>`;
      })
      .join('');
    const name = unitLabel(d);
    const anchor = slugify(name);
    if (!members.length) return { name, anchor, html: '' };
    return {
      name,
      anchor,
      html: `<div class="dist" id="${anchor}">
<h3>${esc(name)}</h3>
<div class="fav"><b>${esc(members[0].show)}</b> wins the ${esc(c.unit)} ${chance(members[0].dt)}.</div>
${keys ? `<div class="keyhead">Key ${esc(c.unit)} matchups</div><ul>${keys}</ul>` : ''}
<div class="chips">${chips}</div>
</div>`
    };
  }).filter((d) => d.html).sort((a, b) => (parseInt(a.name.replace(/^\D+/, ''), 10) || 0) - (parseInt(b.name.replace(/^\D+/, ''), 10) || 0));

  const multi = dists.length > 1;
  let racesHtml = '';
  const jump = [['Top 25', '#top-25']];
  if (multi && dists.length > 8) {
    const groups = [];
    for (let g = 0; g < dists.length; g += 8) groups.push(dists.slice(g, g + 8));
    racesHtml = groups
      .map((g, gi) => {
        const name = `${cap(plural(c.unit, 2))} ${gi * 8 + 1}–${gi * 8 + g.length}`;
        const anchor = slugify(name);
        jump.push([name, `#${anchor}`]);
        return `<details class="card group" id="${anchor}" open><summary class="cond">${esc(name)}<span class="chev" aria-hidden="true">›</span></summary>
${g.map((d) => d.html).join('\n')}
</details>`;
      })
      .join('\n');
  } else if (multi) {
    for (const d of dists) jump.push([d.name, `#${d.anchor}`]);
    racesHtml = `<div class="card">${dists.map((d) => d.html).join('\n')}</div>`;
  }
  jump.push(['Playoffs', '#playoffs']);

  const po = c.teams
    .slice()
    .sort((a, b) => b.po - a.po)
    .slice(0, 10)
    .map((t, i) => `<li><span class="rank cond">${i + 1}</span><div class="body"><div class="line1">${dot(info.get(t.id)?.primaryColor)}<span class="school">${schoolLink(w, c, t)}</span></div><div class="sub">Makes it ${of10k(t.po)}</div></div></li>`)
    .join('\n');

  const prose = c.private ? '' : compareProse(w, c);
  if (prose) jump.push(['Other states', '#other-states']);
  const siblings = w.classes.filter((x) => x !== c && x.href);
  if (siblings.length) jump.push(['Other classes', '#other-classes']);

  const about = aboutClass(w, c)
    .map(([h, p]) => `<div><h3>${esc(h)}</h3><p>${esc(p)}</p></div>`)
    .join('');
  const crumbs = [['Football Coach', '/'], [w.state, statePath], [c.full, null]];
  const html = `${head({ title, description, pathName, index, kind: 'class' })}
<body>
<div class="page" id="top">
${TOP}
${trail(crumbs)}
<main>
<section class="hero">
<h1 class="cond"><span class="kicker">${esc(w.state)} high school football ${YEAR}</span><span class="cls">${esc(c.full)}</span>${c.alt ? `<span class="alt">${esc(c.alt)}</span>` : ''}</h1>
<p>Football Coach played the ${YEAR} season 10,000 times. Here is how ${esc(c.full)} plays out.</p>
<div class="meta">${c.n} schools${multi ? ` in ${c.districts.length} ${plural(c.unit, c.districts.length)}` : ''}</div>
</section>
<section class="sec">
<h2 class="cond">About ${esc(c.full)}</h2>
<div class="card about">${about}</div>
</section>
<nav class="sec" aria-label="On this page"><div class="label">Jump to</div><div class="jump">${jump.map(([l, h]) => `<a href="${h}">${esc(l)}</a>`).join('')}</div></nav>
<section class="sec" id="top-25">
<h2 class="cond">Top ${Math.min(25, c.n)} in ${esc(c.full)}</h2>
<p class="lede">Ranked by how often each school wins ${c.private || w.state === 'California' ? 'it' : 'state'} in the game.</p>
<div class="card"><ol class="list">
${top}
</ol></div>
</section>
${multi ? `<section class="sec">
<h2 class="cond">${esc(cap(c.unit))} races</h2>
<p class="lede">Who wins each ${esc(c.unit)} in the game, and the games that decide it.</p>
${racesHtml}
</section>` : ''}
<section class="sec" id="playoffs">
<h2 class="cond">Most likely to make the playoffs</h2>
<p class="lede">The ${Math.min(10, c.n)} schools that make the playoffs most often in the game.</p>
<div class="card"><ol class="list">
${po}
</ol></div>
</section>
${prose ? `<section class="sec" id="other-states">
<h2 class="cond">${esc(c.full)} vs other states</h2>
<p class="lede">Football Coach rates every class in the country by its 10 best teams. Here is where ${esc(c.full)} lands.</p>
<p>${prose}</p>
</section>` : ''}
${siblings.length ? `<section class="sec" id="other-classes">
<h2 class="cond">Other ${esc(w.state)} ${w.state === 'California' ? 'sections' : 'classes'}</h2>
<div class="jump">${siblings.map((x) => `<a href="${x.href}">${esc(x.full)}</a>`).join('')}</div>
</section>` : ''}
</main>
<div class="totop"><a href="#top">↑ Back to top</a></div>
${footer(w, crumbs, pathName)}
</div>
${breadcrumbLd([['Football Coach', '/'], [w.state, statePath], [c.full, pathName]])}
</body>
</html>
`;
  write(pathName, html);
  return { pathName, index, title };
}

// ---------------------------------------------------------------------------------------------------------------
// Write
// ---------------------------------------------------------------------------------------------------------------

const written = [];
function write(pathName, html) {
  const file = path.join(root, 'public', ...pathName.split('/').filter(Boolean), 'index.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
  written.push(pathName);
}

const pages = [];
for (const w of WORLD) {
  pages.push({ ...statePage(w), kind: 'state', state: w.state });
  for (const c of w.classes) if (c.page) pages.push({ ...classPage(w, c), kind: 'class', state: w.state });
}

// Class pages from an earlier build whose class is gone or renamed (only folders this script wrote: they carry its marker)
const keep = new Set(written);
for (const w of WORLD) {
  const dir = path.join(root, 'public', slugify(w.state));
  for (const sub of fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory())) {
    const file = path.join(dir, sub.name, 'index.html');
    if (keep.has(`/${slugify(w.state)}/${sub.name}/`) || !fs.existsSync(file)) continue;
    if (/<meta name="page-kind" content="class"|\/hub-pages\/hub\.css/.test(fs.readFileSync(file, 'utf8'))) {
      fs.rmSync(path.join(dir, sub.name), { recursive: true });
      console.log(`Removed the old page /${slugify(w.state)}/${sub.name}/`);
    }
  }
}

// The title screen's line (src/components/SplashScreen.tsx) and the same words in index.html for crawlers that don't
// run the game: the top states, then three more picked at random with each build, as the pages' footers are. Crawl
// order: homepage -> state pages -> class pages -> school pages.
{
  // No school links here: the homepage leads to state pages, they lead to class pages, and those to school pages
  const T = (t) => ({ t: t });
  const S = (state) => ({ t: state, href: `/${slugify(state)}/`, state });
  const list = (items, last = ' or ') => items.flatMap((x, i) => [...(i === 0 ? [] : [T(i === items.length - 1 ? last : ', ')]), x]);
  const featured = FEATURED.map(S);
  const extra = HOME_EXTRA.map(S);
  const home = [T('Every state plays it its own way. Explore '), ...list(featured, ' and '), T(', then '), ...list(extra, ' and '), T('. '),
    T('Football Coach plays every game snap by snap, with each state’s real schools, classes and playoff formats, and tuned to match real high school stats. '),
    T('The rest is your story: take over a program, call the plays on Friday night and build a legacy no one else will have.')
  ];
  // The title screen's pitch quotes the school count, rounded down to the hundred ("13,400+ real high schools")
  const schoolCount = WORLD.reduce((n, w) => n + w.classes.reduce((m, c) => m + c.districts.reduce((k, d) => k + d.schools.length, 0), 0), 0);
  const schoolsOver = (Math.floor(schoolCount / 100) * 100).toLocaleString('en-US');
  fs.writeFileSync(path.join(root, 'src', 'data', 'statePages.json'), JSON.stringify({ built: BUILD_DAY, schoolsOver, home }, null, 2) + '\n');
  const block = `<!-- state links: written by scripts/hub-pages/build.mjs (the title screen's line, src/components/SplashScreen.tsx) -->
        <p style="margin: 22px auto 0; max-width: 330px; font-size: 12px; line-height: 1.6; color: #64748b">${home
          .map((x) => (x.href ? `<a href="${x.href}" style="color: #94a3b8">${esc(x.t)}</a>` : esc(x.t)))
          .join('')}</p>
        <!-- /state links -->`;
  const indexFile = path.join(root, 'index.html');
  const html = fs.readFileSync(indexFile, 'utf8').replace(/[\d,]+\+<\/strong> real high schools/, `${schoolsOver}+</strong> real high schools`);
  const re = /<!-- state links:[\s\S]*?<!-- \/state links -->/;
  const anchor = '<p style="margin-top: 24px; color: #94a3b8">Loading the game';
  if (re.test(html)) fs.writeFileSync(indexFile, html.replace(re, block));
  else if (html.includes(anchor)) fs.writeFileSync(indexFile, html.replace(anchor, `${block}\n        ${anchor}`));
  else throw new Error('index.html: no place for the state links (the "Loading the game" line is gone)');
  if (!fs.readFileSync(indexFile, 'utf8').includes(`${schoolsOver}+</strong> real high schools`)) throw new Error('index.html: the pitch no longer quotes the school count');
}

const indexed = pages.filter((p) => p.index);
console.log(`Wrote ${pages.filter((p) => p.kind === 'state').length} state pages and ${pages.filter((p) => p.kind === 'class').length} class pages; ${indexed.length} indexed (${INDEXED.length} states open, ${WAVES.next.length} waiting).`);

// The school pages' "Where they play" and "2027 preview" cards (scripts/team-pages/build.mjs draws them): for each
// school with a page (src/data/teamPages.json), its real class and district, the district's other schools, and its
// own numbers from the same 10,000-season run as the class pages. Approved in the "School page links up" mockup
// (2026-12-12).
const label = (rank, n, title) => {
  if (rank <= 3 && title >= 0.1) return 'Favorite';
  if (rank <= Math.max(5, Math.ceil(n * 0.15))) return 'Contender';
  if (rank <= Math.ceil(n * 0.4)) return 'Dark horse';
  return 'Long shot';
};
const nth = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
// "District 16-6A"; a named one reads "the SFL league" (Michigan "the OK-Red league")
const districtPhrase = (c, d) => (/^\d/.test(d.name) ? `${cap(c.unit)} ${d.name}` : new RegExp(`^${c.unit}\\b`, 'i').test(d.name) ? d.name : new RegExp(`\\b${c.unit}\\b`, 'i').test(d.name) ? `the ${d.name}` : `the ${d.name} ${c.unit}`);
{
  const cards = {};
  const teamPages = JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', 'teamPages.json'), 'utf8'));
  for (const page of teamPages) {
    const w = BY_STATE.get(page.state);
    let found = null;
    for (const c of w.classes) for (const d of c.districts) for (const s of d.schools) if (slugify(s.name) === page.school) found = { c, d, s };
    if (!found) throw new Error(`${page.path}: ${page.school} is not in the ${page.state} data`);
    const { c, d, s } = found;
    const t = c.teams.find((x) => x.id === s.id);
    cards[`${page.state}|${page.school}`] = {
      cls: `${w.state} ${c.full}`,
      clsShort: c.full,
      clsHref: c.href,
      statePath: `/${w.slug}/`,
      unit: c.unit,
      district: districtPhrase(c, d),
      rivals: d.schools.filter((x) => x.name !== s.name).map((x) => ({ name: x.name, href: null })),
      win: titleWord(w, c) === 'Title' ? 'win the title' : 'win state', // California's sections and private classes: "Title", as on the class pages
      label: label(t.rank, c.n, t.title),
      rank: `${nth(t.rank)} of ${c.n}`,
      po: t.po,
      dt: t.dt,
      title: t.title,
      record: `${t.med}-${t.games - t.med}`
    };
  }
  fs.writeFileSync(path.join(root, 'scripts', 'team-pages', 'cards.json'), JSON.stringify({ built: BUILD_DAY, cards }, null, 2) + '\n');
}

/** The class's title game stadium as a sentence says it ("at Ford Field"), or null when it isn't a named place. */
const stadium = (c) => {
  const v = cleanVenue(c.rules?.playoffs?.championshipVenue)?.split(',')[0];
  return v && /\b(Stadium|Field|Dome|Superdome|Complex|School|University)\b|Dome$/.test(v) ? v : null;
};

// The school data files: every school's page (/team_page/?state=texas&school=cypress-lakes) fills itself from its class's
// file, written here from the same run as the class pages (docs/DYNAMIC-SCHOOL-PAGES-PLAN.md §2.2):
//   public/school-data/<state>/<class>.json   the class, its districts and every school's words and numbers
//   public/school-data/<state>/index.json     address -> class file, and any class closed to search engines
//   public/school-data/meta.json              the build day
// Each school also carries its story card (h, l, p) and its title line (t, one of TITLES in public/team-pages/school.js).
{
  const dataDir = path.join(root, 'public', 'school-data');
  const legends = readLegends(root);
  const levels = readLevels(root);
  fs.rmSync(dataDir, { recursive: true, force: true });
  const stories = readStories(root);
  // A headline name other states use too ("Lincoln High School"): its title names the state, so no two titles match
  const headStates = new Map();
  for (const w of WORLD)
    for (const c of w.classes)
      for (const d of c.districts) for (const s of d.schools) (headStates.get(headlineName(s.name)) ?? headStates.set(headlineName(s.name), []).get(headlineName(s.name))).push(w.state);
  let files = 0;
  let schoolCount = 0;
  for (const w of WORLD) {
    const stateDir = path.join(dataDir, w.slug);
    fs.mkdirSync(stateDir, { recursive: true });
    const index = { state: w.state, classes: {}, schools: {}, clashes: {}, closed: w.classes.filter((c) => c.closed).map((c) => c.folder) };
    const byTown = new Map(); // town -> its schools, strongest first
    const names = new Map(); // name -> how many schools have it
    const twins = new Map(); // name slug -> the schools that have it
    for (const c of w.classes)
      for (const d of c.districts)
        for (const s of d.schools) {
          names.set(s.name, (names.get(s.name) ?? 0) + 1);
          if (s.city) (byTown.get(cityName(s.city)) ?? byTown.set(cityName(s.city), []).get(cityName(s.city))).push(s);
          for (const slug of new Set([slugify(s.name), slugify(sayName(s.name))])) (twins.get(slug) ?? twins.set(slug, []).get(slug)).push({ s, cls: c.full });
        }
    for (const list of byTown.values()) list.sort((a, b) => b.prestige - a.prestige || a.name.localeCompare(b.name));
    const peers = (city, name) => byTown.get(city)?.find((x) => x.name !== name)?.name;
    for (const c of w.classes) {
      const folder = c.folder;
      index.classes[folder] = c.full;
      const schools = [];
      c.districts.forEach((d, di) =>
        d.schools.forEach((s) => {
          const address = SCHOOL_SLUGS[w.state]?.[s.id];
          if (!address) throw new Error(`${w.state} ${s.name} (${s.id}) has no address: run scripts/build-all-teams.mjs`);
          const t = c.teams.find((x) => x.id === s.id);
          const legend = legends.get(`${w.state}|${s.name}`);
          const head = headlineName(s.name);
          const city = s.city ? cityName(s.city) : bracketTown(s.name);
          const bothStates = headStates.get(head);
          // A name the state has twice ("North", or "Halls" and "Halls High") goes with its town
          const clash = bothStates.filter((x) => x === w.state).length > 1;
          schools.push({
            a: address,
            id: s.id,
            name: s.name,
            ...(sayName(s.name) !== s.name && { say: sayName(s.name) }),
            head: clash && city ? `${head} in ${city}` : head,
            ...(clash && city && { twin: 1 }),
            ...(new Set(bothStates).size > 1 && { shared: 1 }),
            btn: buttonName(s.name, s.shortName),
            ...(city && { city }),
            ...(s.mascot && { mascot: s.mascot }),
            ...(s.colorsConfirmed !== false && { colors: [s.primaryColor, s.secondaryColor] }),
            group: jobGroup({ prestige: s.prestige, level: levels.get(s.id) ?? 9, legend }),
            ...(legend && { legend }),
            d: di,
            label: label(t.rank, c.n, t.title),
            rank: t.rank,
            po: t.po,
            dt: t.dt,
            title: t.title,
            ...(t.games > 0 && { record: `${t.med}-${t.games - t.med}` }) // none for a school with no games scheduled
          });
          if (index.schools[address]) throw new Error(`${w.state}: two schools at ${address}`);
          index.schools[address] = folder;
        })
      );
      const districts = c.districts.map((d) => ({ name: d.name, phrase: d.name ? districtPhrase(c, d) : null }));
      const isTitle = titleWord(w, c) === 'Title';
      const out = {
        state: w.state,
        stateHref: `/${w.slug}/`,
        cls: `${w.state} ${c.full}`,
        clsShort: c.full,
        clsHref: c.href,
        ...(c.closed && { closed: 1 }), // its schools aren't links, and their pages tell search engines to leave them out
        unit: c.unit,
        win: isTitle ? 'win the title' : 'win state',
        ...(!isTitle && stadium(c) && { venue: stadium(c) }),
        n: c.n,
        districts,
        schools
      };
      const prestige = new Map(c.districts.flatMap((d) => d.schools.map((s) => [s.id, s.prestige])));
      const told = classStories({
        state: w.state,
        cls: c.full,
        stories,
        peers,
        schools: schools.map((s) => ({ ...s, sameName: names.get(s.name) > 1, prestige: prestige.get(s.id), district: { key: s.d, phrase: districts[s.d].phrase } }))
      });
      schools.forEach((s, i) => {
        s.story = told[i];
        const written = stories[`${w.state}|${s.a}`];
        if (written?.goal) s.goal = written.goal;
        if (written?.venue) s.venue = written.venue;
        const lines = titlesFor(out, s);
        s.t = lines[i % lines.length]; // neighbors in a district take the lines in turn
      });
      fs.writeFileSync(path.join(stateDir, `${folder}.json`), JSON.stringify(out) + '\n');
      files++;
      schoolCount += schools.length;
    }
    // A plain name no school holds (state=ohio&school=north): the "not found" page lists the schools that share it
    for (const [slug, list] of twins)
      if (!index.schools[slug]) index.clashes[slug] = list.map(({ s, cls }) => ({ a: SCHOOL_SLUGS[w.state][s.id], name: sayName(s.name), city: s.city ? cityName(s.city) : bracketTown(s.name), cls }));
    fs.writeFileSync(path.join(stateDir, 'index.json'), JSON.stringify(index) + '\n');
    files++;
  }
  fs.writeFileSync(path.join(dataDir, 'meta.json'), JSON.stringify({ built: BUILD_DAY }) + '\n');
  console.log(`Wrote ${files + 1} school data files for ${schoolCount} schools (public/school-data/).`);
}

// The school pages (with their new cards), then the sitemap, the vendor list and docs/site-pages.csv
// (scripts/team-pages/build.mjs runs scripts/site-map/build.mjs; it finds these pages by their marker)
execFileSync(process.execPath, [path.join(root, 'scripts', 'team-pages', 'build.mjs')], { stdio: 'inherit' });
