import { describe, expect, it } from 'vitest';
import { generateDistrictTeams } from '../../generators/rosterGenerator';
import { depthGroup } from '../depthChart';
import { pickedReturner } from '../returnMan';

describe('return man', () => {
  const [team] = generateDistrictTeams();
  const wr = depthGroup(team.roster, 'WR')[0];

  it('keeps the game’s own rule until the coach picks', () => {
    expect(pickedReturner(team)).toBeUndefined();
  });

  it('plays the pick while healthy and eligible, and not otherwise', () => {
    team.returnerId = wr.id;
    expect(pickedReturner(team)?.id).toBe(wr.id);
    wr.condition.injuryStatus = 'DINGED';
    expect(pickedReturner(team)).toBeUndefined();
    wr.condition.injuryStatus = 'HEALTHY';
    wr.academics.isEligible = false;
    expect(pickedReturner(team)).toBeUndefined();
    wr.academics.isEligible = true;
  });

  it('takes backs, receivers and tight ends only, and ignores a player who left', () => {
    team.returnerId = depthGroup(team.roster, 'QB')[0].id;
    expect(pickedReturner(team)).toBeUndefined();
    team.returnerId = 'gone';
    expect(pickedReturner(team)).toBeUndefined();
  });
});

describe('return man in the live engine', () => {
  it('returns the kickoffs the team receives, instead of the running back', async () => {
    const { simulateSnap } = await import('../matchEngine');
    const [a, b] = generateDistrictTeams();
    const rename = (t: typeof a, tag: string) => t.roster.forEach((p, i) => (p.lastName = `${tag}${i}`));
    rename(a, 'Aa');
    rename(b, 'Bb');
    const pick = depthGroup(a.roster, 'WR')[0];
    const back = depthGroup(a.roster, 'RB')[0];
    a.returnerId = pick.id;
    const returners = new Map<string, number>();
    for (let g = 0; g < 8; g++) {
      const game = {
        gameId: `r${g}`, homeTeam: a, awayTeam: b, homeScore: 0, awayScore: 0, weather: 'CLEAR', temperatureFahrenheit: 70, windSpeedMph: 5, teamMomentum: 0,
        currentQuarter: 1, clockSecondsRemaining: 720, possessionTeamId: b.id, down: 1, distance: 10, yardLine: 25, isMercyRuleActive: false, isGameOver: false, eventLog: []
      } as never as Parameters<typeof simulateSnap>[0];
      while (!game.isGameOver) simulateSnap(game);
      game.eventLog.forEach((e) => {
        const m = /(\w+) (?:returns the kickoff|FUMBLES the kickoff return)/.exec(e.textCommentary);
        if (m) returners.set(m[1], (returners.get(m[1]) ?? 0) + 1);
      });
    }
    expect(returners.get(pick.lastName) ?? 0).toBeGreaterThan(0);
    expect(returners.get(back.lastName) ?? 0).toBe(0);
  }, 120_000);
});
