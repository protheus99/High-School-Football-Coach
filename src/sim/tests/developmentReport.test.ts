import { describe, expect, it } from 'vitest';
import type { Player } from '../../types/game';
import { useGameStore } from '../../store/gameStore';
import { buildDevelopmentReport, byGain, gainOf, growthOf, isBreakout, mostImproved } from '../developmentReport';

const player = (id: string, overallRating: number): Player => ({ id, firstName: 'A', lastName: id, position: 'WR', classYear: 'Junior', potential: 'B', overallRating }) as Player;

describe('development report', () => {
  const practice = { year: 2029, weeks: 10, points: 5, overall: 2, players: { up: { start: 68, points: 5, overall: 2 } } };
  // 'up' practiced from 68 to 70 and grew to 76; 'flat' stood still; 'new' arrived after the year
  const report = buildDevelopmentReport(new Map([['up', 70], ['flat', 60]]), [player('up', 76), player('flat', 60), player('new', 55)], practice, 2029);

  it('splits the gain into practice and new-year growth, returning players only', () => {
    expect(report.year).toBe(2030);
    expect(report.seen).toBe(false);
    expect(report.rows.map((r) => r.id)).toEqual(['up', 'flat']);
    const up = report.rows[0];
    expect([up.start, up.practice, growthOf(up), gainOf(up)]).toEqual([68, 2, 6, 8]);
    expect(isBreakout(up)).toBe(true);
  });

  it('ignores practice from another year', () => {
    const old = buildDevelopmentReport(new Map([['up', 70]]), [player('up', 76)], { ...practice, year: 2028 }, 2029);
    expect([old.rows[0].start, old.rows[0].practice]).toEqual([70, 0]);
  });

  it('names one most improved, and nobody when nobody gained', () => {
    expect([...report.rows].sort(byGain)[0].id).toBe('up');
    expect(mostImproved(report.rows)?.id).toBe('up');
    expect(mostImproved([report.rows[1]])).toBeUndefined();
  });

  it('is built when the year turns, and closed and reopened from the store', () => {
    const store = useGameStore;
    store.getState().newGame('EASY');
    const { leagueTeams, userTeamId, currentYear } = store.getState();
    const team = leagueTeams.find((t) => t.id === userTeamId)!;
    const returning = team.roster.filter((p) => p.classYear !== 'Senior').map((p) => p.id);
    store.getState().transitionToNextYear();
    const built = store.getState().developmentReport!;
    expect(built.year).toBe(currentYear + 1);
    expect(built.rows.map((r) => r.id).sort()).toEqual(returning.sort());
    store.getState().showDevelopmentReport(false);
    expect(store.getState().developmentReport?.seen).toBe(true);
    store.getState().showDevelopmentReport(true);
    expect(store.getState().developmentReport?.seen).toBe(false);
  });
});
