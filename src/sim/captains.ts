import type { Player, PlayerClass, Team } from '../types/game';
import type { DilemmaChoice, NarrativeDilemma } from '../types/game';
import { starterRatings } from './depthChart';

// ---------------------------------------------------------------------------
// Captains (pre-season step 2). The coach names four juniors or seniors. The team's own vote is the safe pick and carries
// no perk. Other players come with a perk and strings attached: a weak pick (8 or more rating points under the starters'
// average) brings a decision, and taking the pick back loses the perk. Captains steady a shaky locker room (+1 morale a
// week while it is below the neutral 78, only when two strong leaders are healthy).
// ---------------------------------------------------------------------------

export const CAPTAIN_COUNT = 4;
export const WEAK_PICK_GAP = 8;
export const STRONG_LEADER = 75;
const CLASS_YEARS: Record<PlayerClass, number> = { Freshman: 0, Sophomore: 1, Junior: 2, Senior: 3 };

/** Leadership as the game shows it: the raw value plus 10 for every class year above Freshman (raw values are almost all 35-70). */
export const leadershipOf = (p: Pick<Player, 'attributes' | 'classYear'>) => Math.min(99, p.attributes.leadership + 10 * CLASS_YEARS[p.classYear]);
export const leadershipWord = (lead: number) => (lead >= STRONG_LEADER ? 'Strong' : lead >= 60 ? 'Fair' : 'Quiet');
export const canBeCaptain = (p: Pick<Player, 'classYear'>) => p.classYear === 'Junior' || p.classYear === 'Senior';

export const starterAverage = (team: Team) => starterRatings(team.roster).team.rating;
export const isWeakPick = (p: Player, team: Team) => p.overallRating <= starterAverage(team) - WEAK_PICK_GAP;
const leadershipScore = (p: Player) => leadershipOf(p) + (p.depthChartTier === 1 ? 10 : 0);

/** The four players the team votes for: the best leaders among the starters and near-starters, never a weak pick. */
export function votedCaptains(team: Team): Player[] {
  return team.roster
    .filter((p) => canBeCaptain(p) && !isWeakPick(p, team))
    .sort((a, b) => leadershipScore(b) - leadershipScore(a) || b.overallRating - a.overallRating)
    .slice(0, CAPTAIN_COUNT);
}

// --- Perks ---------------------------------------------------------------------------------------------------------

export type PerkKind = 'weekly' | 'cp' | 'board' | 'contact' | 'program' | 'tutor' | 'fine';
export interface Perk {
  kind: PerkKind;
  label: string;
  why: string;
}
export const PERK_CP_NOW = 60;
export const PERK_WEEKLY_CP = 5;
export const PERK_WEEKLY_WEEKS = 10;
export const PERK_BOARD = 3;
export const PERK_PROGRAM_MAX = 250;
export const PERK_FINE_MAX = 300;

const PERKS: Record<PerkKind, Perk> = {
  weekly: { kind: 'weekly', label: `+₡${PERK_WEEKLY_CP} a week for ${PERK_WEEKLY_WEEKS} weeks (₡${PERK_WEEKLY_CP * PERK_WEEKLY_WEEKS})`, why: 'The town paper runs a feature on him' },
  cp: { kind: 'cp', label: `+₡${PERK_CP_NOW} now`, why: 'His family runs a business in town and donates' },
  board: { kind: 'board', label: `Board support +${PERK_BOARD}`, why: "A board member's family member" },
  contact: { kind: 'contact', label: 'A free recruiting contact (₡50 value)', why: 'His older brother is a top recruit' },
  program: { kind: 'program', label: `Half price on one program (up to ₡${PERK_PROGRAM_MAX} off)`, why: 'His dad runs the gym' },
  tutor: { kind: 'tutor', label: 'Free tutor sessions for 2 players (₡120 value)', why: 'His mom teaches at the school' },
  fine: { kind: 'fine', label: `One compliance fine waived (up to ₡${PERK_FINE_MAX})`, why: 'His uncle is on the school board' }
};
export const perkStrings = (weak: boolean, kind: PerkKind) => (weak ? 'Weak pick: you face a decision' : kind === 'weekly' ? 'Stops if he is benched' : '');

const hash = (id: string) => {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
};
const WEAK_KINDS: PerkKind[] = ['cp', 'board', 'contact', 'program', 'tutor', 'fine'];

/**
 * The perk a player comes with, if any (the same every time): the team's vote has none; a starter who is not a weak pick
 * can carry the weekly one; a weak pick carries one of the others. Roughly two in three of the players outside the vote.
 */
