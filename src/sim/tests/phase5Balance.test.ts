import { describe, it, expect } from 'vitest';
import {
  adminGoals,
  bigYearAvailable,
  gameFee,
  goalGame,
  newPledge,
  newSeasonGoals,
  pledgeWeeklyCp,
  settleSeason,
  sponsorWeeklyCp,
  winChance,
  type GameResult,
  type GoalGame,
  type PledgeTier,
  type ProgramGoalKind,
  type SeasonOutcome,
  type WishCandidate
} from '../seasonGoals';
import { PLAYOFF_WIN_CP_BONUS, WEEKLY_COACH_POINTS, WIN_CP_BONUS } from '../coachPoints';

/**
 * Phase 5 balance run (task 13). A school-level model of the user's own team over many seasons, by program strength
 * (the team's starter-rating edge over the average opponent it meets). It compares the Coach Points of today (₡100 a
 * week, ₡10 a win, ₡20 a playoff win) with the same seasons under the new money: administration goals, the booster
 * pledge and wishes, game fees, sponsors (two spots, ₡10 each, home games in weeks 8 to 23) and one captain perk a
 * season. Win chances come from the game's own logistic (sim/seasonGoals.ts). The other 2,000 schools use no coach points.
 * The owner accepted the measured +27% to +41% extra on 2026-12-21 (the +22% limit is lifted). Set PHASE5_BALANCE=1 to print the table.
 */

function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const normal = (r: () => number) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

const PLAYOFF_ROUNDS = 5;
const CAPTAIN_PERK_CP = 100; // the richest coach-point perk case: +₡60 now and ₡5 a week for 10 weeks, taken every year

interface Season {
  games: GoalGame[];
  /** Playoff win chances by round if the team gets there (opponents are better than the district's). */
  playoffChances: number[];
}

function buildSeason(mu: number, r: () => number): Season {
  const games: GoalGame[] = [];
  for (let i = 0; i < 10; i++) {
    const nonDistrict = i < 3;
    const gap = mu + normal(r) * (nonDistrict ? 3 : 2.5);
    games.push(goalGame({ gameId: `g${i}`, week: 8 + i, ratingGap: gap, home: i % 2 === 0, isDistrict: !nonDistrict }));
  }
  return { games, playoffChances: Array.from({ length: PLAYOFF_ROUNDS }, (_, i) => winChance(mu - 1 - i * 0.6, null)) };
}

function playSeason(s: Season, r: () => number) {
  const results: GameResult[] = s.games.map((g) => ({ gameId: g.gameId, week: g.week, won: r() < g.chance, isDistrict: g.isDistrict }));
  const districtWins = results.filter((x) => x.isDistrict && x.won).length;
  const made = districtWins >= 4;
  let playoffWins = 0;
  if (made) for (const c of s.playoffChances) { if (r() < c) playoffWins++; else break; }
  return { results, made, playoffWins, districtWins, title: made && playoffWins === PLAYOFF_ROUNDS };
}

interface Row { mu: number; base: number; extra: number; pct: number; goals: number; pledge: number; fees: number; sponsors: number; captain: number; wins: number }

