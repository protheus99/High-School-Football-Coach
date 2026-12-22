import { describe, it, expect, vi } from 'vitest';

vi.mock('../../services/db', () => ({ persistSaveGame: vi.fn(async () => undefined) }));
import { useGameStore as store } from '../../store/gameStore';
import { computeRaces, raceInputOf } from '../races';
import { starGroups } from '../weekly';

const toWeek = (week: number) => {
  for (let i = 0; i < 40 && store.getState().currentWeek < week; i++) store.getState().advanceWeek();
};
const groups = () => {
  const s = store.getState();
  return starGroups(s.league!, s.leagueTeams, s.userTeamId, s.league!.state ?? 'Texas');
};

describe('the week that ended', () => {
  it('names three Players of the Week in the district, the next grouping and the state, and records game marks', () => {
    store.getState().newGame('MEDIUM', 'Georgia');
    toWeek(12);
    const s = store.getState();
    expect(s.weekStars?.week).toBe(11);
    expect(s.weekStars?.groups.map((g) => [g.id, g.rows.length])).toEqual([['district', 3], ['middle', 3], ['state', 3]]);
    expect(s.weekStars?.groups[0].title.startsWith('Region ')).toBe(true);
    expect(s.weekStars?.groups[2].title).toBe('Georgia');
    expect(Object.values(s.almanac.records.national ?? {}).some((stat) => stat.game?.length)).toBe(true);
    expect(Object.keys(s.raceBoard?.prev ?? {}).length).toBeGreaterThan(0);

    const races = computeRaces(raceInputOf(s));
    expect(races.filter((r) => r.level === 'national').map((r) => r.award)).toEqual(['NATIONAL_POY']);
    expect(races.filter((r) => r.level === 'state').map((r) => r.award)).toEqual(['MR_FOOTBALL']);
    expect(races.filter((r) => r.level === 'class').length).toBeGreaterThan(15);
    expect(races.every((r) => r.rows.length >= 1 && r.rows.length <= 5)).toBe(true);
  }, 120000);

  it('takes the middle grouping from the classification', () => {
    const titles = (state: string) => {
      store.getState().newGame('MEDIUM', state);
      return groups().map((g) => g.title);
    };
    expect(titles('Georgia')[1]).toMatch(/^Class /);
    expect(titles('Texas')[1]).toMatch(/^Region \d · /);
    expect(titles('Ohio')).toEqual([expect.stringMatching(/^Region \d+/), 'Division 1']);
    expect(titles('Alabama')[1]).toMatch(/^(North|South|Class)/);
  }, 120000);
});
