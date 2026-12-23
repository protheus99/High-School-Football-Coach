import { describe, it, expect, beforeAll } from 'vitest';
import { createHash } from 'crypto';
import { existsSync, readdirSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import { parseTeamLink } from '../teamLink';
import { loadProgramIndex } from '../programIndex';
import { linkedProgram, schoolPagePath } from '../schoolAddress';
import { careerArgs } from '../newGameStart';

// The shared school page (public/team_page/, filled by public/team-pages/school.js from public/school-data/): the
// template runs here for every school the game has (docs/DYNAMIC-SCHOOL-PAGES-PLAN.md, build step 5)

interface School {
  a: string;
  id: string;
  name: string;
  head: string;
  btn: string;
  mascot?: string;
  colors?: [string, string];
  label: string;
  title: number;
  goal?: string;
  d: number;
  noindex?: boolean;
  story: { h: string; l: string; p: string };
}
interface Cls {
  state: string;
  cls: string;
  clsShort: string;
  clsHref: string | null;
  closed?: 1;
  venue?: string;
  win: string;
  districts: { name: string; phrase: string | null }[];
  schools: School[];
}
interface Index {
  state: string;
  schools: Record<string, string>;
  clashes: Record<string, { a: string; name: string }[]>;
}
interface Variant {
  level: number;
  t: number;
  d: number;
  title: string;
  desc: string;
}
interface Level {
  step: number;
  title: string;
  desc: string;
}
interface Wording {
  LEVELS: Level[];
  TESTS: Record<'state' | 'class', { titles: unknown[]; descriptions: { close: string }[] }>;
  variantOf(kind: string, pathName: string): Variant;
}
interface Page {
  SITE: string;
  schoolHtml(cls: Cls, s: School): string;
  startHtml(cls: Cls, s: School): string;
  schoolMeta(cls: Cls, s: School): { title: string; description: string; canonical: string; noindex: boolean; breadcrumbs: { itemListElement: { item: string }[] } };
  variantOf(state: string, address: string): Variant;
  LEVELS: Level[];
  TITLES: { first: number; text(school: string, goal: string): string }[];
  DESCRIPTIONS: { first: number; close: string; favorite?: string }[];
  notFoundHtml(index: Index | null, address: string): string;
  failedHtml(state: string, address: string): string;
  theme(s: School): { field: string; accent: string; edge: string; style: string };
  contrast(a: string, b: string): number;
  scenarioOf(s: School): string;
}

const pub = resolve(__dirname, '../../../public');
const dataDir = join(pub, 'school-data');
const read = <T,>(...parts: string[]): T => JSON.parse(readFileSync(join(dataDir, ...parts), 'utf8'));
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').replace(/ ([,.?])/g, '$1').trim();

let page: Page;
const indexes: Index[] = [];
const all: { cls: Cls; s: School; html: string; key: string }[] = [];

beforeAll(async () => {
  page = (await import(/* @vite-ignore */ join(pub, 'team-pages', 'school.js').replace(/\\/g, '/'))) as Page;
  for (const st of readdirSync(dataDir, { withFileTypes: true }).filter((d) => d.isDirectory())) {
    const index = read<Index>(st.name, 'index.json');
    indexes.push(index);
    for (const file of new Set(Object.values(index.schools))) {
      const cls = read<Cls>(st.name, `${file}.json`);
      for (const s of cls.schools) all.push({ cls, s, html: page.schoolHtml(cls, s), key: `${cls.state} ${s.a}` });
    }
  }
}, 60_000);

const find = (state: string, address: string) => all.find((x) => x.cls.state === state && x.s.a === address)!;
/** Every problem, so a failure names the schools. */
const problems = (check: (x: (typeof all)[number]) => string | false | undefined) => all.map((x) => [x.key, check(x)]).filter(([, p]) => p).slice(0, 10);

describe('The shared school page, filled for every school', () => {
  it('has no gaps, none of the words kept off the pages, and the button under the headline', () => {
    expect(all.length).toBeGreaterThan(13_000);
    expect(
      problems(({ cls, s, html }) => {
        const words = text(html + page.startHtml(cls, s));
        if (/undefined|\bnull\b|\bNaN\b|\[object|\{\w+\}/.test(words)) return 'a gap';
        if (/\bbrackets?\b|\bthe the\b|\bhiring\b|\bapply\b|\bvacancy\b|\bopening\b|,,|\.\./i.test(words)) return `a word: ${/.{0,20}(bracket|the the|hiring|apply|vacancy|opening|,,|\.\.).{0,20}/i.exec(words)?.[0]}`;
        if (!/^\s*<section class="hero">\s*<h1>[^]*?<\/h1>\s*<a class="play" data-spot="top" href="\/start\/\?state=/.test(html)) return 'no button on top';
        if (!s.story.h || !s.story.l || !s.story.p) return 'no story';
        if (s.btn.length > 16) return 'a long button';
      })
    ).toEqual([]);
  });

  it('has a title, description and canonical address of its own', () => {
    const seen = new Map<string, string>();
    expect(
      problems(({ cls, s, key }) => {
        const m = page.schoolMeta(cls, s);
        for (const tag of [m.title, m.description, m.canonical]) {
          if (seen.has(tag)) return `"${tag}" is also ${seen.get(tag)}`;
          seen.set(tag, key);
          if (/undefined|\bnull\b|\bNaN\b|\b(hiring|apply|vacancy|position)\b/.test(tag)) return tag;
        }
        // A number always says it's from the sim
        if (/\d (in|of) \d|10K|10,000/.test(m.title) && !/\bsim/i.test(m.title)) return m.title;
        if (!/\bsim\b/i.test(m.description)) return m.description;
        // The school's full name, and no site name after the title
        if (!m.title.includes(s.head) || m.title.includes('|')) return m.title;
        if (m.canonical !== page.SITE + schoolPagePath(cls.state, s.id, s.name)) return m.canonical;
        if (m.noindex) return 'noindex';
      })
    ).toEqual([]);
  });

  it('opens its own school in New Game, in the job the page pitches', async () => {
    const { programs } = await loadProgramIndex();
    const byState = new Map<string, typeof programs>();
    for (const p of programs) (byState.get(p.state) ?? byState.set(p.state, []).get(p.state)!).push(p);
    expect(
      problems(({ cls, s }) => {
        const href = /class="play" data-spot="start" href="\/([^"]+)"/.exec(page.startHtml(cls, s))![1].replace(/&amp;/g, '&');
        const program = linkedProgram(byState.get(cls.state)!, parseTeamLink(href)!);
        if (program?.id !== s.id) return `opens ${program?.name}`;
        if (careerArgs(program).scenario !== page.scenarioOf(s)) return 'another job';
      })
    ).toEqual([]);
  });

  it('splits the schools evenly into the wording test, each page in its own variants', () => {
    const cells = new Map<string, number>();
    const levels = [0, 0];
    expect(
      problems(({ cls, s, html }) => {
        const v = page.variantOf(cls.state, s.a);
        cells.set(`${v.title} ${v.desc}`, (cells.get(`${v.title} ${v.desc}`) ?? 0) + 1);
        levels[v.level]++;
        const m = page.schoolMeta(cls, s);
        const level = page.LEVELS[v.level];
        // The title's own words, before and after the school's name
        const [before, after] = page.TITLES[v.t].text('#', s.goal ?? cls.win).split('#');
        if (!m.title.startsWith(level.title + before) || !m.title.endsWith(after)) return `${v.title}: ${m.title}`;
        if (!m.description.startsWith(level.desc) || !/ shot at the | never won the /.test(m.description)) return `${v.desc}: ${m.description}`;
        const pattern = page.DESCRIPTIONS[v.d];
        const close = s.title >= 0.35 ? (pattern.favorite ?? pattern.close) : pattern.close;
        if (!m.description.endsWith(close)) return `${v.desc}: ${m.description}`;
        // The story card opens like the description, and both say it's a game at either level
        const legacy = /<p class="legacy">([^]*?)<\/p>/.exec(html)![1];
        if (!legacy.startsWith(level.desc)) return 'the story lead';
        for (const words of [m.description, legacy]) if (!(v.level ? /^High school football game: / : / in this game\. /).test(words)) return `no game: ${words}`;
        if (/<section class="where">\s*<h2>[^<]*<\/h2>\s*<p>In the game, /.test(html) !== (v.level === 1)) return 'where they play';
      })
    ).toEqual([]);
    // 6 titles and 6 descriptions, a level shared: 18 pairs
    expect(cells.size).toBe(18);
    for (const n of cells.values()) expect(Math.abs(n / (all.length / 18) - 1)).toBeLessThan(0.15);
    for (const n of levels) expect(Math.abs(n / (all.length / 2) - 1)).toBeLessThan(0.05);
  });

  it('gives every state and class page its own variants of the test, in title, description and text', async () => {
    const wording = (await import(/* @vite-ignore */ resolve(pub, '../scripts/hub-pages/wording.mjs').replace(/\\/g, '/'))) as Wording;
    const states = [...new Set(all.map(({ cls }) => cls.state.toLowerCase().replace(/ /g, '-')))];
    const paths = states.flatMap((st) => [`/${st}/`, ...readdirSync(join(pub, st), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => `/${st}/${d.name}/`)]);
    const seen = new Set<string>();
    const cells = { state: new Set<string>(), class: new Set<string>() };
    const wrong = paths.filter((path) => {
      const html = readFileSync(join(pub, path, 'index.html'), 'utf8');
      const kind = /<meta name="page-kind" content="(state|class)"/.exec(html)![1] as 'state' | 'class';
      const v = wording.variantOf(kind, path);
      cells[kind].add(`${v.title} ${v.desc}`);
      const level = wording.LEVELS[v.level];
      const title = /<title>(.*?)<\/title>/.exec(html)![1];
      const description = /<meta name="description" content="([^"]*)"/.exec(html)![1];
      const hero = /<section class="hero">[^]*?<p>([^]*?)<\/p>/.exec(html)![1];
      const close = wording.TESTS[kind].descriptions[v.d].close;
      const unique = !seen.has(title) && !seen.has(description);
      seen.add(title).add(description);
      return !unique || !title.startsWith(level.title) || !title.endsWith('?') || !description.startsWith(level.desc) || !/\bsim\b/.test(description) || !description.endsWith(close) || !hero.startsWith(level.desc);
    });
    expect(wrong.slice(0, 10)).toEqual([]);
    // Both levels of one pattern on the state pages; 2 title and 2 description patterns at both on the class pages
    expect(cells.state.size).toBe(2);
    expect(cells.class.size).toBe(8);
  });

  it('every page a searcher can land on outside the test has a description that says it is a game', () => {
    const description = (file: string) => /<meta name="description" content="([^"]*)"/.exec(readFileSync(file, 'utf8'))?.[1] ?? '';
    const states = [...new Set(all.map(({ cls }) => cls.state.toLowerCase().replace(/ /g, '-')))];
    const hubs = states.flatMap((st) => [
      join(pub, st, 'index.html'),
      ...readdirSync(join(pub, st), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => join(pub, st, d.name, 'index.html'))
    ]);
    expect(hubs.length).toBeGreaterThan(300);
    const others = [resolve(pub, '../index.html'), join(pub, 'about.html'), join(pub, 'team_page', 'index.html')];
    expect([...hubs, ...others].filter((file) => !/\bgame\b/i.test(description(file))).slice(0, 10)).toEqual([]);
    expect(new Set(hubs.map(description)).size).toBe(hubs.length);
  });

  it('never tells two schools in one class the same story', () => {
    const seen = new Set<string>();
    expect(
      problems(({ cls, s }) => {
        const key = [cls.cls, s.story.h, s.story.l, s.story.p].join('|');
        if (seen.has(key)) return s.story.l;
        seen.add(key);
      })
    ).toEqual([]);
  });

  it('links only to schools and class pages that exist, and every school from another one', () => {
    const addresses = new Set(all.map(({ cls, s }) => schoolPagePath(cls.state, s.id, s.name)));
    const linked = new Set<string>();
    expect(
      problems(({ html }) => {
        for (const [, href] of html.matchAll(/<a href="([^"]+)"/g)) {
          const to = href.replace(/&amp;/g, '&');
          if (to.startsWith('/team_page/')) {
            if (!addresses.has(to)) return to;
            linked.add(to);
          } else if (!existsSync(join(pub, to, 'index.html'))) return to;
        }
      })
    ).toEqual([]);
    // A few have no district mate and no neighbor close enough: the class page and the sitemap lead there
    expect([...addresses].filter((a) => !linked.has(a)).length).toBeLessThan(300);
    expect(
      problems(({ cls, s }) => {
        const mates = cls.districts[s.d].phrase ? cls.schools.filter((x) => x.d === s.d) : [];
        if (mates.length > 1 && !linked.has(schoolPagePath(cls.state, s.id, s.name))) return 'no page links here';
      })
    ).toEqual([]);
  });

  it('class pages link every school they name, and every school is a few taps from a class page', () => {
    const names = new Map(all.map(({ cls, s }) => [schoolPagePath(cls.state, s.id, s.name), s.name]));
    const classes = [...new Set(all.map(({ cls }) => cls))];
    const bad: string[] = [];
    const reached = new Set<string>();
    for (const cls of classes.filter((c) => c.clsHref)) {
      const html = readFileSync(join(pub, cls.clsHref!, 'index.html'), 'utf8');
      const here = new Set<string>();
      for (const [, href, label] of html.matchAll(/<a href="(\/team_page\/[^"]*)">(.*?)<\/a>/g)) {
        const to = href.replace(/&amp;/g, '&');
        const name = names.get(to);
        // The school the link names, with its town when the class has the name twice
        if (!name || !(text(label) === name || text(label).startsWith(`${name} (`))) bad.push(`${cls.clsHref} "${text(label)}" -> ${to}`);
        here.add(to);
        reached.add(to);
      }
      const missing = cls.schools.filter((s) => !here.has(schoolPagePath(cls.state, s.id, s.name)));
      if (missing.length && (cls.districts.length > 1 || cls.schools.length - missing.length < Math.min(25, cls.schools.length))) bad.push(`${cls.clsHref} doesn't link ${missing.length} schools`);
      if (/<span><span class="dot"/.test(html)) bad.push(`${cls.clsHref} names a school without a link`);
    }
    expect(bad.slice(0, 10)).toEqual([]);
    // From there the schools' own cards lead on
    for (let more = true; more; ) {
      more = false;
      for (const { cls, s, html } of all) {
        if (!reached.has(schoolPagePath(cls.state, s.id, s.name))) continue;
        for (const [, href] of html.matchAll(/<a href="(\/team_page\/[^"]*)"/g)) {
          const to = href.replace(/&amp;/g, '&');
          if (!reached.has(to)) more = !!reached.add(to);
        }
      }
    }
    const lost = all.filter(({ cls, s }) => cls.clsHref && !reached.has(schoolPagePath(cls.state, s.id, s.name)));
    expect(lost.map(({ cls, s }) => `${cls.cls}: ${s.name}`)).toEqual([]);
    // Classes too small for a page of their own: the sitemap leads there
    expect(all.filter(({ cls }) => !cls.clsHref).length).toBeLessThan(50);
  });

  it('the homepage and the state pages lead to class pages, never straight to a school', () => {
    const pages = [resolve(pub, '../index.html'), ...[...new Set(all.map(({ cls }) => cls.state))].map((st) => join(pub, st.toLowerCase().replace(/ /g, '-'), 'index.html'))];
    expect(pages.filter((file) => readFileSync(file, 'utf8').includes('/team_page/'))).toEqual([]);
  });

  it('a class closed to search engines loses its links and its place in the index (closed.json)', () => {
    const { cls } = all.find(({ s }) => s.a === 'cypress-lakes')!;
    const s = cls.schools.find((x) => x.a === 'cypress-lakes')!;
    const closed = { ...cls, closed: 1 as const };
    expect(page.schoolMeta(cls, s).noindex).toBe(false);
    expect(page.schoolMeta(closed, s).noindex).toBe(true);
    expect(page.schoolHtml(closed, s)).not.toContain('href="/team_page/');
    expect(text(page.schoolHtml(closed, s))).toBe(text(page.schoolHtml(cls, s)));
  });

  it('reads on every school color', () => {
    expect(
      problems(({ s }) => {
        const t = page.theme(s);
        if (page.contrast(t.field, '#FFFFFF') < 4.5) return `white on ${t.field}`;
        if (page.contrast(t.accent, t.field) < 3) return `${t.accent} on ${t.field}`;
        if (page.contrast(t.edge, '#FFFFFF') < 4.5) return `the tag on ${t.edge}`;
      })
    ).toEqual([]);
  });

  it('fills the gaps the approved way: no mascot, no colors, no district, a shared name, a long district', () => {
    const gaps = find('Alabama', 'central-tuscaloosa');
    expect(text(gaps.html)).toContain('Where Central Tuscaloosa plays');
    expect(page.theme(gaps.s).field).toBe(page.theme({ ...gaps.s, colors: undefined }).field);
    expect(text(find('Colorado', 'palisade').html)).toMatch(/plays in Colorado Class \dA\. In Football Coach’s 2027 forecast, the schools closest to them are ([^,.]+, ){3}[^,.]+ and [^,.]+\./);
    expect(text(find('Ohio', 'springfield-holland').html)).toContain('Can you help Springfield High School in Holland win state?');
    expect(text(find('Virginia', 'freedom-south-riding').html)).toContain('Can you help Freedom High School in South Riding win state?');
    const long = all.find(({ html }) => / and \d+ more schools\./.test(text(html)))!;
    expect(/<section class="where">[^]*?<\/section>/.exec(long.html)![0].match(/<a href="\/team_page\//g)).toHaveLength(8);
  });

  // The first five pages moved here (public/_redirects): their hand-written stories and goals came along
  it.each([
    ['Alabama', 'thompson', 'build a dynasty'],
    ['Georgia', 'valdosta', 'win state'],
    ['California', 'folsom', 'win state'],
    ['Florida', 'jupiter', 'win state'],
    ['Texas', 'cypress-lakes', 'win state']
  ])('keeps the story written for %s %s', (state, address, goal) => {
    const { html } = find(state, address);
    const { stories } = JSON.parse(readFileSync(resolve(pub, '../scripts/data/school-stories.json'), 'utf8')) as { stories: Record<string, { h: string; l: string; p: string }> };
    const story = stories[`${state}|${address}`];
    for (const line of [story.h, story.l, story.p, `${goal}?`]) expect(text(html)).toContain(line);
  });
});

