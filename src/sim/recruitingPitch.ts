import { FeederProspect, PitchTopic, ProspectPitchState, Team } from '../types/game';
import { ContactAction, contactProspect } from './feederEngine';
import { RecruitingContext, academicsScore, homeScore, playingTimeScore, wantWeight, winningScore } from './feederCompetition';
import { clamp } from './math/variance';

// ============================================================================
// THE PITCH (Phase 6 recruiting): a topic attached to a contact. The prospect's wants stay hidden; each reaction
// teaches whether the topic matters. All numbers here are tuning constants.
// ============================================================================

export const PITCH_TOPICS: PitchTopic[] = ['PLAYING_TIME', 'WINNING', 'ACADEMICS', 'HOME'];
export const PITCH_LABELS: Record<PitchTopic, string> = { PLAYING_TIME: 'Playing time', WINNING: 'Winning', ACADEMICS: 'Academics', HOME: 'Close to home' };

export type CaseStrength = 'STRONG' | 'FAIR' | 'WEAK';
export type PitchOutcome = 'LIT_UP' | 'INTERESTED' | 'MIXED' | 'DIDNT_BUY' | 'SHRUGGED';

/** Positive pitch points a prospect can pay in one season (a Visit is +9, for comparison). */
export const PITCH_CAP = 10;
/** Repeating a topic with the same prospect pays this share of the first pitch (1st, 2nd, 3rd, 4th and later). */
export const REPEAT_SHARE = [1, 0.6, 0.35, 0.2];
/** A repeat only counts for this many weeks. */
export const REPEAT_WINDOW = 3;
/** Text and Email carry a pitch but pay half the bonus. */
export const HALF_BONUS: ContactAction[] = ['TEXT', 'EMAIL'];

const POINTS: Record<'TOP' | 'SECOND', Record<CaseStrength, number>> = {
  TOP: { STRONG: 4, FAIR: 1, WEAK: -3 },
  SECOND: { STRONG: 3, FAIR: 1, WEAK: -2 }
};

/** Your case on a topic (describes your school only, so it never reveals what the prospect wants). */
export function caseScore(topic: PitchTopic, p: FeederProspect, team: Team, ctx: RecruitingContext): number {
  if (topic === 'PLAYING_TIME') return playingTimeScore(p, team);
  if (topic === 'WINNING') return winningScore(team);
  if (topic === 'ACADEMICS') return academicsScore(team, ctx.userTeamId);
  return homeScore(p, team, ctx);
}

export const caseStrength = (score: number): CaseStrength => (score >= 70 ? 'STRONG' : score >= 45 ? 'FAIR' : 'WEAK');

/** The prospect's real rank among the four pitch topics: his top want, his second, or not a big want. */
export function wantRank(p: FeederProspect, topic: PitchTopic): 'TOP' | 'SECOND' | 'NONE' {
  const order = [...PITCH_TOPICS].sort((a, b) => wantWeight(p, b) - wantWeight(p, a));
  const i = order.indexOf(topic);
  return i === 0 ? 'TOP' : i === 1 ? 'SECOND' : 'NONE';
}

export function pitchOutcome(rank: 'TOP' | 'SECOND' | 'NONE', strength: CaseStrength): PitchOutcome {
  if (rank === 'NONE') return 'SHRUGGED';
  if (strength === 'WEAK') return 'DIDNT_BUY';
  if (rank === 'TOP') return strength === 'STRONG' ? 'LIT_UP' : 'INTERESTED';
  return strength === 'STRONG' ? 'INTERESTED' : 'MIXED';
}

/** How many times the topic was pitched to him within the repeat window. */
export const recentPitches = (p: FeederProspect, topic: PitchTopic, week: number): number =>
  (p.pitch?.weeks[topic] ?? []).filter((w) => week - w < REPEAT_WINDOW).length;

export const repeatShare = (recent: number): number => REPEAT_SHARE[Math.min(recent, REPEAT_SHARE.length - 1)];

/** The same distance and warmth scaling a contact's own gain gets. */
function scaling(p: FeederProspect): number {
  const distance = p.scope === 'NATIONAL' ? 0.5 : p.scope === 'STATE' ? 0.75 : 1;
  const warmth = p.interestScore >= 80 ? 0.6 : p.interestScore >= 60 ? 0.8 : 1;
  return distance * (p.source === 'STAR_RECRUIT' ? 0.5 : 1) * warmth;
}

export interface PitchReaction {
  topic: PitchTopic;
  outcome: PitchOutcome;
  strength: CaseStrength;
  rank: 'TOP' | 'SECOND' | 'NONE';
  contactGain: number; // interest the contact itself added (not shown to the coach as a number)
  pitchGain: number; // interest the pitch added or took away
  repeat: number; // how many times he heard this topic recently, before this pitch
}

/**
 * One contact with a pitch. Returns the changed prospect and the reaction. Interest changes by the contact plus the
 * pitch; the pitch pays once the case is made, shrinks with repeats, and the positive total is capped per season.
 */
export function pitchContact(
  p: FeederProspect,
  action: ContactAction,
  topic: PitchTopic,
  team: Team,
  ctx: RecruitingContext,
  week: number,
  staffBonus = 0
): { prospect: FeederProspect; reaction: PitchReaction } {
  const contacted = contactProspect(p, action, staffBonus);
  const contactGain = contacted.interestScore - p.interestScore;
  const rank = wantRank(p, topic);
  const strength = caseStrength(caseScore(topic, p, team, ctx));
  const recent = recentPitches(p, topic, week);
  const state: ProspectPitchState = p.pitch ?? { learned: {}, weeks: {}, bonus: 0 };
  let points = rank === 'NONE' ? 0 : POINTS[rank][strength];
  if (rank !== 'NONE' && topic === 'WINNING' && points > 0 && strength === 'STRONG') points -= 1; // Winning pays a point less on purpose
  if (HALF_BONUS.includes(action)) points *= 0.5;
  points *= repeatShare(recent) * scaling(p);
  let pitchGain = Math.round(points);
  // The positive total is capped for the season
  if (pitchGain > 0) pitchGain = Math.min(pitchGain, Math.max(0, PITCH_CAP - state.bonus));
  const interestScore = clamp(contacted.interestScore + pitchGain, 0, 100);
  const next: FeederProspect = {
    ...contacted,
    interestScore,
    pitch: {
      learned: { ...state.learned, [topic]: rank },
      weeks: { ...state.weeks, [topic]: [...(state.weeks[topic] ?? []), week] },
      bonus: state.bonus + Math.max(0, pitchGain)
    }
  };
  return { prospect: next, reaction: { topic, outcome: pitchOutcome(rank, strength), strength, rank, contactGain, pitchGain, repeat: recent } };
}
