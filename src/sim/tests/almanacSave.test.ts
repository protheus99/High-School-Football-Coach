import { describe, it, expect, vi } from 'vitest';
import type { GameSaveRecord } from '../../services/db';
import type { Player, Team } from '../../types/game';
import { compressText, decompressText } from '../../services/saveCodec';

const saved: GameSaveRecord[] = [];
vi.mock('../../services/db', () => ({ persistSaveGame: vi.fn(async (record: GameSaveRecord) => void saved.push(record)) }));
import { useGameStore } from '../../store/gameStore';
import { ALMANAC_VERSION, SAVE_SCHEMA_V, almanacForLoad, emptyAlmanac, isNewerSave, retiredNumbers, schoolKeyOf } from '../almanac';
import { CLOUD_SAVE_LIMIT_BYTES } from '../../services/account';
import { playerBio } from '../playerBio';

const store = useGameStore;
const userTeam = (): Team => store.getState().leagueTeams.find((t) => t.id === store.getState().userTeamId)!;
const numbers = (roster: Player[]) => roster.map((p) => p.num);

/** What an older build saved: no almanac, no schema number, no jersey numbers, heights or weights. */
function asBeforeTheAlmanac(record: GameSaveRecord): GameSaveRecord {
  const old = JSON.parse(JSON.stringify(record)) as GameSaveRecord;
  delete old.almanac;
  delete old.schemaV;
  old.leagueTeams!.forEach((t) => t.roster.forEach((p) => (delete p.num, delete p.heightIn, delete p.weightLb)));
  return old;
}

describe('the almanac structure', () => {
  it('starts empty in the season it was made and keeps the school it belongs to', () => {
    const a = emptyAlmanac(2027, schoolKeyOf('Georgia', 'team_x'));
    expect(a).toEqual({ v: ALMANAC_VERSION, since: 2027, schoolKey: 'Georgia:team_x', players: {}, seasons: [], games: [], records: {}, retired: [] });
    expect(almanacForLoad(undefined, 2031, 'Texas:team_y')).toEqual(emptyAlmanac(2031, 'Texas:team_y'));
    const real = { ...emptyAlmanac(2027, 'k'), retired: [{ num: 7 }] };
    expect(almanacForLoad(real, 2035, 'other')).toEqual(real);
    expect(retiredNumbers(real)).toEqual(new Set([7]));
    expect(retiredNumbers(undefined).size).toBe(0);
  });

  it('knows a save from a newer build', () => {
    expect(isNewerSave(undefined)).toBe(false);
    expect(isNewerSave(SAVE_SCHEMA_V)).toBe(false);
    expect(isNewerSave(SAVE_SCHEMA_V + 1)).toBe(true);
  });

  it('stops uploading a save a little under the server cap', () => {
    expect(CLOUD_SAVE_LIMIT_BYTES).toBeLessThan(8 * 1024 * 1024);
    expect(CLOUD_SAVE_LIMIT_BYTES).toBeGreaterThan(7 * 1024 * 1024);
  });
});

