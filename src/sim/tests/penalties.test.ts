import { describe, it, expect } from 'vitest';
import { generateDistrictTeams } from '../../generators/rosterGenerator';
import { simulateSnap, testRates } from '../matchEngine';
import { simulateMacroMatch } from '../macroSim';
import { enforcedYards, simulateTeamPenalties } from '../penalties';
import { GameSimulationState, Team } from '../../types/game';

function newGame(home: Team, away: Team, at: Partial<GameSimulationState> = {}): GameSimulationState {
  return {
    gameId: 'pen',
    homeTeam: home,
    awayTeam: away,
    homeScore: 0,
    awayScore: 0,
    weather: 'CLEAR',
    temperatureFahrenheit: 70,
    windSpeedMph: 5,
    teamMomentum: 0,
    currentQuarter: 1,
    clockSecondsRemaining: 720,
    possessionTeamId: away.id,
    down: 1,
    distance: 10,
    yardLine: 25,
    isMercyRuleActive: false,
    isGameOver: false,
    eventLog: [],
    ...at
  };
}

function playGame(home: Team, away: Team): GameSimulationState {
  const g = newGame(home, away);
  while (!g.isGameOver) simulateSnap(g);
  return g;
}

describe('Penalties', () => {
  it('flags about 5-7 times per team per game in live games, around 50 yards', () => {
    let flags = 0;
    let yards = 0;
    const games = 150;
    for (let i = 0; i < games; i++) {
      const teams = generateDistrictTeams();
      const g = playGame(teams[0], teams[1]);
      const pens = g.eventLog.filter((e) => e.penalty);
      flags += pens.length;
      yards += pens.reduce((s, e) => s + e.penalty!.yards, 0);
      pens.forEach((e) => {
        expect(e.textCommentary).toContain('FLAG!');
        // A live-ball foul says what the play was; a pre-snap foul has no play
        expect(!!e.penalty!.play).toBe(e.penalty!.timing === 'LIVE');
        expect(e.yardsGained).toBe(0);
        expect([g.homeTeam.id, g.awayTeam.id]).toContain(e.penalty!.teamId);
      });
    }
    expect(flags / games / 2).toBeGreaterThan(5);
    expect(flags / games / 2).toBeLessThan(7.5);
    expect(yards / games / 2).toBeGreaterThan(38);
    expect(yards / games / 2).toBeLessThan(65);
  }, 60000);

  it('flags undisciplined teams more often', () => {
    const team = generateDistrictTeams()[0];
    const set = (discipline: number, iq: number, morale: number) => {
      team.roster.forEach((p) => {
        p.attributes.discipline = discipline;
        p.attributes.footballIQ = iq;
      });
      team.programMeters.lockerRoomDiscipline = morale;
      let n = 0;
      for (let i = 0; i < 400; i++) n += simulateTeamPenalties(team, false).count;
      return n / 400;
    };
    const sloppy = set(50, 50, 60);
    const sharp = set(90, 90, 90);
    expect(sloppy).toBeGreaterThan(sharp * 2);
  });

  it('walks off half the distance near the goal line and never scores on a penalty', () => {
    expect(enforcedYards(15, 60)).toBe(15);
    expect(enforcedYards(15, 8)).toBe(4);
    expect(enforcedYards(5, 1)).toBe(0);
  });

  it('never scores on a flagged snap, and its play stops short of the goal line', () => {
    const teams = generateDistrictTeams();
    const before = testRates.penalties;
    testRates.penalties = 25; // flags on most snaps
    let live = 0;
    try {
      for (let i = 0; i < 2400; i++) {
        const yardLine = 80 + (i % 19); // the opponent's 20 to its 2
        const g = newGame(teams[0], teams[1], { yardLine, down: 1, distance: Math.min(10, 100 - yardLine) });
        const { event } = simulateSnap(g, 'SHORT_PASS');
        const p = event.penalty;
        if (!p || p.timing !== 'LIVE') continue;
        live += 1;
        expect(event.isScore).toBe(false);
        expect(g.homeScore + g.awayScore).toBe(0);
        expect(event.textCommentary).not.toMatch(/TOUCHDOWN/);
        const gain = Number(p.play!.match(/for (\d+) yds/)?.[1] ?? 0);
        expect(gain).toBeLessThan(100 - yardLine);
        // The defense fouled: the offense takes the penalty only because it beats the play
        if (p.side === 'DEFENSE') expect(gain).toBeLessThan(Math.max(1, p.yards));
      }
    } finally {
      testRates.penalties = before;
    }
    expect(live).toBeGreaterThan(30);
  });

  it('records flags on simulated games', () => {
    const teams = generateDistrictTeams();
    const box = simulateMacroMatch('g', 1, teams[0], teams[1]);
    expect(box.teamTotals.homePenalties).toBeGreaterThanOrEqual(0);
    expect(box.teamTotals.awayPenaltyYards).toBeGreaterThanOrEqual(0);
  });
});