describe('The old school pages', () => {
  const rules = readFileSync(join(pub, '_redirects'), 'utf8').split(/\r?\n/).filter((l) => l && !l.startsWith('#')).map((l) => l.split(' '));
  it('lead to their school at its new address, with and without the last slash', () => {
    expect(rules).toHaveLength(20);
    for (const [from, to, code] of rules) {
      const [, state, school, start] = /^\/([a-z-]+)\/([a-z-]+)(\/start)?\/?$/.exec(from)!;
      expect(to).toBe(`/${start ? 'start' : 'team_page'}/?state=${state}&school=${school}`);
      expect(code).toBe('301');
      expect(indexes.find((x) => x.state.toLowerCase() === state)!.schools[school], from).toBeDefined();
    }
  });
  it('are gone from public/, where a file would win over its redirect', () => {
    expect(rules.filter(([from]) => existsSync(join(pub, from))).map(([from]) => from)).toEqual([]);
  });
});

describe('A school page with no school', () => {
  it('names the schools that share the name, and leads to the state', () => {
    const ohio = indexes.find((x) => x.state === 'Ohio')!;
    const html = page.notFoundHtml(ohio, 'north');
    expect(text(html)).toContain('Ohio has 2 schools called North');
    expect(html).toContain('href="/team_page/?state=ohio&amp;school=north-akron"');
    expect(html).toContain('href="/ohio/"');
    for (const index of indexes)
      for (const [address, list] of Object.entries(index.clashes)) {
        expect(index.schools[address], `${index.state} ${address}`).toBeUndefined();
        for (const x of list) expect(index.schools[x.a], `${index.state} ${x.a}`).toBeDefined();
      }
  });
  it('says so for an unknown school or state', () => {
    expect(text(page.notFoundHtml(indexes[0], 'no-such-school'))).toContain('We couldn’t find that school.');
    expect(page.notFoundHtml(null, 'x')).toContain('<a class="play" href="/">');
  });
  it('still opens the game when the data does not load', () => {
    expect(page.failedHtml('texas', 'allen')).toContain('href="/?state=texas&amp;school=allen&amp;src=team_page"');
  });
});

describe('The shared shells', () => {
  const version = (file: string) => createHash('sha1').update(readFileSync(join(pub, 'team-pages', file), 'utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 8);
  it.each(['team_page', 'start'])('/%s/ holds nothing of one school, and the latest script and stylesheet', (dir) => {
    const html = readFileSync(join(pub, dir, 'index.html'), 'utf8');
    expect(html).not.toMatch(/rel="canonical"|og:url/);
    expect(html.includes('name="robots"')).toBe(dir === 'start');
    // Out of date? Run node scripts/team-pages/build.mjs
    expect(html).toContain(`/team-pages/school.js?v=${version('school.js')}`);
    expect(html).toContain(`/team-pages/team.css?v=${version('team.css')}`);
    expect(html.indexOf('window.schoolPage')).toBeLessThan(html.indexOf('rel="stylesheet"'));
  });
  it('robots.txt leaves the page, its script and its data open', () => {
    const robots = readFileSync(join(pub, 'robots.txt'), 'utf8');
    for (const p of ['/team_page', '/team-pages', '/school-data']) expect(robots).not.toContain(`Disallow: ${p}`);
  });
});
