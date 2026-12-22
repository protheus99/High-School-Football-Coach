import { describe, expect, it } from 'vitest';
import { allAmericanTeam } from '../awardsEngine';
import { fillExtraPositions, STATE_EXTRA_POSITIONS } from '../stateHonors';
import { allAmericanPool, buildNationalWorld } from '../nationalWorld';
import { topClassName } from '../../data/topClasses';
import { loadStateTeams } from '../../data/teamData';

describe('All-American team', () => {
  it('gives every light team of every state the extra positions, once', () => {
    const leagues = buildNationalWorld('Texas', 2026);
    fillExtraPositions(leagues);
    const teams = leagues.flatMap((l) => l.teams);
    for (const position of STATE_EXTRA_POSITIONS) expect(teams.every((t) => t.roster.filter((p) => p.position === position).length === 1)).toBe(true);
  });

  it('picks only from each state\'s top class', async () => {
    await loadStateTeams('Texas');
    const leagues = buildNationalWorld('Texas', 2026); // the coach is in the top class, so Texas's others are all lower
    const pool = allAmericanPool([], 'Texas', topClassName('Texas'), leagues);
    const lower = leagues.filter((l) => l.className && l.className !== topClassName(l.state)).flatMap((l) => l.teams);
    expect(lower.length).toBeGreaterThan(0);
    expect(lower.some((t) => pool.includes(t))).toBe(false);
    expect(allAmericanTeam(pool, []).team).toHaveLength(24);
  });

  it('fills the 24 spots from several states', () => {
    const teams = buildNationalWorld('Texas', 2026).flatMap((l) => l.teams);
    const { team, top } = allAmericanTeam(teams, []);
    expect(team).toHaveLength(24);
    expect(new Set(team.map((w) => w.player.id)).size).toBe(24);
    expect(new Set(team.map((w) => teams.find((t) => t.id === w.teamId)!.state)).size).toBeGreaterThan(1);
    expect(top.QB).toHaveLength(5);
  });
});
