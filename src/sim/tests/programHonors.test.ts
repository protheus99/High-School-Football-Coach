import { describe, it, expect } from 'vitest';
import type { AwardEntry, SeasonEntry } from '../almanac';
import { caseCounts, playersAwards } from '../programHonors';

const award = (id: string, playerId: string, teamId = 'us', extra: Partial<AwardEntry> = {}): AwardEntry => ({
  award: id,
  playerId,
  name: playerId,
  pos: 'QB',
  teamId,
  teamName: teamId,
  ...extra
});
const season = (y: number, finish: number, awards: AwardEntry[]) =>
  ({ y, schoolId: 'us', district: { finish, w: 5, l: 1 }, awards }) as SeasonEntry;

const seasons = [
  season(2027, 1, [award('MVP', 'ann'), award('GUNSLINGER', 'ann'), award('D_HAMMER', 'bo'), award('SIDELINE', 'coach:us', 'us', { coach: true })]),
  season(2026, 3, [award('ALL_STATE_1', 'bo'), award('GUNSLINGER', 'rival', 'them')])
];

describe('players awards and trophy case counts', () => {
  it("groups the school's players by category and leaves out rivals and coaches", () => {
    const out = playersAwards(seasons);
    expect(out.map((c) => c.category)).toEqual(['Top', 'All-State', 'Quarterback', 'Defense']);
    expect(out.flatMap((c) => c.awards.map((a) => a.playerId))).toEqual(['ann', 'bo', 'ann', 'bo']);
  });

  it('counts district titles, coach awards and players with an award', () => {
    const c = caseCounts(seasons);
    expect(c.districtTitles).toEqual([2027]);
    expect(c.coachAwards.map((a) => [a.award, a.y])).toEqual([['SIDELINE', 2027]]);
    expect(c.playersCoached).toBe(2);
  });

  it('is empty before anything is won', () => {
    expect(playersAwards([])).toEqual([]);
    expect(caseCounts([])).toEqual({ districtTitles: [], coachAwards: [], playersCoached: 0 });
  });
});
