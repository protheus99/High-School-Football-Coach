import { beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('../../services/db', () => ({ persistSaveGame: vi.fn(async () => undefined) }));
import { useGameStore } from '../../store/gameStore';
import { almanacForLoad, emptyAlmanac, playersOfSchool, schoolKeyOf, type Almanac } from '../almanac';
import { repairAfterMove, switchSchool } from '../almanacSchools';
import { teamRecords } from '../teamRecords';

const store = useGameStore;

function toBanquet() {
  for (let g = 0; g < 80 && !store.getState().isBanquetActive; g++) {
    const s = store.getState();
    s.leagueTeams.find((t) => t.id === s.userTeamId)!.programMeters.schoolBoardTrust = 90;
    s.advanceWeek();
  }
}

const entry = (v: number, teamId: string, name = 'Player') => ({ v, pid: `p_${teamId}`, name, teamId, team: teamId, y: 2026 });
const book = (teamId: string) => ({ rushYards: { season: [entry(1500, teamId)] } });

describe('a coach who never changes schools', () => {
  it('sees the same almanac: no former book, same key, same players, same team records, repair and switch change nothing', () => {
    store.getState().newGame('MEDIUM', 'Georgia');
    toBanquet();
    const s = store.getState();
    const a = s.almanac;
    const key = schoolKeyOf(s.league?.state, s.userTeamId);
    expect(a.schoolKey).toBe(key);
    expect(a.former).toBeUndefined();
    expect(Object.keys(playersOfSchool(a, s.userTeamId))).toEqual(Object.keys(a.players));
    expect(teamRecords(a, s.userTeamId)).toEqual(teamRecords(a));
    expect(repairAfterMove(a, key)).toBe(a);
    expect(switchSchool(a, key)).toBe(a);
    expect(JSON.stringify(almanacForLoad(JSON.parse(JSON.stringify(a)), 2026, key))).toBe(JSON.stringify(a));
  }, 300_000);
});

describe('moving between schools (pure)', () => {
  const start: Almanac = { ...emptyAlmanac(2026, 'Georgia:team_a'), records: { school: book('team_a'), state: { rushYards: { season: [entry(2000, 'x')] } } }, retired: [{ num: 12 }] };

  it('freezes the school he leaves and gives the new one a fresh book, and restores it if he returns', () => {
    const atB = switchSchool(start, 'Georgia:team_b');
    expect(atB.schoolKey).toBe('Georgia:team_b');
    expect(atB.records.school).toBeUndefined();
    expect(atB.retired).toEqual([]);
    expect(atB.records.state).toEqual(start.records.state); // the state's book is the world's, not the school's
    expect(atB.former?.['Georgia:team_a']).toEqual({ records: book('team_a'), retired: [{ num: 12 }] });
    const backAtA = switchSchool({ ...atB, records: { ...atB.records, school: book('team_b') }, retired: [{ num: 7 }] }, 'Georgia:team_a');
    expect(backAtA.records.school).toEqual(book('team_a'));
    expect(backAtA.retired).toEqual([{ num: 12 }]);
    expect(backAtA.former?.['Georgia:team_a']).toBeUndefined();
    expect(backAtA.former?.['Georgia:team_b']).toEqual({ records: book('team_b'), retired: [{ num: 7 }] });
  });

  it('opens an old save (no former book, no extra fields) exactly as before', () => {
    const old = JSON.parse(JSON.stringify(start));
    const loaded = almanacForLoad(old, 2027, 'Georgia:team_a');
    expect(loaded.former).toBeUndefined();
    expect(repairAfterMove(loaded, 'Georgia:team_a')).toBe(loaded);
  });
});

describe('after a real job change', () => {
  let moved: Almanac;
  let oldId = '';
  let newId = '';
  let unsplit: Almanac;

  beforeAll(() => {
    store.getState().newScenarioGame('OPEN', 'Georgia', 'Buford', 'Coach Test', 5);
    oldId = store.getState().userTeamId;
    const first = store.getState().leagueTeams.find((t) => t.id === oldId)!;
    toBanquet();
    store.getState().finishBanquet();
    const other = store.getState().leagueTeams.find((t) => t.id !== oldId && t.classification === first.classification)!;
    newId = other.id;
    store.getState().acceptJob(newId, 5);
    toBanquet();
    moved = store.getState().almanac;
    // the same almanac as the game wrote it before books were split by school: one key, one mixed book
    const mixedSchool = { ...(moved.former?.[schoolKeyOf('Georgia', oldId)]?.records ?? {}) };
    Object.entries(moved.records.school ?? {}).forEach(([k, v]) => (mixedSchool[k] = { ...(mixedSchool[k] ?? {}), ...v }));
    unsplit = { ...moved, schoolKey: schoolKeyOf('Georgia', oldId), former: undefined, records: { ...moved.records, school: mixedSchool } };
  }, 600_000);

  it('switches the school key and keeps the former school\'s book under its own entry', () => {
    expect(moved.schoolKey).toBe(schoolKeyOf('Georgia', newId));
    const frozen = moved.former?.[schoolKeyOf('Georgia', oldId)];
    expect(frozen).toBeTruthy();
    const holders = Object.values(frozen!.records).flatMap((st) => Object.values(st).flatMap((list) => list ?? []));
    expect(holders.length).toBeGreaterThan(0);
    holders.forEach((e) => expect(e.teamId).toBe(oldId));
  });

  it('shows only the new school in its own records', () => {
    const mine = Object.values(moved.records.school ?? {}).flatMap((st) => Object.values(st).flatMap((list) => list ?? []));
    expect(mine.length).toBeGreaterThan(0);
    mine.forEach((e) => expect(e.teamId).toBe(newId));
    const seasons = moved.seasons.filter((s) => s.schoolId === newId);
    expect(seasons).toHaveLength(1);
    const rows = teamRecords(moved, newId).find((g) => g.title === 'Season Records')!.rows;
    expect(rows.find((r) => r.label === 'Most points')!.value).toBe(String(seasons[0].pf));
    // the old school's season is not in them
    expect(moved.seasons.some((s) => s.schoolId === oldId)).toBe(true);
    expect(Object.keys(playersOfSchool(moved, newId)).length).toBeLessThan(Object.keys(moved.players).length);
  });

  it('repairs a save that moved before the books were split, to the same split', () => {
    expect(unsplit.former).toBeUndefined();
    const fixed = repairAfterMove(unsplit, schoolKeyOf('Georgia', newId));
    expect(fixed.schoolKey).toBe(schoolKeyOf('Georgia', newId));
    const now = Object.values(fixed.records.school ?? {}).flatMap((st) => Object.values(st).flatMap((list) => list ?? []));
    expect(now.length).toBeGreaterThan(0);
    now.forEach((e) => expect(e.teamId).toBe(newId));
    const old = Object.values(fixed.former?.[schoolKeyOf('Georgia', oldId)]?.records ?? {}).flatMap((st) => Object.values(st).flatMap((list) => list ?? []));
    expect(old.length).toBeGreaterThan(0);
    old.forEach((e) => expect(e.teamId).toBe(oldId));
    expect(repairAfterMove(fixed, schoolKeyOf('Georgia', newId))).toBe(fixed);
  });
});