export function perkFor(p: Player, team: Team, voted: Set<string>): Perk | null {
  if (voted.has(p.id) || !canBeCaptain(p)) return null;
  const h = hash(p.id);
  if (h % 3 === 0) return null;
  if (isWeakPick(p, team)) return PERKS[WEAK_KINDS[(h >>> 3) % WEAK_KINDS.length]];
  return p.depthChartTier === 1 && h % 2 === 0 ? PERKS.weekly : null;
}

// --- The decision ---------------------------------------------------------------------------------------------------

export const CAPTAIN_DILEMMA_TEMPLATE = 'TEAM_CAPTAIN_VOTE';

const impact = (board: number, booster: number, morale: number, compliance: number, cp: number): DilemmaChoice['impact'] => ({
  schoolBoardTrustDelta: board,
  boosterApprovalDelta: booster,
  lockerRoomDisciplineDelta: morale,
  complianceScoreDelta: compliance,
  coachPointsDelta: cp
});

export interface CaptainDecision {
  weakId: string;
  bestId: string;
}

/** "Captain Pick Stirs Trouble": the decision for a weak pick, with the best junior or senior who was left out. */
export function captainDilemma(weak: Player, best: Player, year: number, week: number): NarrativeDilemma {
  const w = `${weak.firstName} ${weak.lastName}`;
  const b = `${best.firstName} ${best.lastName}`;
  return {
    id: `captains_${year}`,
    templateId: CAPTAIN_DILEMMA_TEMPLATE,
    weekTriggered: week,
    title: 'Captain Pick Stirs Trouble',
    scenario: `You named ${w} captain. He is rated well under your starters, and the locker room noticed. ${b}, one of your best, was left out and his family is asking why.`,
    involvedPlayerId: best.id,
    choices: [
      { id: 'opt_respect', label: 'Stand by Your Pick', description: `Leadership is not only a rating. ${b}'s family is quiet about it. You keep ${w}'s perk.`, tier: 'GOOD', impact: impact(1, -3, 2, 0, -15) },
      { id: 'opt_add', label: `Add ${b} as an Extra Captain`, description: `${b}'s family is pleased. Nobody believes it. You keep ${w}'s perk.`, tier: 'COMPROMISE', impact: impact(-2, 4, -6, 0, 10) },
      { id: 'opt_overrule', label: `Take It Back and Name ${b}`, description: `His family is delighted. ${w} and the locker room will remember. ${w}'s perk is lost.`, tier: 'RISKY', impact: impact(-2, 5, -12, 0, 85) },
      { id: 'opt_donation', label: `Swap After ${b}'s Family's Donation`, description: `A captaincy for a check. It is public record. ${w}'s perk is lost.`, tier: 'CORRUPT', impact: impact(-8, 12, -14, -10, 245) }
    ]
  };
}

/** The captains after the decision: the swap options take the weak pick back, the others keep him (and the extra captain is added). */
export function captainsAfter(ids: string[], decision: CaptainDecision, choiceId: string): { ids: string[]; keepPerk: boolean } {
  if (choiceId === 'opt_overrule' || choiceId === 'opt_donation') return { ids: [...ids.filter((id) => id !== decision.weakId), decision.bestId], keepPerk: false };
  if (choiceId === 'opt_add') return { ids: [...ids, decision.bestId], keepPerk: true };
  return { ids, keepPerk: true };
}

/** The coach's pick or the weakest of several, and the best leader left out. */
export function captainDecision(team: Team, ids: string[]): CaptainDecision | null {
  const picked = team.roster.filter((p) => ids.includes(p.id));
  const weak = picked.filter((p) => isWeakPick(p, team)).sort((a, b) => a.overallRating - b.overallRating)[0];
  if (!weak) return null;
  const best = team.roster.filter((p) => canBeCaptain(p) && !ids.includes(p.id)).sort((a, b) => b.overallRating - a.overallRating)[0];
  return best ? { weakId: weak.id, bestId: best.id } : null;
}

// --- The locker room ----------------------------------------------------------------------------------------------

export const NEUTRAL_MORALE = 78;

/** Morale the captains add this week: +1 while the locker room is under neutral and two strong leaders are available. */
export function captainSteady(team: Team, captainIds: string[]): number {
  const strong = team.roster.filter((p) => captainIds.includes(p.id) && leadershipOf(p) >= STRONG_LEADER && p.condition.injuryStatus === 'HEALTHY' && !p.condition.isSuspended && p.academics.isEligible);
  const morale = team.programMeters.lockerRoomDiscipline;
  return strong.length >= 2 && morale < NEUTRAL_MORALE ? Math.min(1, NEUTRAL_MORALE - morale) : 0;
}
