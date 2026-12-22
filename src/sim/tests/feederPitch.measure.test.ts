import { describe, it, expect } from 'vitest';
import { buildTexasLeague, LeagueStructure } from '../league';
import { advanceRivalRecruiting, buildRecruitingContext, chooseFeederStrategy, initialFeederProfile, RecruitingContext } from '../feederCompetition';
import { CONTACT_ACTIONS, ContactAction, contactProspect, generateFeederPool, inUserPipeline, prospectRankScore, resolveFeederClass } from '../feederEngine';
import { FeederProspect } from '../../types/game';

// Recruiting balance harness (Phase 6, recruiting task 1). Skipped unless HSFC_MEASURE=1:
//   HSFC_MEASURE=1 npx vitest run src/sim/tests/feederPitch.measure.test.ts
// For each prestige tier it plays N recruiting years with a fixed policy (the same Coach Points a week on the top
// targets by rank) and reports the class the coach signs. Stage B reuses `playYear` with a pitch policy.

export interface TierResult {
  prestige: number;
  runs: number;
  signed: number;
  classOverall: number;
  aWon: number; // share of contested A-level prospects who joined
  aSigned: number;
  rivalEffort: number; // mean final rival effort over the coach's top targets
}

export const WEEKS_PER_YEAR = 30;
export const WEEKLY_POINTS = 100;
export const TARGETS = 8;

/** A contact policy: what to do with one target this week. Returns the prospect after contacts and the points left. */
export type Policy = (p: FeederProspect, points: number, week: number) => { prospect: FeederProspect; points: number };

/** Today's policy: Visit then Call while points last (each once a week). */
export const todayPolicy: Policy = (p, points) => {
  let next = p;
  let left = points;
  (['VISIT', 'CALL'] as ContactAction[]).forEach((a) => {
    if (left >= CONTACT_ACTIONS[a].cost && !next.actionsThisWeek?.includes(a)) {
      next = contactProspect(next, a);
      left -= CONTACT_ACTIONS[a].cost;
    }
  });
  return { prospect: next, points: left };
};

/** The coach's board: the four best prospects of the whole region and the four best in his own pipeline. */
export function pickTargets(pool: FeederProspect[]): FeederProspect[] {
  const ranked = pool.filter((p) => !p.scope && p.source !== 'TRYOUT' && p.source !== 'MULTI_SPORT').sort((a, b) => prospectRankScore(b) - prospectRankScore(a));
  const mine = ranked.filter(inUserPipeline).slice(0, TARGETS / 2);
  const rest = ranked.filter((p) => !mine.includes(p)).slice(0, TARGETS - mine.length);
  return [...mine, ...rest];
}

export function playYear(prestige: number, policy: Policy = todayPolicy, perfect = false) {
  void perfect;
  const { league, teams, userTeamId } = buildTexasLeague();
  teams.forEach((t) => {
    t.feederProfile = initialFeederProfile();
    t.feederProfile.strategy = chooseFeederStrategy(t);
  });
  const user = teams.find((t) => t.id === userTeamId)!;
  user.prestige = prestige;
  const ctx: RecruitingContext = buildRecruitingContext(league as LeagueStructure, teams, userTeamId);
  let pool = generateFeederPool(user, ctx);
  for (let week = 1; week <= WEEKS_PER_YEAR; week++) {
    let points = WEEKLY_POINTS;
    const targets = pickTargets(pool);
    const ids = new Set(targets.map((t) => t.id));
    const updated = new Map<string, FeederProspect>();
    targets.forEach((t) => {
      const r = policy(t, points, week);
      points = r.points;
      updated.set(t.id, r.prospect);
    });
    pool = pool.map((p) => (ids.has(p.id) ? updated.get(p.id)! : p)).map((p) => (p.actionsThisWeek?.length ? { ...p, actionsThisWeek: [] } : p));
    pool = advanceRivalRecruiting(pool, ctx, week);
  }
  const top = pickTargets(pool);
  const rival = top.flatMap((p) => p.suitors.map((s) => s.effort));
  const { outcomes } = resolveFeederClass(pool, user, ctx);
  const joined = outcomes.filter((o) => o.outcome === 'JOINED');
  const byId = new Map(pool.map((p) => [p.id, p]));
  const aContested = outcomes.filter((o) => {
    const p = byId.get(o.prospectId)!;
    return (p.truePotential === 'A' || p.truePotential === 'A+') && p.suitors.length > 0;
  });
  const overalls = joined.map((o) => o.overall ?? 0);
  return {
    signed: joined.length,
    overall: overalls.length ? overalls.reduce((s, v) => s + v, 0) / overalls.length : 0,
    aContested: aContested.length,
    aWon: aContested.filter((o) => o.outcome === 'JOINED').length,
    rivalEffort: rival.length ? rival.reduce((s, v) => s + v, 0) / rival.length : 0
  };
}

export function measureTier(prestige: number, runs: number, policy: Policy = todayPolicy): TierResult {
  const rs = Array.from({ length: runs }, () => playYear(prestige, policy));
  const mean = (f: (r: (typeof rs)[number]) => number) => rs.reduce((s, r) => s + f(r), 0) / runs;
  const contested = rs.reduce((s, r) => s + r.aContested, 0);
  return {
    prestige,
    runs,
    signed: +mean((r) => r.signed).toFixed(2),
    classOverall: +mean((r) => r.overall).toFixed(2),
    aWon: contested ? +(rs.reduce((s, r) => s + r.aWon, 0) / contested).toFixed(3) : 0,
    aSigned: +mean((r) => r.aWon).toFixed(2),
    rivalEffort: +mean((r) => r.rivalEffort).toFixed(2)
  };
}

describe('Recruiting balance harness', () => {
  it('runs one year without error (smoke test)', () => {
    const r = playYear(75);
    expect(r.signed).toBeGreaterThanOrEqual(0);
  });

  it.skipIf(!process.env.HSFC_MEASURE)('measures today by prestige tier', () => {
    const runs = Number(process.env.HSFC_RUNS ?? 200);
    for (const prestige of [95, 75, 55]) console.log('RECRUITING_BASELINE', JSON.stringify(measureTier(prestige, runs)));
  }, 1_800_000);
});