describe('numbers, heights and weights in the game and its saves', () => {
  it('a new game gives every league player a number, height and weight, and the almanac starts empty', () => {
    store.getState().newGame('MEDIUM', 'Georgia');
    const s = store.getState();
    expect(s.almanac.since).toBe(s.currentYear);
    expect(s.almanac.schoolKey).toBe(schoolKeyOf(s.league?.state, s.userTeamId));
    expect(s.almanac.seasons).toEqual([]);
    s.leagueTeams.forEach((t) => {
      expect(t.roster.every((p) => p.num !== undefined && p.heightIn !== undefined && p.weightLb !== undefined), t.name).toBe(true);
      expect(new Set(numbers(t.roster)).size, t.name).toBe(t.roster.length);
    });
    // the other states' light players store nothing (the few out-of-state opponents with full rosters are league players)
    const light = s.nationalLeagues.flatMap((l) => l.teams.filter((t) => t.roster.length < 20).flatMap((t) => t.roster));
    expect(light.length).toBeGreaterThan(0);
    expect(light.every((p) => p.num === undefined && p.heightIn === undefined && p.weightLb === undefined)).toBe(true);
    // ...and still have a number, height and weight to show
    light.slice(0, 50).forEach((p) => expect(playerBio(p).num).toBeGreaterThan(0));
  });

  it('a save carries the almanac and the schema, and comes back through gzip with every number the same', async () => {
    store.getState().newGame('MEDIUM', 'Georgia');
    store.getState().advanceWeek();
    const id = await store.getState().saveGame('Round trip');
    const record = saved.find((r) => r.id === id)!;
    expect(record.schemaV).toBe(SAVE_SCHEMA_V);
    expect(record.almanac).toEqual(store.getState().almanac);

    const bytes = await compressText(JSON.stringify(record));
    const back = JSON.parse(await decompressText(bytes)) as GameSaveRecord;
    const expected = store.getState().leagueTeams.map((t) => [t.id, t.roster.map((p) => [p.id, p.num, p.heightIn, p.weightLb])]);

    store.getState().newGame('EASY', 'Texas');
    store.getState().loadGame(back);
    const s = store.getState();
    expect(s.almanac).toEqual(record.almanac);
    expect(s.leagueTeams.map((t) => [t.id, t.roster.map((p) => [p.id, p.num, p.heightIn, p.weightLb])])).toEqual(expected);
  }, 120_000);

  it('a save from before the almanac opens unchanged: history starts this year, and every player is given the same bio on every load', async () => {
    store.getState().newGame('MEDIUM', 'Georgia');
    store.getState().advanceWeek();
    const id = await store.getState().saveGame('Before');
    const record = saved.find((r) => r.id === id)!;
    const old = asBeforeTheAlmanac(record);
    const week = store.getState().currentWeek;
    const year = store.getState().currentYear;
    const userId = store.getState().userTeamId;
    const winsBefore = userTeam().record.wins;

    const loadOld = () => {
      store.getState().newGame('EASY', 'Texas');
      store.getState().loadGame(JSON.parse(JSON.stringify(old)) as GameSaveRecord);
      return store.getState();
    };
    const first = loadOld();
    expect(first.userTeamId).toBe(userId);
    expect(first.currentWeek).toBe(week);
    expect(first.currentYear).toBe(year);
    expect(userTeam().record.wins).toBe(winsBefore);
    expect(first.almanac.since).toBe(year);
    expect(first.almanac.seasons).toEqual([]);
    expect(first.alumni).toEqual([]); // no back-fill: graduates were not kept
    first.leagueTeams.forEach((t) => {
      expect(t.roster.every((p) => p.num !== undefined && p.heightIn !== undefined && p.weightLb !== undefined), t.name).toBe(true);
      expect(new Set(numbers(t.roster)).size, t.name).toBe(t.roster.length);
    });
    const bios = (s: ReturnType<typeof store.getState>) => s.leagueTeams.flatMap((t) => t.roster.map((p) => [p.id, p.num, p.heightIn, p.weightLb]));
    const firstBios = bios(first);
    expect(bios(loadOld())).toEqual(firstBios);
    // it saves with the new fields and plays on
    store.getState().advanceWeek();
    expect(store.getState().currentWeek).toBe(week + 1);
  }, 120_000);

  it('through a whole season and the off-season: numbers stay unique and his own, newcomers get free ones, retired ones stay free', () => {
    store.getState().newGame('MEDIUM', 'Georgia');
    const before = new Map(userTeam().roster.map((p) => [p.id, p.num]));
    const seniors = userTeam().roster.filter((p) => p.classYear === 'Senior');
    const retired = seniors.map((p) => p.num!);
    store.setState({ almanac: { ...store.getState().almanac, retired: retired.map((num) => ({ num })) } });
    const heights = new Map(userTeam().roster.map((p) => [p.id, p.heightIn!]));

    let guard = 0;
    while (store.getState().currentYear === 2026 && guard++ < 120) {
      if (store.getState().isBanquetActive) store.getState().finishBanquet();
      else store.getState().advanceWeek();
    }
    expect(store.getState().currentYear).toBe(2027);
    // newcomers join at feeder signing day
    guard = 0;
    while (userTeam().roster.every((p) => before.has(p.id)) && guard++ < 6) store.getState().advanceWeek();
    const roster = userTeam().roster;
    expect(roster.some((p) => !before.has(p.id))).toBe(true);
    expect(roster.every((p) => p.num !== undefined)).toBe(true);
    expect(new Set(numbers(roster)).size).toBe(roster.length);
    roster.filter((p) => before.has(p.id)).forEach((p) => {
      expect(p.num).toBe(before.get(p.id));
      expect(p.heightIn!).toBeGreaterThanOrEqual(heights.get(p.id)!);
    });
    expect(roster.some((p) => retired.includes(p.num!))).toBe(false);
  }, 300_000);
});
