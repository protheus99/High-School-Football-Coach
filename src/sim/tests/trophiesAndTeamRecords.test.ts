import { describe, it, expect } from 'vitest';
import { emptyAlmanac, type SeasonEntry } from '../almanac';
import { trophiesFor } from '../trophies';
import { teamRecords } from '../teamRecords';

const season = (y: number, extra: Partial<SeasonEntry> = {}): SeasonEntry => ({
  y,
  school: 'Grayson',
  schoolId: 'g',
  cls: '7A',
  state: 'Georgia',
  w: 10,
  l: 1,
  pf: 400,
  pa: 100,
  po: { w: 0, l: 0, roundReached: '', champion: false },
  district: { finish: 1, w: 5, l: 0 },
  rank: {},
  results: [],
  champions: [],
  top25: [],
  awards: [],
  leaders: [],
  coach: { name: 'Coach' },
  ...extra
});

describe('trophies', () => {
  it('counts every title: a national year is also a state year', () => {
    const t = trophiesFor([
      season(2026, { po: { w: 4, l: 0, roundReached: 'STATE_FINAL', champion: true }, rank: { national: 1 } }),
      season(2027, { po: { w: 4, l: 0, roundReached: 'STATE_FINAL', champion: true }, rank: { national: 1 } }),
      season(2028, { po: { w: 4, l: 0, roundReached: 'STATE_FINAL', champion: true } }),
      season(2029)
    ]);
    expect(t.national).toEqual([2026, 2027]);
    expect(t.state).toHaveLength(1);
    expect(t.state[0].label).toBe('Georgia 7A State champion');
    expect(t.state[0].years).toEqual([2026, 2027, 2028]);
  });
  it('counts rivalry wins by rivalry', () => {
    const t = trophiesFor([], [
      { year: 2026, week: 16, school: 'Grayson', opponent: 'Brookwood', name: 'Gwinnett', won: true, score: '28-21' },
      { year: 2027, week: 16, school: 'Grayson', opponent: 'Brookwood', name: 'Gwinnett', won: true, score: '31-7' },
      { year: 2028, week: 16, school: 'Grayson', opponent: 'Brookwood', name: 'Gwinnett', won: false, score: '7-10' }
    ]);
    expect(t.rivalries).toEqual([{ name: 'Gwinnett', opponent: 'Brookwood', wins: 2 }]);
  });
});

describe('team records', () => {
  it('works out single-game and season records from the seasons the book keeps', () => {
    const a = emptyAlmanac(2026, 'g');
    a.seasons = [
      season(2026, { pf: 300, pa: 80, results: [[8, 'a', 'Archer', true, 63, 0, 'N'], [9, 'b', 'Brookwood', false, 14, 17, 'D']] }),
      season(2027, { pf: 280, pa: 120, results: [[8, 'a', 'Archer', true, 20, 10, 'N'], [9, 'b', 'Brookwood', true, 24, 0, 'D']] })
    ];
    const groups = teamRecords(a);
    const single = groups.find((g) => g.title === 'Single Game')!.rows;
    expect(single.find((r) => r.label === 'Most points')!.value).toBe('63');
    expect(single.find((r) => r.label === 'Biggest win')!.value).toBe('63-0');
    const season2 = groups.find((g) => g.title === 'Season Records')!.rows;
    expect(season2.find((r) => r.label === 'Most points')!.value).toBe('300');
    // the longest streak runs across seasons: 2027's two wins
    expect(season2.find((r) => r.label === 'Longest win streak')!.value).toBe('2');
  });
  it('has nothing to show before the first season', () => {
    expect(teamRecords(emptyAlmanac(2026, 'g'))).toEqual([]);
  });
});
