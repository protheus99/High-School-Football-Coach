import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import type { GameSaveRecord } from '../../services/db';

vi.mock('../../services/db', () => ({ persistSaveGame: vi.fn(async (_record: GameSaveRecord) => undefined) }));
import { useGameStore } from '../../store/gameStore';
import { cachedStateTeams, loadStateTeams, TEAM_STATES } from '../../data/teamData';
import { TEAM_MANIFEST } from '../../data/teamManifest';
import { NATIONAL_STATES, topClassName } from '../../data/topClasses';
import { buildClassWorld, buildTopClassWorld, classPlayoffs, classSchedule, classSchools } from '../classLeague';
import { buildNationalWorld, simulateLightWeek } from '../nationalWorld';

import { STATE_FINAL_WEEK } from '../scheduleEngine';
import { shortName } from '../../utils/shortName';

// The team data built by scripts/build-all-teams.mjs and the classes played from it.

describe('Team data', () => {
  it('every state loads lazily, with stable globally unique ids and no invented facts', async () => {
    const ids = new Set<string>();
    let schools = 0;
    for (const state of TEAM_STATES) {
      const data = (await loadStateTeams(state))!;
      expect(data.state).toBe(state);
      expect(data.classes.map((c) => c.className)).toEqual(TEAM_MANIFEST.find((m) => m.state === state)!.classes.map((c) => c.className));
      for (const cls of data.classes)
        for (const d of cls.districts)
          for (const s of d.schools) {
            schools++;
            expect(ids.has(s.id), s.id).toBe(false);
            ids.add(s.id);
            expect(s.id.startsWith('team_')).toBe(true);
            expect(s.shortName === undefined || s.shortName.length <= 12).toBe(true);
            expect(s.mascot === undefined || s.mascot.length > 0).toBe(true); // a missing mascot is absent, never made up
            if (s.colorsConfirmed === false) {
              expect([s.primaryColor, s.secondaryColor]).toEqual(['#475569', '#FFFFFF']); // the one neutral pair
            } else {
              expect(s.colorsConfirmed).toBeUndefined();
            }
            expect(s.prestige).toBeGreaterThanOrEqual(40);
            expect(s.prestige).toBeLessThanOrEqual(99);
          }
    }
    expect(schools).toBe(TEAM_MANIFEST.reduce((n, m) => n + m.schools, 0));
    expect(ids.size).toBe(schools);
  }, 60_000); // loads all 51 state files: slow when the whole suite runs at once

  it('prestige follows a bell curve in every state: the top stays rare, real rebuild jobs exist', async () => {
    const all: number[] = [];
    for (const state of TEAM_STATES) {
      const data = (await loadStateTeams(state))!;
      const p = data.classes.flatMap((c) => c.districts.flatMap((d) => d.schools.map((s) => s.prestige)));
      // Each state's best program is 99; the national states' hand-tuned top classes rate their own (a few 99s, or none)
      if (NATIONAL_STATES.includes(state)) expect(p.filter((x) => x === 99).length, state).toBeLessThanOrEqual(3);
      else expect(p.filter((x) => x === 99), state).toHaveLength(1);
      all.push(...p);
    }
    const share = (test: (x: number) => boolean) => all.filter(test).length / all.length;
    expect(share((x) => x >= 96)).toBeLessThan(0.02); // 96-99: about 1 school in 70
    expect(share((x) => x >= 90)).toBeLessThan(0.13);
    expect(share((x) => x < 70)).toBeGreaterThan(0.25); // rebuild jobs
    const sorted = [...all].sort((a, b) => a - b);
    expect(sorted[Math.floor(sorted.length / 2)]).toBeGreaterThanOrEqual(73);
    expect(sorted[Math.floor(sorted.length / 2)]).toBeLessThanOrEqual(77);
  }, 60_000);

  it('school ids are permanent: from the id file, never the class, and unique in the country', async () => {
    const lock: Record<string, string> = JSON.parse(readFileSync(resolve(__dirname, '../../../scripts/data/school-ids.json'), 'utf8'));
    const tuned: Record<string, unknown> = JSON.parse(readFileSync(resolve(__dirname, '../../../scripts/data/hand-tuned.json'), 'utf8'));
    const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    const keyOf = new Map(Object.entries(lock).map(([k, id]) => [id, k]));
    const seen = new Set<string>();
    for (const state of TEAM_STATES) {
      const data = (await loadStateTeams(state))!;
      for (const cls of data.classes)
        for (const d of cls.districts)
          for (const s of d.schools) {
            // The build gives each school the id the file holds for it, so a class change (or a name the game
            // spells its own way) keeps the id
            expect(keyOf.get(s.id)?.startsWith(`${state}|`), `${state} ${s.name}`).toBe(true);
            // team_<state>_<name>, or the id the first top-class schools always had (team_<name>)
            expect(s.id.startsWith(`team_${slug(state)}_`) || s.id in tuned, s.id).toBe(true);
            expect(seen.has(s.id), s.id).toBe(false);
            seen.add(s.id);
          }
    }
    expect(new Set(Object.values(lock)).size).toBe(Object.keys(lock).length); // no id handed out twice, ever
  }, 60_000);

  it('the first top-class schools keep their ids, names and hand-tuned ratings', () => {
    const texas = buildTopClassWorld('Texas', 'Austin Westlake');
    expect(texas.userTeamId).toBe('team_austin_westlake');
    expect(texas.league.className).toBe('6A');
    // Scenario programs the association places in a smaller class play up top (Alcoa: 4A; Archbishop Hoban: D2)
    expect(buildTopClassWorld('Tennessee', undefined, { light: true }).teams.some((t) => t.name === 'Alcoa')).toBe(true);
    expect(buildTopClassWorld('Ohio', undefined, { light: true }).teams.some((t) => t.name === 'Archbishop Hoban')).toBe(true);
    // ...under the names the game has always used (Pennsylvania's data says "Berwick Area High School")
    expect(buildTopClassWorld('Pennsylvania', undefined, { light: true }).teams.some((t) => t.name === 'Berwick')).toBe(true);
  });

  it('a class with no districts is grouped; facts the data lacks stay blank, with neutral colors', async () => {
    const data = (await loadStateTeams('Colorado'))!;
    const world = buildClassWorld(data, '5A', undefined, { light: true });
    expect(world.league.className).toBe('5A');
    expect(world.teams.length).toBe(42);
    world.teams.forEach((t) => expect(t.className).toBe('5A'));
    // No district data: the game groups the class, and marks the groups as placeholders
    expect(world.league.regions[0].districts.every((d) => d.synthetic)).toBe(true);
    expect(shortName(world.teams[0])).toBe(world.teams[0].shortName ?? world.teams[0].name);
    // North Dakota's data still lacks many mascots and colors: they stay blank / neutral, never invented
    const nd = (await loadStateTeams('North Dakota'))!;
    const schools = nd.classes.flatMap((c) => c.districts.flatMap((d) => d.schools));
    expect(schools.filter((s) => !s.mascot).length).toBeGreaterThan(0);
    const unconfirmed = schools.filter((s) => s.colorsConfirmed === false);
    expect(unconfirmed.length).toBeGreaterThan(0);
    unconfirmed.forEach((s) => expect([s.primaryColor, s.secondaryColor]).toEqual(['#475569', '#FFFFFF']));
  });

  it('a class league plays a season and a bracket to a champion', async () => {
    const data = (await loadStateTeams('Ohio'))!;
    const world = buildClassWorld(data, 'D3', undefined, { light: true });
    const schedule = classSchedule(world.league, world.teams, 2026, [8]);
    expect(schedule.length).toBeGreaterThan(world.teams.length * 3);
    const light = { state: 'Ohio', className: 'D3', league: world.league, teams: world.teams, schedule, bracket: null };
    for (let week = 1; week <= STATE_FINAL_WEEK; week++) simulateLightWeek(light as never, week);
    const bracket = light.bracket as never as ReturnType<typeof classPlayoffs>;
    expect(bracket.isPlayoffsActive).toBe(false);
    expect(bracket.divisions.every((d) => d.championTeamId)).toBe(true);
  });
});

