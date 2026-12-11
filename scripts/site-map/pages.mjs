// The site's page list: every public address of footballcoachgame.com, with what search engines and outside vendors
// may do with it. scripts/site-map/build.mjs turns it into the sitemap, the vendor list and docs/SITEMAP.md.
//
// How it scales: no page carries its own settings. Each page has a KIND, and the kind's RULES say whether search
// engines list it (index) and whether outside vendors may use it (vendors: link to it, send traffic or ads to it,
// feature it). Every school in the game's data already has its address here; it counts as live once its page is
// built (public/<state>/<school>/index.html, written by scripts/team-pages/build.mjs). Exceptions, such as a school
// that asks to be left out, go in OVERRIDES.
import { existsSync, readdirSync, readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SITE = 'https://footballcoachgame.com';

/** What each kind of page allows. index: in the sitemap and open to search engines. vendors: outside vendors may use it. */
export const RULES = {
  game: { index: true, vendors: true, about: 'The game itself (one address; its screens have no addresses of their own)' },
  info: { index: true, vendors: true, about: 'About the game' },
  legal: { index: true, vendors: false, about: 'Privacy and terms: open to read, not for promotion' },
  state: { index: true, vendors: true, about: 'One page per state: its classes and the game\'s 2027 predictions (scripts/hub-pages/build.mjs); a state not yet opened to search engines carries noindex' },
  class: { index: true, vendors: true, about: 'One page per class in a state: its districts and the game\'s 2027 predictions (scripts/hub-pages/build.mjs); noindex like its state page' },
  school: { index: true, vendors: true, about: 'One page per school: "Can you help ... win state?"' },
  start: { index: false, vendors: false, about: 'A school page\'s "what to expect" step: reached only from its school page (and part of a test); the page carries noindex' },
  private: { index: false, vendors: false, about: 'Test tools and match data: blocked in robots.txt' }
};

/** Single pages that differ from their kind's rule. Key: the address. Example: { '/texas/allen/': { vendors: false, note: 'The school asked' } } */
export const OVERRIDES = {};

/** The site's own pages (the school pages come from the game's data). */
const FIXED = [
  { path: '/', kind: 'game', title: 'Football Coach High School Edition', file: 'index.html' },
  { path: '/about', kind: 'info', title: 'About the Game', file: 'public/about.html' },
  { path: '/privacy', kind: 'legal', title: 'Privacy Policy', file: 'public/privacy.html' },
  { path: '/terms', kind: 'legal', title: 'Terms of Service', file: 'public/terms.html' },
  { path: '/replay-data/', kind: 'private', title: 'Match field play data' },
  { path: '/playtest/', kind: 'private', title: 'Playtest pages' }
];

/** "St. Peter's Prep" → "st-peter-s-prep" (the same slugs as src/sim/teamLink.ts and the team pages). */
export const slugify = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** Classes beyond the top one whose schools keep an address (New Jersey's Non-Public A left Group 5 on 2026-12-11). */
const EXTRA_CLASSES = { 'New Jersey': ['Non-Public A'] };

/**
 * The schools with an address, by state: the national states' top classes (src/data/topClasses.json) and EXTRA_CLASSES,
 * plus any school in the team data (src/data/teams/) whose page is built.
 */
export function schoolsByState() {
  const byState = new Map();
  const add = (state, name) => (byState.get(state) ?? byState.set(state, new Set()).get(state)).add(name);
  const top = JSON.parse(readFileSync(join(root, 'src', 'data', 'topClasses.json'), 'utf8'));
  for (const [state, data] of Object.entries(top)) for (const c of data.classes) for (const d of c.districts) for (const s of d.schools) add(state, s.name);
  const teamsDir = join(root, 'src', 'data', 'teams');
  for (const f of readdirSync(teamsDir).filter((x) => x.endsWith('.json'))) {
    const data = JSON.parse(readFileSync(join(teamsDir, f), 'utf8'));
    for (const c of data.classes) if (EXTRA_CLASSES[data.state]?.includes(c.className)) for (const d of c.districts) for (const s of d.schools) add(data.state, s.name);
    const stateDir = join(root, 'public', slugify(data.state));
    if (!existsSync(stateDir)) continue;
    const built = new Set(readdirSync(stateDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name));
    for (const c of data.classes) for (const d of c.districts) for (const s of d.schools) if (built.has(slugify(s.name))) add(data.state, s.name);
  }
  return [...byState]
    .map(([state, names]) => ({ state, schools: [...names].sort((a, b) => a.localeCompare(b)) }))
    .sort((a, b) => a.state.localeCompare(b.state));
}

function titleOf(file) {
  if (!file || !existsSync(file)) return null;
  const m = /<title>([^<]*)<\/title>/i.exec(readFileSync(file, 'utf8'));
  return m ? m[1].replace(/ · Football Coach High School Edition$/, '').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').trim() : null;
}

function withRules(page) {
  const rule = { ...RULES[page.kind], ...(OVERRIDES[page.path] ?? {}) };
  return { ...page, index: page.status === 'live' && rule.index && !page.noindex, vendors: page.status === 'live' && rule.vendors && !page.noindex, note: OVERRIDES[page.path]?.note };
}

/**
 * Every page, live or planned. A school page (and its start step) is live once its folder is built.
 * Fields: path, url, kind, title, state, school, status ('live' | 'planned'), index, vendors, note.
 */
export function sitePages() {
  const pages = FIXED.map((p) => ({ ...p, status: 'live', title: titleOf(p.file && join(root, p.file)) ?? p.title }));
  for (const { state, schools } of schoolsByState()) {
    const seen = new Map();
    for (const school of schools) {
      const slug = slugify(school);
      if (seen.has(slug)) throw new Error(`${state}: "${school}" and "${seen.get(slug)}" would share the address /${slugify(state)}/${slug}/`);
      seen.set(slug, school);
      const path = `/${slugify(state)}/${slug}/`;
      const page = join(root, 'public', slugify(state), slug, 'index.html');
      const start = join(root, 'public', slugify(state), slug, 'start', 'index.html');
      pages.push({ path, kind: 'school', state, school, status: existsSync(page) ? 'live' : 'planned', title: titleOf(page) ?? `${school} (not built yet)` });
      pages.push({ path: `${path}start/`, kind: 'start', state, school, status: existsSync(start) ? 'live' : 'planned', title: titleOf(start) ?? `${school} start (not built yet)` });
    }
  }
  const schoolPaths = new Set(pages.map((p) => p.path));
  for (const p of hubPages()) {
    if (schoolPaths.has(p.path)) throw new Error(`${p.path} is both a school page and a ${p.kind} page`);
    pages.push(p);
  }
  return pages.map(({ file, ...p }) => withRules({ ...p, url: SITE + p.path }));
}

const pageKind = (html) => /<meta name="page-kind" content="(state|class)"/.exec(html)?.[1];

/** The state and class pages built by scripts/hub-pages/build.mjs: public/<state>/index.html and public/<state>/<class>/index.html. */
export function hubPages() {
  const found = [];
  const pub = join(root, 'public');
  for (const dir of readdirSync(pub, { withFileTypes: true }).filter((d) => d.isDirectory())) {
    const stateFile = join(pub, dir.name, 'index.html');
    if (!existsSync(stateFile)) continue;
    const html = readFileSync(stateFile, 'utf8');
    if (pageKind(html) !== 'state') continue;
    const state = /"position":2,"name":"([^"]+)"/.exec(html)?.[1] ?? dir.name;
    const noindex = (h) => h.includes('<meta name="robots" content="noindex');
    found.push({ path: `/${dir.name}/`, kind: 'state', state, status: 'live', title: titleOf(stateFile), noindex: noindex(html) });
    for (const sub of readdirSync(join(pub, dir.name), { withFileTypes: true }).filter((d) => d.isDirectory())) {
      const file = join(pub, dir.name, sub.name, 'index.html');
      if (!existsSync(file)) continue;
      const page = readFileSync(file, 'utf8');
      if (pageKind(page) !== 'class') continue;
      found.push({ path: `/${dir.name}/${sub.name}/`, kind: 'class', state, status: 'live', title: titleOf(file), noindex: noindex(page) });
    }
  }
  return found.sort((a, b) => a.path.localeCompare(b.path));
}
