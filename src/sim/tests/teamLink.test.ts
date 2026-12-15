import { describe, it, expect } from 'vitest';
import { parseTeamLink, slugify } from '../teamLink';
import { loadProgramIndex } from '../programIndex';
import type { Program } from '../quickPick';
import { linkedProgram, schoolAddress, stateAddress } from '../schoolAddress';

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
