import { BattleEntry, FeederOutcome, FeederProspect } from '../types/game';
import type { NewsArticle } from './newsEngine';
import type { RecruitingContext } from './feederCompetition';
import { COMMIT_THRESHOLD, prospectRankScore, schoolInterest } from './feederEngine';

// ============================================================================
// RECRUITING BATTLES (Phase 6). Pure functions: the states are derived from interest and nothing is saved.
// The screens never show the numbers or the rival's name (fog of war); they show these words only.
// ============================================================================

/** What the coach sees about a prospect he is chasing. */
export type BattleStatus = 'GOING_WELL' | 'STILL_OPEN' | 'SLIPPING' | 'COMMITTED' | 'AT_RISK' | 'LOST';

export const BATTLE_STATUS_LABELS: Record<BattleStatus, string> = {
  GOING_WELL: 'Going well',
  STILL_OPEN: 'Still open',
  SLIPPING: 'Slipping',
  COMMITTED: 'Committed',
  AT_RISK: 'At risk',
  LOST: 'Lost'
};

/** Tone for chips and rows. */
export const BATTLE_STATUS_TONE: Record<BattleStatus, 'good' | 'fair' | 'poor'> = {
  GOING_WELL: 'good',
  STILL_OPEN: 'fair',
  SLIPPING: 'poor',
  COMMITTED: 'good',
  AT_RISK: 'poor',
  LOST: 'poor'
};

export const RIVAL_ACTIVE_EFFORT = 30; // a rival at this effort counts as "active"
export const LEAD_MARGIN = 6; // ahead by this much (or more) is going well
export const SLIPPING_LIMIT = 30; // further behind than this, it is not a battle
export const FLIP_MARGIN = 8; // a rival this close to a commitment puts it at risk
export const PUSH_RISK_INTEREST = 70; // a rival pushing at this level puts a commitment at risk

/** The week the rival last pushed (kept on the prospect's battle log). */
export const RECENT_PUSH_WEEKS = 2;

/** The rival's best interest in the prospect (0 when nobody else is in it). */
function bestRival(p: FeederProspect, userTeamId: string) {
  return schoolInterest(p, userTeamId).find((s) => s.teamId !== userTeamId);
}

/** Whether the coach is chasing him: contacted, offered, on the list, or already warm. */
export const isPursued = (p: FeederProspect, shortlist: string[] = []): boolean =>
  p.coachContacts > 0 || !!p.boosterOffers?.length || shortlist.includes(p.id) || p.interestScore >= 40;

/** A battle: a prospect you chase with at least one rival at effort 30+ who is not far out of reach. */
export function isBattle(p: FeederProspect, userTeamId: string): boolean {
  const rival = bestRival(p, userTeamId);
  if (!rival || rival.interest < RIVAL_ACTIVE_EFFORT) return false;
  const me = schoolInterest(p, userTeamId).find((s) => s.teamId === userTeamId)!.interest;
  return rival.interest - me <= SLIPPING_LIMIT;
}

/**
 * The status word. `lastPushWeek` is the week of a rival's latest push on him and `week` the current week (both
 * optional; without them only the interest gap counts).
 */
export function battleStatus(p: FeederProspect, userTeamId: string, week = 0, lastPushWeek?: number): BattleStatus {
  const ranked = schoolInterest(p, userTeamId);
  const me = ranked.find((s) => s.teamId === userTeamId)!.interest;
  const rival = ranked.find((s) => s.teamId !== userTeamId);
  const them = rival?.interest ?? 0;
  if (rival && them >= COMMIT_THRESHOLD && them > me) return 'LOST';
  if (me >= COMMIT_THRESHOLD && me >= them) {
    const pushed = lastPushWeek !== undefined && week - lastPushWeek <= RECENT_PUSH_WEEKS && them >= PUSH_RISK_INTEREST;
    return rival && (me - them <= FLIP_MARGIN || pushed) ? 'AT_RISK' : 'COMMITTED';
  }
  if (!rival || them < RIVAL_ACTIVE_EFFORT) return me >= 50 ? 'GOING_WELL' : 'STILL_OPEN';
  if (me - them >= LEAD_MARGIN) return 'GOING_WELL';
  if (them - me >= LEAD_MARGIN) return 'SLIPPING';
  return 'STILL_OPEN';
}

/** How urgent a prospect is for the Hub card (higher first). */
export function battleUrgency(status: BattleStatus): number {
  return { AT_RISK: 5, SLIPPING: 4, STILL_OPEN: 3, GOING_WELL: 2, COMMITTED: 1, LOST: 0 }[status];
}

