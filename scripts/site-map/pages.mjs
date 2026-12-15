// The site's page list: every public address of footballcoachgame.com, with what search engines and outside vendors
// may do with it. scripts/site-map/build.mjs turns it into the sitemap, the vendor list and docs/SITEMAP.md.
//
// How it scales: no page carries its own settings. Each page has a KIND, and the kind's RULES say whether search
// engines list it (index) and whether outside vendors may use it (vendors: link to it, send traffic or ads to it,
// feature it). The school pages are one shared page, /team_page/?state=texas&school=cypress-lakes: every school in
// public/school-data/ (written by scripts/hub-pages/build.mjs) has its address here, except those of a class closed to
// search engines (scripts/hub-pages/closed.json). Exceptions, such as a school that asks to be left out, go in OVERRIDES.
import { existsSync, readdirSync, readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { pagePath, schoolMeta } from '../../public/team-pages/school.js';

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
  start: { index: false, vendors: false, about: 'The school pages\' shared "what to expect" step: reached only from a school page (and part of a test); it carries noindex' },
  private: { index: false, vendors: false, about: 'Test tools and match data: blocked in robots.txt' }
};

/** Single pages that differ from their kind's rule. Key: the address. Example: { '/team_page/?state=texas&school=allen': { vendors: false, note: 'The school asked' } } */
export const OVERRIDES = {};

/** The first 5 school pages at their old addresses, until the release redirects them to the shared page. */
const OLD_SCHOOLS = JSON.parse(readFileSync(join(root, 'src', 'data', 'teamPages.json'), 'utf8'))
  .map((p) => p.path)
  .filter((path) => existsSync(join(root, 'public', path, 'index.html')));
for (const path of OLD_SCHOOLS) OVERRIDES[path] = { index: false, vendors: false, note: 'old address: the release redirects it to the shared school page' };

/** The site's own pages (the school pages come from the game's data). */
const FIXED = [
  { path: '/', kind: 'game', title: 'Football Coach High School Edition', file: 'index.html' },
  { path: '/about', kind: 'info', title: 'About the Game', file: 'public/about.html' },
  { path: '/privacy', kind: 'legal', title: 'Privacy Policy', file: 'public/privacy.html' },
  { path: '/terms', kind: 'legal', title: 'Terms of Service', file: 'public/terms.html' },
  { path: '/start/', kind: 'start', title: 'Get ready to coach', file: 'public/start/index.html' },
  { path: '/replay-data/', kind: 'private', title: 'Match field play data' },
  { path: '/playtest/', kind: 'private', title: 'Playtest pages' }
];

/** "St. Peter's Prep" → "st-peter-s-prep" (the same slugs as src/sim/teamLink.ts and the team pages). */
export const slugify = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** Every school's page, from the data files the shared page fills itself from. */
export function schoolPages() {
  const dataDir = join(root, 'public', 'school-data');
  const read = (...file) => JSON.parse(readFileSync(join(dataDir, ...file), 'utf8'));
  const found = [];
  for (const dir of readdirSync(dataDir, { withFileTypes: true }).filter((d) => d.isDirectory()))
    for (const folder of Object.keys(read(dir.name, 'index.json').classes)) {
      const cls = read(dir.name, `${folder}.json`);
      for (const s of cls.schools) {
        const meta = schoolMeta(cls, s);
        found.push({ path: pagePath(cls.state, s.a), kind: 'school', state: cls.state, school: s.name, title: meta.title, noindex: meta.noindex });
      }
    }
  return found.sort((a, b) => a.state.localeCompare(b.state) || (a.path < b.path ? -1 : 1));
}

function titleOf(file) {
  if (!file || !existsSync(file)) return null;
  const m = /<title>([^<]*)<\/title>/i.exec(readFileSync(file, 'utf8'));
  return m ? m[1].replace(/ · Football Coach High School Edition$/, '').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').trim() : null;
}

function withRules(page) {
  const rule = { ...RULES[page.kind], ...(OVERRIDES[page.path] ?? {}) };
  return { ...page, index: rule.index && !page.noindex, vendors: rule.vendors && !page.noindex, note: OVERRIDES[page.path]?.note };
}

/** Every page. Fields: path, url, kind, title, state, school, index, vendors, note. */
export function sitePages() {
  const pages = FIXED.map((p) => ({ ...p, title: titleOf(p.file && join(root, p.file)) ?? p.title }));
  for (const path of OLD_SCHOOLS) pages.push({ path, kind: 'school', title: titleOf(join(root, 'public', path, 'index.html')) });
  pages.push(...schoolPages(), ...hubPages());
  const seen = new Set();
  for (const p of pages) {
    if (seen.has(p.path)) throw new Error(`Two pages at ${p.path}`);
    seen.add(p.path);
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
    found.push({ path: `/${dir.name}/`, kind: 'state', state, title: titleOf(stateFile), noindex: noindex(html) });
    for (const sub of readdirSync(join(pub, dir.name), { withFileTypes: true }).filter((d) => d.isDirectory())) {
      const file = join(pub, dir.name, sub.name, 'index.html');
      if (!existsSync(file)) continue;
      const page = readFileSync(file, 'utf8');
      if (pageKind(page) !== 'class') continue;
      found.push({ path: `/${dir.name}/${sub.name}/`, kind: 'class', state, title: titleOf(file), noindex: noindex(page) });
    }
  }
  return found.sort((a, b) => a.path.localeCompare(b.path));
}
