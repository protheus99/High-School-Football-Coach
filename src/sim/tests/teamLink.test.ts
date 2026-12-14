import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { parseTeamLink, slugify } from '../teamLink';
import { loadProgramIndex } from '../programIndex';
import type { Program } from '../quickPick';
import { linkedProgram, schoolAddress, stateAddress } from '../schoolAddress';
import { careerArgs } from '../newGameStart';
import { rulesForState } from '../stateRules';

describe('Links into New Game from the school pages', () => {
  it('turns names into the slugs the pages use', () => {
    expect(slugify('Cypress Lakes')).toBe('cypress-lakes');
    expect(slugify("St. Peter's Prep")).toBe('st-peter-s-prep');
    expect(slugify('North Carolina')).toBe('north-carolina');
  });

  it('reads any state in the game and the school address, with the tracking values', () => {
    expect(parseTeamLink('?state=alabama&school=thompson&src=team_page&v=page')).toEqual({ state: 'Alabama', address: 'thompson', source: 'team_page', variant: 'page' });
    expect(parseTeamLink('?state=oregon&school=jesuit')).toMatchObject({ state: 'Oregon', address: 'jesuit' });
    expect(parseTeamLink('?state=district-of-columbia&school=dunbar')?.state).toBe('District of Columbia');
    expect(parseTeamLink('?state=Texas&school=Cypress%20Lakes')).toMatchObject({ state: 'Texas', address: 'cypress-lakes' });
  });

  it('ignores links with no school or a state not in the game, and odd tracking values', () => {
    expect(parseTeamLink('')).toBeNull();
    expect(parseTeamLink('?state=texas')).toBeNull();
    expect(parseTeamLink('?state=ontario&school=central')).toBeNull();
    expect(parseTeamLink('?state=texas&school=---')).toBeNull();
    expect(parseTeamLink('?state=texas&school=duncanville&src=<script>')?.source).toBeUndefined();
  });

  it('opens the school at that address, and nothing for an address no school holds', async () => {
    const { programs } = await loadProgramIndex();
    const open = (search: string) => linkedProgram(programs, parseTeamLink(search)!);
    expect(open('?state=texas&school=cypress-lakes')?.name).toBe('Cypress Lakes');
    expect(open('?state=oregon&school=jesuit')).toMatchObject({ state: 'Oregon', name: 'Jesuit' });
    expect(open('?state=florida&school=seminole-sanford')?.id).toBe('team_seminole');
    expect(open('?state=iowa&school=washington')?.id).toBe('team_iowa_washington');
    expect(open('?state=texas&school=nowhere-high')).toBeUndefined();
    expect(open('?state=ohio&school=north')).toBeUndefined(); // every North in Ohio carries its city
  });

  it("every one of the country's schools: its address opens that school, in the job New Game gives it", async () => {
    const { programs } = await loadProgramIndex();
    const byAddress = new Map<string, Program>();
    for (const p of programs) {
      const key = `${p.state}|${schoolAddress(p.state, p.id ?? '', p.name)}`;
      expect(byAddress.get(key)?.name, key).toBeUndefined();
      byAddress.set(key, p);
    }
    expect(programs.length).toBeGreaterThan(13000);
    for (const p of programs) {
      const link = parseTeamLink(`?state=${stateAddress(p.state)}&school=${schoolAddress(p.state, p.id ?? '', p.name)}`)!;
      expect(byAddress.get(`${link.state}|${link.address}`)?.key, `${p.state} ${p.name}`).toBe(p.key);
    }
    // The match New Game runs, on a sample from every state
    for (const p of programs.filter((_, i) => i % 97 === 0)) expect(linkedProgram(programs, { state: p.state, address: schoolAddress(p.state, p.id ?? '', p.name) })?.key).toBe(p.key);
  });
});

// The pages written by scripts/team-pages/build.mjs: each one's button must open its own school in the game
const PITCH_REWRITE_PENDING = new Set(['/florida/jupiter/', '/texas/cypress-lakes/']);

describe('The team pages in public/', () => {
  const publicDir = join(__dirname, '..', '..', '..', 'public');
  const pages = readdirSync(publicDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .flatMap((state) =>
      readdirSync(join(publicDir, state.name), { withFileTypes: true })
        .filter((d) => d.isDirectory() && existsSync(join(publicDir, state.name, d.name, 'start', 'index.html')))
        .map((school) => ({ path: `/${state.name}/${school.name}/`, dir: join(publicDir, state.name, school.name) }))
    );

  it('finds the pages', () => {
    expect(pages.length).toBeGreaterThanOrEqual(5);
  });

  it.each(pages)('$path opens its school in New Game, in the job the page pitches', async ({ path, dir }) => {
    const { programs } = await loadProgramIndex();
    for (const file of ['index.html', join('start', 'index.html')]) {
      const html = readFileSync(join(dir, file), 'utf8');
      const game = html.match(/data-game="([^"]+)"/)![1].replace(/&amp;/g, '&');
      const link = parseTeamLink(game.slice(1));
      expect(link, `${path}${file}`).not.toBeNull();
      const program = linkedProgram(programs, link!);
      expect(program, `${path}${file}`).toBeDefined();
      expect(`/${stateAddress(program!.state)}/${schoolAddress(program!.state, program!.id ?? '', program!.name)}/`).toBe(path);
      // Cypress Lakes and Jupiter still pitch an open job while New Game opens them in Reclaiming the Crown: their stories
      // are rewritten in build step 5 (docs/DYNAMIC-SCHOOL-PAGES-PLAN.md, choice F); this fails once they are, to drop the list
      if (PITCH_REWRITE_PENDING.has(path)) expect(html).toContain('data-scenario="OPEN"');
      else expect(html).toContain(`data-scenario="${careerArgs(program!).scenario}"`);
      // The stadium named on the page is the state's real title game venue (a powerhouse's team page names none)
      const venue = rulesForState(link!.state).playoffs.championshipVenue.replace(/\s*\(.*\)$/, '');
      if (!html.includes('chase a national title')) expect(html).toContain(venue.replace(/&/g, '&amp;'));
      expect(html.toLowerCase()).not.toContain('bracket');
    }
  });

  // The layout approved on 2026-12-12: the button right under the headline (on the first screen of any phone), the
  // "Where they play" and "2027 preview" cards linking to a class page that exists, and a second button at the end
  it.each(pages)('$path has its button up top, its cards and a second button', ({ path, dir }) => {
    const html = readFileSync(join(dir, 'index.html'), 'utf8');
    expect(html, path).toMatch(/<section class="hero">\s*<h1>[\s\S]*?<\/h1>\s*<a class="play" data-spot="top"/);
    expect(html).toContain('<section class="where">');
    expect(html).toContain('<section class="preview">');
    expect(html).toContain('not linked to real games or any prediction');
    expect(html).toContain('data-spot="bottom"');
    const cls = html.match(/<section class="where">[\s\S]*?<a href="(\/[^"]+\/)">/)![1];
    expect(existsSync(join(publicDir, cls, 'index.html')), cls).toBe(true);
  });
});