export const SOURCE_WORD_LOCAL = 'a local school';
export const SOURCE_WORD_DISTRICT = 'a school out of district';
export const SOURCE_WORD_STATE = 'a school from another state';

/** Fog of war: where another school is from, never which school. */
export function rivalOriginWord(kind: 'LOCAL' | 'OUT_OF_DISTRICT' | 'OTHER_STATE'): string {
  return kind === 'LOCAL' ? SOURCE_WORD_LOCAL : kind === 'OUT_OF_DISTRICT' ? SOURCE_WORD_DISTRICT : SOURCE_WORD_STATE;
}

/** How many suitors are active (effort 30+), for the "Word around town" line. */
export const activeSuitors = (p: FeederProspect) => p.suitors.filter((s) => s.effort >= RIVAL_ACTIVE_EFFORT);

export interface TopTarget {
  prospect: FeederProspect;
  status: BattleStatus;
}

/** Top targets: the best-ranked prospects you chase (max `limit`), with their status words. */
export function topTargets(pool: FeederProspect[], userTeamId: string, shortlist: string[], week: number, limit = 8): TopTarget[] {
  return pool
    .filter((p) => p.source !== 'TRYOUT' && p.source !== 'MULTI_SPORT' && isPursued(p, shortlist) && (p.coachContacts > 0 || shortlist.includes(p.id) || !!p.boosterOffers?.length || p.suitors.length > 0))
    .sort((a, b) => prospectRankScore(b) - prospectRankScore(a))
    .slice(0, limit)
    .map((prospect) => ({ prospect, status: battleStatus(prospect, userTeamId, week, prospect.battle?.lastPushWeek) }));
}

// ---------------------------------------------------------------------------
// The battle log, rival moves and news (stage A: story only, no change to any interest number)
// ---------------------------------------------------------------------------

export const MAX_LOG_ENTRIES = 8;
export const PUSH_CHANCE = 0.07; // per battle per week: about two a year
export const MAX_PUSHES_PER_WEEK = 2; // across the whole board
export const TOUCH_CHANCE = 0.2;

export const isTopTalent = (p: FeederProspect) => p.truePotential === 'A' || p.truePotential === 'A+';

export function addLogEntry(p: FeederProspect, entry: BattleEntry): FeederProspect {
  const log = [...(p.battle?.log ?? []), entry].slice(-MAX_LOG_ENTRIES);
  return { ...p, battle: { ...p.battle, log, ...(entry.k === 'PUSH' && { lastPushWeek: entry.w }) } };
}

/** The coach's own contact goes into "Your history". */
export const recordContact = (p: FeederProspect, week: number, action: string) => addLogEntry(p, { w: week, k: 'YOU', a: action });

/** Where the prospect is from, never a middle school's name. */
export function originLabel(p: FeederProspect): string {
  if (p.source === 'FEEDER_MIDDLE_SCHOOL' || /\bMS$/.test(p.middleSchool)) return 'Your district';
  return p.middleSchool;
}

/** Fog of war lines for "Word around town": where a school is from, never which school. */
export function wordAroundTown(p: FeederProspect): { week: number; text: string }[] {
  const from = (o?: BattleEntry['o']) => (o === 'DISTRICT' ? 'a school out of district' : o === 'STATE' ? 'a school from another state' : 'a local school');
  return (p.battle?.log ?? [])
    .filter((e) => e.k !== 'YOU')
    .map((e) => ({ week: e.w, text: e.k === 'PUSH' ? `Word is ${from(e.o)} made a push.` : `Word is ${from(e.o)} is staying in touch.` }))
    .reverse();
}

/** One line under the name for a status (the same on the Hub card and the Top targets list). */
export function statusLine(p: FeederProspect, status: BattleStatus, week: number): string {
  const log = p.battle?.log ?? [];
  const last = [...log].reverse().find((e) => e.k !== 'YOU');
  const recent = last && week - last.w <= 3;
  const pushing = recent && last!.k === 'PUSH';
  if (status === 'COMMITTED') return 'Committed to you';
  if (status === 'AT_RISK') return pushing ? 'Committed. Word is a school is pushing' : 'Committed, but a school is close';
  if (status === 'LOST') return 'Committed to another school';
  if (status === 'SLIPPING') return pushing ? 'Word is a school is pushing' : 'Another school has the edge';
  if (status === 'GOING_WELL') return 'He likes what he sees';
  return recent ? 'Word is a school is in the picture' : 'Still deciding';
}

