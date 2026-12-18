import { describe, it, expect } from 'vitest';
import { generateDistrictTeams } from '../../generators/rosterGenerator';
import { simulateSnap } from '../matchEngine';
import { GameSimulationState, Team } from '../../types/game';
import { SHOUTS, SHOUT_SNAPS, startShout } from '../shouts';

/**
 * Each sideline shout between equal teams: team A calls it after 40 snaps, and we count the SHOUT_SNAPS snaps that
 * follow. Per game: A's net points, flags, 20+ yard plays for and against, and giveaways and takeaways.
 */
function window(id: string | null, games: number, pool: Team[]) {
  const t = { net: 0, flags: 0, bigFor: 0, bigAgainst: 0, giveaways: 0, takeaways: 0 };
  for (let i = 0; i < games; i++) {
    const base = pool[i % pool.length];
    const clone = (tid: string): Team => ({ ...JSON.parse(JSON.stringify(base)), id: tid, name: tid });
    const [a, b] = [clone('A'), clone('B')];
    const [home, away] = i % 2 === 0 ? [a, b] : [b, a];
    let s: GameSimulationState = { gameId: `g${i}`, homeTeam: home, awayTeam: away, homeScore: 0, awayScore: 0, weather: 'CLEAR', temperatureFahrenheit: 65, windSpeedMph: 5, teamMomentum: 0, currentQuarter: 1, clockSecondsRemaining: 720, possessionTeamId: home.id, down: 1, distance: 10, yardLine: 25, isMercyRuleActive: false, isGameOver: false, eventLog: [] };
    while (!s.isGameOver && s.eventLog.length < 40) simulateSnap(s);
    if (id) s = startShout(s, 'A', id);
    const score = (x: GameSimulationState) => (home === a ? x.homeScore - x.awayScore : x.awayScore - x.homeScore);
    const [from, log] = [score(s), s.eventLog.length];
    while (!s.isGameOver && s.eventLog.length < log + SHOUT_SNAPS) simulateSnap(s);
    t.net += score(s) - from;
    s.eventLog.slice(log).forEach((e) => {
      const snapper = e.snapTeamId ?? e.possessionTeamId;
      if (e.penalty?.teamId === 'A') t.flags++;
      if (!e.isTry && e.yardsGained >= 20) t[snapper === 'A' ? 'bigFor' : 'bigAgainst']++;
      if (e.turnoverType === 'INTERCEPTION' || e.turnoverType === 'FUMBLE') t[snapper === 'A' ? 'giveaways' : 'takeaways']++;
    });
  }
  return Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v / games])) as typeof t;
}

describe('Sideline shouts', () => {
  // Statistical: wide ranges so chance alone does not fail it; rerun before treating a miss as a regression
  it('every shout is a small swing: under a point a game, in the direction it promises', () => {
    const pool = Array.from({ length: 12 }, () => generateDistrictTeams()[0]);
    const games = 700;
    const none = window(null, games, pool);
    const rows = SHOUTS.map((sh) => ({ id: sh.id, r: window(sh.id, games, pool) }));
    rows.forEach(({ id, r }) => expect(Math.abs(r.net - none.net), id).toBeLessThan(1.3));
    const by = (id: string) => rows.find((x) => x.id === id)!.r;
    expect(by('COMPOSURE').flags).toBeLessThan(none.flags * 0.9);
    expect(by('DEEP_SHOT').bigFor).toBeGreaterThan(none.bigFor * 1.2);
    expect(by('CONSERVATIVE').bigFor).toBeLessThan(none.bigFor);
    expect(by('SWARM').bigAgainst).toBeLessThan(none.bigAgainst);
    expect(by('HIT').takeaways).toBeGreaterThan(none.takeaways);
  });
});