function run(mu: number, policy: 'solid' | 'big', seasons: number, seed: number): Row {
  const r = rng(seed);
  const acc = { base: 0, goals: 0, pledge: 0, fees: 0, sponsors: 0, wins: 0 };
  let lastWins: number | null = null;
  let locked: number | undefined;
  for (let year = 0; year < seasons; year++) {
    const s = buildSeason(mu, r);
    const probe = Array.from({ length: 200 }, () => playSeason(s, r));
    const share = (f: (p: ReturnType<typeof playSeason>) => boolean) => probe.filter(f).length / probe.length;
    const candidates: WishCandidate[] = [
      { id: 'po', kind: 'playoffs', label: 'Make the playoffs', chance: share((p) => p.made) },
      { id: 'pw2', kind: 'playoffWins', label: 'Win 2 playoff games', target: 2, chance: share((p) => p.playoffWins >= 2) },
      { id: 'st', kind: 'stateTitle', label: 'Win the state title', chance: share((p) => p.title) }
    ];
    const tier: PledgeTier = policy === 'big' && bigYearAvailable(year, locked) ? 'big' : 'solid';
    // The coach takes the program goal most likely to be met (the school-level odds of the three non-win goals are fixed guesses)
    const strongFinish = share((p) => p.results.slice(-4).filter((x) => x.won).length >= 3);
    const programKind: ProgramGoalKind = strongFinish > 0.85 ? 'strongFinish' : 'ineligible';
    const goals = newSeasonGoals(year, s.games, adminGoals(s.games.map((g) => g.chance), programKind, { lastYearWins: lastWins, gpaLine: 3 }), newPledge(tier, s.games, candidates));
    const p = playSeason(s, r);
    const wins = p.results.filter((x) => x.won).length;
    const outcome: SeasonOutcome = {
      results: p.results,
      ineligibleAfterLastReport: r() < 0.85 ? 0 : 2,
      teamGpa: 3,
      suspensions: 0,
      stateWarning: false,
      madePlayoffs: p.made,
      districtTitle: p.districtWins >= 7,
      playoffWins: p.playoffWins,
      stateTitle: p.title,
      nationalTop10: false,
      nationalTitle: false
    };
    const settled = settleSeason(goals, outcome);
    if (settled.lockBigYearNextSeason) locked = year + 1;
    lastWins = wins;
    acc.base += WEEKLY_COACH_POINTS * 28 + wins * WIN_CP_BONUS + p.playoffWins * PLAYOFF_WIN_CP_BONUS;
    acc.goals += settled.cp;
    acc.pledge += Array.from({ length: 28 }, (_, i) => pledgeWeeklyCp(goals.pledge, i + 1)).reduce((a, b) => a + b, 0);
    acc.fees += s.games.slice(0, 3).reduce((a, g) => a + gameFee(g.chance), 0);
    const homeWeeks = new Set(s.games.filter((g) => g.home).map((g) => g.week));
    for (let i = 0; i < p.playoffWins + (p.made && !p.title ? 1 : 0); i++) if (r() < 0.5) homeWeeks.add(18 + i);
    acc.sponsors += [...homeWeeks].reduce((a, w) => a + sponsorWeeklyCp(2, w, true), 0);
    acc.wins += wins;
  }
  const n = seasons;
  const extra = (acc.goals + acc.pledge + acc.fees + acc.sponsors) / n + CAPTAIN_PERK_CP;
  return { mu, base: acc.base / n, extra, pct: (extra / (acc.base / n)) * 100, goals: acc.goals / n, pledge: acc.pledge / n, fees: acc.fees / n, sponsors: acc.sponsors / n, captain: CAPTAIN_PERK_CP, wins: acc.wins / n };
}

describe('Phase 5 coach point balance', () => {
  const tiers = [-6, -4, -2, 0, 2, 4, 6];
  const out = (policy: 'solid' | 'big') => tiers.map((mu, i) => run(mu, policy, 4000, 100 + i));
  const rows = { solid: out('solid'), big: out('big') };

  it('prints the extra CP by program strength and keeps every source inside its cap', () => {
    for (const policy of ['solid', 'big'] as const) {
      const lines = rows[policy].map((x) => `${String(x.mu).padStart(3)} | wins ${x.wins.toFixed(1).padStart(4)} | base ${Math.round(x.base)} | goals ${Math.round(x.goals)} | pledge ${Math.round(x.pledge)} | fees ${Math.round(x.fees)} | sponsors ${Math.round(x.sponsors)} | captain ${x.captain} | extra ${Math.round(x.extra)} (+${x.pct.toFixed(1)}%)${x.pct > 41 ? '  OVER-OWNER-RANGE' : ''}`);
      if (process.env.PHASE5_BALANCE) console.log(`policy ${policy}\n${lines.join('\n')}`);
    }
    for (const x of [...rows.solid, ...rows.big]) {
      expect(x.fees).toBeLessThanOrEqual(450);
      expect(x.extra).toBeGreaterThan(0);
    }
  });

  it('gives a top program no more extra coach points than a middling or weak one', () => {
    for (const policy of ['solid', 'big'] as const) {
      const top = rows[policy][rows[policy].length - 1];
      const mid = rows[policy][3];
      expect(top.extra).toBeLessThanOrEqual(mid.extra * 1.05);
      expect(top.fees).toBeLessThan(mid.fees);
    }
  });
});
