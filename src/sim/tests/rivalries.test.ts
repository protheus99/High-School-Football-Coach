import { describe, it, expect } from 'vitest';
import { RIVALRIES, SHARED_NAMES, isRivalryGame, rivalOf, rivalryName } from '../../data/rivalries';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { NATIONAL_STATES } from '../../data/topClasses';
import type { StateTeamData } from '../../data/teamData';

/** Every school in a state's team data. */
const schoolListOf = (state: string) =>
  (JSON.parse(readFileSync(join(__dirname, '..', '..', 'data', 'teams', `${state.toLowerCase().replace(/ /g, '_')}.json`), 'utf8')) as StateTeamData).classes.flatMap((c) =>
    c.districts.flatMap((d) => d.schools)
  );

/** Every school name in a state's team data. */
const schoolsOf = (state: string) => new Set(schoolListOf(state).map((s) => s.name));

describe('Rivalries data', () => {
  it('names a real school in a playable state for every school and every rival', () => {
    const entries = Object.entries(RIVALRIES).flatMap(([state, schools]) => Object.entries(schools).map(([school, r]) => ({ state, school, ...r })));
    expect(entries.length).toBeGreaterThan(600);
    for (const e of entries) {
      expect(schoolsOf(e.state).has(e.school), `${e.state}: ${e.school}`).toBe(true);
      const rivalState = e.rivalState ?? e.state;
      expect(schoolsOf(rivalState).has(e.rival), `${e.state}: ${e.school}'s rival ${rivalState}: ${e.rival}`).toBe(true);
      expect(rivalState === e.state && e.rival === e.school, `${e.school} is its own rival`).toBe(false);
      expect(e.name.trim().length, `${e.school} has a rivalry name`).toBeGreaterThan(0);
      if (e.rivalState) expect(e.rivalState).not.toBe(e.state);
    }
  });

  it('says which school it means wherever several in the state share the name', () => {
    const listed = new Set(Object.entries(RIVALRIES).flatMap(([state, schools]) => Object.entries(schools).flatMap(([school, r]) => [`${state}|${school}`, `${r.rivalState ?? state}|${r.rival}`])));
    const shared: string[] = [];
    for (const state of Object.keys(RIVALRIES)) {
      const ids = new Map<string, string[]>();
      for (const s of schoolListOf(state)) ids.set(s.name, [...(ids.get(s.name) ?? []), s.id]);
      for (const [name, same] of ids) {
        if (same.length < 2 || !listed.has(`${state}|${name}`)) continue;
        shared.push(`${state}|${name}`);
        expect(same, `${state}: ${name}`).toContain(SHARED_NAMES[state]?.[name]);
      }
    }
    expect(shared.sort()).toEqual(Object.entries(SHARED_NAMES).flatMap(([state, names]) => Object.keys(names).map((n) => `${state}|${n}`)).sort());
  });

  it('only lists the national states (the rivalry sheet covers them)', () => {
    for (const state of Object.keys(RIVALRIES)) expect(NATIONAL_STATES, state).toContain(state);
  });
});

describe('Rivalry helpers', () => {
  const daphne = { name: 'Daphne', state: 'Alabama' };
  const fairhope = { name: 'Fairhope', state: 'Alabama' };

  it("finds a team's rival and the game's name", () => {
    expect(rivalOf(daphne)).toEqual({ school: 'Fairhope', state: 'Alabama', name: 'Jubilee Cup' });
    expect(rivalryName(daphne, fairhope)).toBe('Jubilee Cup');
    expect(rivalryName(fairhope, daphne)).toBe('Jubilee Cup');
    expect(isRivalryGame(fairhope, daphne)).toBe(true);
  });

  it('is not a rivalry game for other opponents, other states or schools without a rival', () => {
    expect(isRivalryGame(daphne, { name: 'Baker', state: 'Alabama' })).toBe(false);
    expect(rivalryName(daphne, { name: 'Fairhope', state: 'Georgia' })).toBeUndefined();
    expect(rivalOf({ name: 'Nowhere High', state: 'Alabama' })).toBeUndefined();
    expect(rivalOf({ name: 'Daphne', state: 'Wyoming' })).toBeUndefined();
  });

  it('counts a one-way rivalry for both sides, under the name of the school that lists it', () => {
    // Berkner lists Lake Highlands; Lake Highlands lists Pearce
    const berkner = { name: 'Richardson Berkner', state: 'Texas' };
    const lakeHighlands = { name: 'Richardson Lake Highlands', state: 'Texas' };
    expect(rivalOf(lakeHighlands)?.school).toBe('Richardson Pearce');
    expect(isRivalryGame(lakeHighlands, berkner)).toBe(true);
    expect(rivalryName(lakeHighlands, berkner)).toBe(RIVALRIES.Texas['Richardson Berkner'].name);
  });

  it("uses the first team's name when both schools list each other under different names", () => {
    const auburn = { name: 'Auburn High', state: 'Alabama' };
    const opelika = { name: 'Opelika', state: 'Alabama' };
    expect(rivalryName(auburn, opelika)).toBe('91-Year Rivalry');
    expect(rivalryName(opelika, auburn)).toBe('Lee County Rivalry');
  });

  it('gives a rivalry only to the right one of the schools that share a name', () => {
    const named = (state: string, name: string) => new Map(schoolListOf(state).filter((s) => s.name === name).map((s) => [s.city, { id: s.id, name, state }]));
    const springfields = named('Ohio', 'Springfield');
    const centerville = named('Ohio', 'Centerville').values().next().value!;
    expect([...springfields.keys()].sort()).toEqual(['Akron', 'Holland', 'New Middletown', 'Springfield']);
    for (const [city, school] of springfields) {
      const right = city === 'Springfield';
      expect(rivalOf(school)?.school, city).toBe(right ? 'Centerville' : undefined);
      expect(isRivalryGame(school, centerville), city).toBe(right);
    }
    // Lake Mary's rival is the Seminole in Sanford, from either side
    const seminoles = named('Florida', 'Seminole');
    const lakeMary = named('Florida', 'Lake Mary').values().next().value!;
    expect([...seminoles.keys()].sort()).toEqual(['Sanford', 'Seminole']);
    for (const [city, school] of seminoles) {
      const right = city === 'Sanford';
      expect(rivalOf(school)?.school, city).toBe(right ? 'Lake Mary' : undefined);
      expect(rivalryName(school, lakeMary), city).toBe(right ? 'Battle of Rinehart Road' : undefined);
      expect(rivalryName(lakeMary, school), city).toBe(right ? 'Battle of Rinehart Road' : undefined);
    }
  });

  it('treats a team without a state as Texas and matches rivals across a state line', () => {
    expect(rivalOf({ name: 'Southlake Carroll' })?.state).toBe('Texas');
    const easton = { name: 'Easton Area', state: 'Pennsylvania' };
    const phillipsburg = { name: 'Phillipsburg', state: 'New Jersey' };
    expect(rivalryName(easton, phillipsburg)).toBe('Thanksgiving Day Game');
    expect(isRivalryGame(easton, { name: 'Phillipsburg', state: 'Pennsylvania' })).toBe(false);
  });
});
