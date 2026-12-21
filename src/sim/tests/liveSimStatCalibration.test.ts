import { describe, it, expect } from 'vitest';
import { simulateSnap } from '../matchEngine';
import { simulateMacroMatch } from '../macroSim';
import { generateDistrictTeams } from '../../generators/rosterGenerator';
import { GameSimulationState, PlayerStats, Team } from '../../types/game';

const N = Number(process.env.CALIB_N ?? 500);
const KEYS: (keyof PlayerStats)[] = ['passYards','passTDs','passAttempts','interceptionsThrown','rushYards','rushAttempts','rushTDs','receivingYards','receptions','receivingTDs','tackles','tacklesForLoss','sacks','interceptionsCaught','fieldGoalsMade'];

function newGame(home: Team, away: Team): GameSimulationState {
  return { gameId: 'c', homeTeam: home, awayTeam: away, homeScore: 0, awayScore: 0, weather: 'CLEAR', temperatureFahrenheit: 70, windSpeedMph: 5, teamMomentum: 0, currentQuarter: 1, clockSecondsRemaining: 720, possessionTeamId: away.id, down: 1, distance: 10, yardLine: 25, isMercyRuleActive: false, isGameOver: false, eventLog: [] };
}
const q = (a: number[], p: number) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const row = (a: number[]) => `mean ${(a.reduce((x, y) => x + y, 0) / a.length).toFixed(1)} p50 ${q(a, .5)} p90 ${q(a, .9)} p99 ${q(a, .99)} max ${q(a, 1)}`;

function collect(out: Record<string, number[]>, team: Team, lines: Record<string, PlayerStats>, score: number) {
  for (const k of KEYS) {
    out['top ' + k] ??= []; out['sum ' + k] ??= [];
    const vals = team.roster.map((p) => lines[p.id]?.[k] ?? 0);
    out['top ' + k].push(Math.max(...vals)); out['sum ' + k].push(vals.reduce((a, b) => a + b, 0));
  }
  (out['points'] ??= []).push(score);
}

describe('live and simmed stat calibration', () => {
  it('compares live and simmed per-team game lines', () => {
    const live: Record<string, number[]> = {}; const sim: Record<string, number[]> = {};
    for (let i = 0; i < N; i++) {
      const [h, a] = generateDistrictTeams();
      const st = newGame(h, a); while (!st.isGameOver) simulateSnap(st);
      collect(live, h, st.playerGameStats ?? {}, st.homeScore); collect(live, a, st.playerGameStats ?? {}, st.awayScore);
      const [h2, a2] = generateDistrictTeams();
      const before = (t: Team) => Object.fromEntries(t.roster.map((p) => [p.id, { ...p.stats }]));
      const hb = before(h2), ab = before(a2);
      const r = simulateMacroMatch('m', 1, h2, a2);
      const diff = (t: Team, b: Record<string, PlayerStats>) => Object.fromEntries(t.roster.map((p) => [p.id, Object.fromEntries(KEYS.map((k) => [k, (p.stats[k] ?? 0) - (b[p.id][k] ?? 0)])) as unknown as PlayerStats]));
      collect(sim, h2, diff(h2, hb), r.homeScore); collect(sim, a2, diff(a2, ab), r.awayScore);
    }
    const lines = ['points', ...KEYS.flatMap((k) => ['top ' + k, 'sum ' + k])].map((k) => `${k.padEnd(28)} LIVE ${row(live[k])}\n${''.padEnd(28)} SIM  ${row(sim[k])}`);
    if (process.env.CALIB_PRINT) console.log('\n' + lines.join('\n'));
    // Live and simmed games must give the same kind of stat lines, tails included: records are kept across both
    const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
    // (the top receiver is left out: the live game's top receiver changes from game to game, the simmed one is the same all season)
    for (const k of ['sum passYards', 'sum rushYards', 'sum receptions', 'sum tackles', 'top passYards', 'top rushYards', 'top tackles']) {
      expect(mean(sim[k]) / mean(live[k]), k + ' mean').toBeGreaterThan(0.88);
      expect(mean(sim[k]) / mean(live[k]), k + ' mean').toBeLessThan(1.12);
      expect(q(sim[k], 0.9) / q(live[k], 0.9), k + ' p90').toBeGreaterThan(0.75);
      expect(q(sim[k], 0.9) / q(live[k], 0.9), k + ' p90').toBeLessThan(1.25);
    }
  }, 600000);
});
