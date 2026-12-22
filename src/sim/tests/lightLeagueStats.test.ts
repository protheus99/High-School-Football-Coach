import { describe, it, expect, vi } from 'vitest';

vi.mock('../../services/db', () => ({ persistSaveGame: vi.fn(async () => undefined) }));
import { useGameStore } from '../../store/gameStore';
import { simulateMacroMatch, teamStarterRating } from '../macroSim';
import { getPositionGroup } from '../matchEngine';
import type { Team } from '../../types/game';

const clone = (t: Team): Team => JSON.parse(JSON.stringify(t)) as Team;

/** The same school as a light team: only its best player at each position, and its game-day rating fixed. */
function asLight(t: Team): Team {
  const light = clone(t);
  light.lightRating = teamStarterRating(t);
  const keep = new Set((['QB', 'RB', 'WR', 'TE', 'LB', 'DE'] as const).flatMap((pos) => getPositionGroup(light, pos).slice(0, pos === 'WR' ? 2 : 1).map((p) => p.id)));
  light.roster = light.roster.filter((p) => keep.has(p.id));
  return light;
}

describe('light-league stat scaling', () => {
  it('a light team\'s stat leaders get the shares they would have on a full team, not the shares of the missing players', () => {
    useGameStore.getState().newGame('MEDIUM', 'Texas');
    const teams = useGameStore.getState().leagueTeams;
    const [a, b] = teams;
    const runs = 400;
    const season = (team: Team) => {
      const home = clone(team);
      for (let i = 0; i < runs; i++) simulateMacroMatch(`g${i}`, 3, home, clone(b));
      const rb = getPositionGroup(home, 'RB')[0];
      const qb = getPositionGroup(home, 'QB')[0];
      const lb = getPositionGroup(home, 'LB')[0];
      return { rb: rb.stats.rushYards, qb: qb.stats.passYards, lb: lb.stats.tackles };
    };
    const full = season(a);
    const light = season(asLight(a));
    // The light team has no second back, so its first back's share stays 65% (it was about 87%)
    expect(light.rb / full.rb).toBeGreaterThan(0.85);
    expect(light.rb / full.rb).toBeLessThan(1.15);
    expect(light.qb / full.qb).toBeGreaterThan(0.85);
    expect(light.qb / full.qb).toBeLessThan(1.15);
    expect(light.lb / full.lb).toBeLessThan(1.2);
  }, 60_000);
});