const originOf = (suitorId: string, ctx: RecruitingContext): BattleEntry['o'] => {
  return ctx.districtOf.get(suitorId) === ctx.districtOf.get(ctx.userTeamId) ? 'LOCAL' : 'DISTRICT';
};

/** Rivals visit and push on the prospects you chase. Story only: no interest number changes. */
export function advanceRivalMoves(pool: FeederProspect[], ctx: RecruitingContext, week: number): FeederProspect[] {
  const candidates = pool
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => isPursued(p) && p.suitors.some((s) => s.effort >= RIVAL_ACTIVE_EFFORT && s.teamId !== ctx.userTeamId))
    .sort(() => Math.random() - 0.5);
  const next = [...pool];
  let pushes = 0;
  candidates.forEach(({ p, i }) => {
    const strongest = [...p.suitors].sort((a, b) => b.effort - a.effort)[0];
    const o = originOf(strongest.teamId, ctx);
    if (pushes < MAX_PUSHES_PER_WEEK && Math.random() < PUSH_CHANCE) {
      pushes++;
      next[i] = addLogEntry(p, { w: week, k: 'PUSH', o });
    } else if (Math.random() < TOUCH_CHANCE) {
      next[i] = addLogEntry(p, { w: week, k: 'TOUCH', o });
    }
  });
  return next;
}

/** At most two recruiting stories a week, only for top talent (A potential). */
export function battleNews(before: FeederProspect[], after: FeederProspect[], ctx: RecruitingContext, userName: string, week: number): NewsArticle[] {
  const was = new Map(before.map((p) => [p.id, p]));
  const out: NewsArticle[] = [];
  after.filter(isTopTalent).forEach((p) => {
    const old = was.get(p.id);
    if (!old) return;
    const pos = p.projectedPosition;
    if (p.battle?.lastPushWeek === week && old.battle?.lastPushWeek !== week && isPursued(p)) {
      const last = [...(p.battle.log ?? [])].reverse().find((e) => e.k === 'PUSH');
      const from = last?.o === 'DISTRICT' ? 'a school out of district' : 'a local school';
      out.push({
        id: `news_battle_push_${p.id}_${week}`,
        week,
        outlet: 'PREP_GRIDIRON_TALK',
        headline: `Word is ${from} is pushing for a top ${pos}`,
        content: `${p.name} is being courted by more than one program. ${userName} is still in the picture.`,
        impactSentiment: 'NEUTRAL',
        featuredTeamName: userName
      });
      return;
    }
    // A rival's public verbal commitment names the school
    const rivalTop = schoolInterest(p, ctx.userTeamId).find((s) => s.teamId !== ctx.userTeamId);
    const oldRival = schoolInterest(old, ctx.userTeamId).find((s) => s.teamId !== ctx.userTeamId);
    if (rivalTop && rivalTop.interest >= COMMIT_THRESHOLD && (!oldRival || oldRival.interest < COMMIT_THRESHOLD) && rivalTop.interest > p.interestScore) {
      const school = ctx.teamsById.get(rivalTop.teamId)?.name ?? 'another school';
      out.push({
        id: `news_battle_commit_${p.id}_${week}`,
        week,
        outlet: 'TOWN_JOURNAL',
        headline: `${p.name} commits to ${school}`,
        content: `The ${pos} gave ${school} a verbal commitment. Nothing is final until signing day.`,
        impactSentiment: 'NEGATIVE',
        featuredPlayerName: p.name,
        featuredTeamName: userName
      });
    }
  });
  return out.slice(0, 2);
}

/** A verbal commitment to you, from one of your own contacts (top talent only). */
export function verbalCommitNews(p: FeederProspect, userName: string, week: number): NewsArticle | null {
  if (!isTopTalent(p)) return null;
  return {
    id: `news_battle_yours_${p.id}_${week}`,
    week,
    outlet: 'TOWN_JOURNAL',
    headline: `${p.name} commits to ${userName}`,
    content: `The ${p.projectedPosition} told the coaching staff he is coming. Signing day makes it official.`,
    impactSentiment: 'POSITIVE',
    featuredPlayerName: p.name,
    featuredTeamName: userName
  };
}

const isTopSigning = (o: FeederOutcome) => (o.potential === 'A' || o.potential === 'A+') && (o.outcome === 'JOINED' || (o.outcome === 'OTHER_SCHOOL' && !!o.destinationName));

/** The top talent whose signing is announced (A potential, about three a year; the class list covers everyone else). */
export const announcementsFor = (results: FeederOutcome[] | null | undefined): FeederOutcome[] => (results ?? []).filter(isTopSigning).slice(0, 5);