describe('A coach in another class', () => {
  it("plays a whole season in the class engine while the state's other classes finish in the background", async () => {
    const data = (await loadStateTeams('Kansas'))!;
    const target = data.classes.find((c) => c.className === '4A')!.districts[0].schools[0];
    const store = useGameStore;
    store.getState().newScenarioGame('OPEN', 'Kansas', target.name, 'Coach Test', 3, { className: '4A', schoolId: target.id });
    let s = store.getState();
    expect(s.league?.className).toBe('4A');
    expect(s.leagueTeams.find((t) => t.id === s.userTeamId)?.name).toBe(target.name);
    expect(s.career?.className).toBe('4A');
    // Every other Kansas class plays in the background, beside the national states' top classes
    const classes = s.nationalLeagues.filter((l) => l.state === 'Kansas').map((l) => l.className).sort();
    expect(classes).toEqual(['1A', '2A', '3A', '5A', '6A']);
    expect(s.nationalLeagues.filter((l) => l.state !== 'Kansas').map((l) => l.state).sort()).toEqual([...NATIONAL_STATES].sort());

    let guard = 0;
    while (!store.getState().isBanquetActive && guard++ < 40) store.getState().advanceWeek();
    s = store.getState();
    expect(s.isBanquetActive).toBe(true);
    expect(s.playoffBracket?.isPlayoffsActive).toBe(false);
    expect(s.playoffBracket?.divisions.every((d) => d.championTeamId)).toBe(true);
    s.nationalLeagues.forEach((l) => {
      expect(l.bracket?.isPlayoffsActive, `${l.state} ${l.className ?? 'top'}`).toBe(false);
      expect(l.bracket?.divisions.every((d) => d.championTeamId)).toBe(true);
    });
    expect(cachedStateTeams('Kansas')).toBeDefined();
  }, 120_000);

  it('a coach in a top class: every school of the state plays once in the world', async () => {
    for (const state of ['Texas', 'Florida', 'California']) {
      const data = (await loadStateTeams(state))!;
      const world = buildTopClassWorld(state, undefined, { light: true });
      const leagues = buildNationalWorld({ state, className: topClassName(state) }, 2026, [], world.teams.map((t) => t.id));
      const ids = [...world.teams, ...leagues.filter((l) => l.state === state).flatMap((l) => l.teams)].map((t) => t.id);
      expect(ids.length - new Set(ids).size, state).toBe(0);
      const inData = data.classes.filter((c) => c.districts.length).reduce((n, c) => n + c.districts.reduce((m, d) => m + d.schools.length, 0), 0);
      expect(new Set(ids).size, state).toBe(inData);
    }
  });

  it("a coach in a lower class of a national state: Florida's national powers play only up top", async () => {
    // Florida's 6A holds national powers the FHSAA puts in smaller classes (Miami Central: 3A)
    const data = (await loadStateTeams('Florida'))!;
    expect(classSchools(data, '6A').some((s) => s.name === 'Miami Central')).toBe(true);
    expect(classSchools(data, '3A').some((s) => s.name === 'Miami Central')).toBe(false);
    const school = classSchools(data, '3A')[0];
    const store = useGameStore;
    store.getState().newScenarioGame('OPEN', 'Florida', school.name, 'Coach Test', 3, { className: '3A', schoolId: school.id! });
    const s = store.getState();
    const florida = [...s.leagueTeams, ...s.nationalLeagues.filter((l) => l.state === 'Florida').flatMap((l) => l.teams)].map((t) => t.id);
    expect(florida.length - new Set(florida).size).toBe(0);
  }, 120_000);

  it("the national world of a coach in a national state's top class also plays that state's other classes", async () => {
    await loadStateTeams('Ohio');
    const leagues = buildNationalWorld({ state: 'Ohio', className: 'D1' }, 2026);
    expect(leagues.filter((l) => l.state === 'Ohio').map((l) => l.className).sort()).toEqual(['D2', 'D3', 'D4', 'D5', 'D6', 'D7']);
    expect(leagues.filter((l) => l.state !== 'Ohio').map((l) => l.state).sort()).toEqual(NATIONAL_STATES.filter((st) => st !== 'Ohio').sort());
  });
});
