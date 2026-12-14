import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { loadStateTeams, TEAM_STATES } from '../../data/teamData';
import { schoolAddress, schoolPagePath, stateAddress } from '../schoolAddress';
import { ADDRESS_PATTERN, assignSchoolSlugs, idTail } from '../../../scripts/lib/schoolSlugs.mjs';

// Every school's address on the site (docs/DYNAMIC-SCHOOL-PAGES-PLAN.md §1.2), frozen in scripts/data/school-slugs.json.

type Lock = Record<string, Record<string, string>>;
const readLock = (): Lock => JSON.parse(readFileSync(resolve(__dirname, '../../../scripts/data/school-slugs.json'), 'utf8'));

async function allStates() {
  const out: { state: string; schools: { id: string; name: string; city?: string }[] }[] = [];
  for (const state of TEAM_STATES) {
    const data = (await loadStateTeams(state))!;
    out.push({ state, schools: data.classes.flatMap((c) => c.districts.flatMap((d) => d.schools)) });
  }
  return out;
}

describe('School addresses', () => {
  it('every school has one frozen address, unique in its state, in lowercase letters, digits and hyphens', async () => {
    const lock = readLock();
    for (const { state, schools } of await allStates()) {
      expect(ADDRESS_PATTERN.test(stateAddress(state)), state).toBe(true);
      const seen = new Map<string, string>();
      for (const s of schools) {
        const address = schoolAddress(state, s.id, s.name);
        expect(address, `${state} ${s.name}`).toBe(lock[state][s.id]);
        expect(ADDRESS_PATTERN.test(address), `${state} ${s.name}: ${address}`).toBe(true);
        expect(seen.get(address), `${state}: ${s.name} and ${seen.get(address)} share ${address}`).toBeUndefined();
        seen.set(address, s.name);
      }
      // Schools that left the data keep their addresses reserved: no address is used twice in the lock either
      expect(new Set(Object.values(lock[state])).size).toBe(Object.keys(lock[state]).length);
    }
  });

  it('a clashing name takes the city; a school whose id has no city keeps the plain name', () => {
    expect(schoolAddress('Texas', 'team_cypress_lakes', 'Cypress Lakes')).toBe('cypress-lakes');
    expect(schoolPagePath('North Carolina', 'team_x', "St. Peter's Prep")).toBe('/team_page/?state=north-carolina&school=st-peter-s-prep');
    // Florida's two Seminoles: neither id has the city, so both take it
    expect(schoolAddress('Florida', 'team_seminole', 'Seminole')).toBe('seminole-sanford');
    expect(schoolAddress('Florida', 'team_florida_seminole', 'Seminole')).toBe('seminole-seminole');
    // Iowa's Washingtons: the 3A one has no city in its id and keeps the plain name
    expect(schoolAddress('Iowa', 'team_iowa_washington', 'Washington')).toBe('washington');
    expect(schoolAddress('Iowa', 'team_iowa_washington_cedar_rapids', 'Washington')).toBe('washington-cedar-rapids');
    expect(idTail('Ohio', 'team_ohio_springfield_holland')).toBe('springfield-holland');
    expect(idTail('Texas', 'team_duncanville')).toBe('duncanville');
  });

  it('the build gives nothing new on a rerun, and a namesake added later never moves the school that was there first', async () => {
    const states = await allStates();
    const lock = readLock();
    expect(assignSchoolSlugs(states, lock).added).toBe(0);
    const texas = states.find((s) => s.state === 'Texas')!;
    const withNew = [{ state: 'Texas', schools: [...texas.schools, { id: 'team_texas_cypress_lakes_katy', name: 'Cypress Lakes', city: 'Katy' }] }];
    expect(assignSchoolSlugs(withNew, lock).added).toBe(1);
    expect(lock.Texas.team_cypress_lakes).toBe('cypress-lakes');
    expect(lock.Texas.team_texas_cypress_lakes_katy).toBe('cypress-lakes-katy');
  });

  it('a first assignment follows the plan: plain name for the one id without a city, the city for the rest', () => {
    const lock: Lock = {};
    const { exceptions } = assignSchoolSlugs(
      [
        { state: 'Ohio', schools: [{ id: 'team_ohio_north_akron', name: 'North', city: 'Akron' }, { id: 'team_ohio_north_eastlake', name: 'North', city: 'Eastlake' }] },
        { state: 'Iowa', schools: [{ id: 'team_iowa_washington', name: 'Washington' }, { id: 'team_iowa_washington_cedar_rapids', name: 'Washington', city: 'Cedar Rapids' }] }
      ],
      lock
    );
    expect(lock.Ohio).toEqual({ team_ohio_north_akron: 'north-akron', team_ohio_north_eastlake: 'north-eastlake' });
    expect(lock.Iowa).toEqual({ team_iowa_washington: 'washington', team_iowa_washington_cedar_rapids: 'washington-cedar-rapids' });
    expect(Object.keys(exceptions.Ohio)).toHaveLength(2);
    expect(exceptions.Iowa).toEqual({ team_iowa_washington_cedar_rapids: 'washington-cedar-rapids' });
  });
});
