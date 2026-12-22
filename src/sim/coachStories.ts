import { DilemmaChoice, Player, Team } from '../types/game';
import type { NewsArticle } from './newsEngine';
import { FIRST_NON_DISTRICT_WEEK, FIRST_TRAINING_CAMP_WEEK, STATE_FINAL_WEEK } from './scheduleEngine';
import { playerMention } from '../utils/playerFormat';
import { seededRng } from './coachWorld';

// ---------------------------------------------------------------------------
// Off-season storylines (Phase 6, coach world). Two short arcs, each a dilemma with a choice and a safe default:
//   INJURY_COMEBACK: a returning player who lost last season to a major injury starts his rehab.
//   WANTS_SNAPS: a backup's family asks about a school where he would play more.
// At most three arcs are open, one new decision a week, all skippable (the first choice, free and safe, applies at
// the deadline). Wholesome by rule: no crime, no arrest, no risk of hurting the player again. Pure and seeded.
// ---------------------------------------------------------------------------

export type ArcKind = 'INJURY_COMEBACK' | 'WANTS_SNAPS';

export interface StoryArc {
  id: string;
  kind: ArcKind;
  year: number; // the season the arc started in (its decision comes in that year's off-season)
  step: 1 | 2 | 3; // 1: a decision waits; 2 and 3: news only, in the next season
  dueWeek: number; // step 1: the decision defaults after this week; step 2 and 3: the week the news runs
  playerId: string;
  playerName: string; // "WR O. Pike"
  answer?: string; // the choice taken
}

export const MAX_OPEN_ARCS = 3;
export const REHAB_EXTRA_COST = 15; // ₡, free with a strength and conditioning coach
export const SNAPS_CHANCE = 0.25;
export const SNAPS_GAP = 8; // overall points behind the starter, at most
export const FIRST_ARC_WEEK = STATE_FINAL_WEEK + 2; // the first off-season week
export const COMEBACK_NEWS_WEEK = FIRST_TRAINING_CAMP_WEEK; // next season: "full go"
export const COMEBACK_BACK_WEEK = FIRST_NON_DISTRICT_WEEK + 1; // after the first game he plays: "back on Friday night"

/** Remembers a season-ending injury the first time it is seen (the year turn heals everyone and would erase it). */
export function noteMajorInjuries(roster: Player[], year: number, week: number): number {
  let noted = 0;
  roster.forEach((p) => {
    if (p.condition.injuryStatus === 'SEASON_ENDING' && p.lastMajorInjury?.year !== year) {
      p.lastMajorInjury = { year, week };
      noted++;
    }
  });
  return noted;
}

/** The returning player with the biggest injury story: a non-senior hurt this season, starters first. */
export function comebackCandidate(roster: Player[], year: number): Player | undefined {
  return roster
    .filter((p) => p.classYear !== 'Senior' && p.lastMajorInjury?.year === year)
    .sort((a, b) => (a.depthChartTier === 1 ? 0 : 1) - (b.depthChartTier === 1 ? 0 : 1) || b.overallRating - a.overallRating)[0];
}

/** A backup whose family could ask for more playing time: a sophomore or junior within reach of the starter ahead of him. */
export function snapsCandidate(roster: Player[], rng: () => number): Player | undefined {
  const best = Math.max(...roster.map((p) => p.overallRating));
  const found = roster.filter((p) => {
    if ((p.classYear !== 'Junior' && p.classYear !== 'Sophomore') || p.depthChartTier === 1 || p.overallRating >= best) return false;
    const ahead = roster.filter((q) => q.position === p.position && q.depthChartTier === 1 && q.id !== p.id);
    return ahead.length > 0 && ahead.some((q) => q.overallRating >= p.overallRating && q.overallRating - p.overallRating <= SNAPS_GAP);
  });
  return found.length ? found[Math.floor(rng() * found.length)] : undefined;
}

const choice = (c: Omit<DilemmaChoice, 'impact'> & { impact: Partial<DilemmaChoice['impact']> }): DilemmaChoice => ({
  ...c,
  impact: { schoolBoardTrustDelta: 0, boosterApprovalDelta: 0, lockerRoomDisciplineDelta: 0, complianceScoreDelta: 0, ...c.impact }
});

/** The decision of an arc's first step. The first choice is the safe, free default. */
export function arcDecision(arc: StoryArc, hasStrengthCoach: boolean): { title: string; scenario: string; choices: DilemmaChoice[] } {
  if (arc.kind === 'INJURY_COMEBACK')
    return {
      title: 'Comeback Plan',
      scenario: `${arc.playerName} is cleared to start rehab after a season lost to injury. How should the comeback go?`,
      choices: [
        choice({ id: 'plan', label: "Follow the Trainer's Plan", description: 'Steady, safe and free. The plan has worked for everyone before.', tier: 'GOOD', impact: {} }),
        choice({
          id: 'extra',
          label: 'Add Extra Rehab Sessions',
          description: hasStrengthCoach ? 'Your strength coach runs them at no cost. A key skill gets a boost in camp.' : `Costs ₡${REHAB_EXTRA_COST}. A key skill gets a boost in camp.`,
          tier: 'GOOD',
          impact: { coachPointsDelta: hasStrengthCoach ? 0 : -REHAB_EXTRA_COST, skillBoostPlayerIds: [arc.playerId] }
        }),
        choice({ id: 'leader', label: 'Give a Leadership Role While Healing', description: 'The player helps run film sessions. The locker room notices.', tier: 'COMPROMISE', impact: { lockerRoomDisciplineDelta: 2 } })
      ]
    };
  return {
    title: 'A Backup Asks for Snaps',
    scenario: `The family of ${arc.playerName} asks about a school where the player would see the field more. The talent is close to the starter ahead.`,
    choices: [
      choice({ id: 'compete', label: 'Promise an Open Competition in Camp', description: 'The player stays and earns it on the field. Nothing changes on the depth chart.', tier: 'GOOD', impact: {} }),
      choice({ id: 'role', label: 'Offer a Role on Special Teams', description: 'The player stays with a clear job from day one. Small boost to the locker room.', tier: 'COMPROMISE', impact: { lockerRoomDisciplineDelta: 1 } }),
      choice({ id: 'wish', label: 'Wish the Family Well', description: 'The player moves to another school. The board and the locker room respect the honesty.', tier: 'COMPROMISE', impact: { schoolBoardTrustDelta: 2, lockerRoomDisciplineDelta: 2, removePlayerId: arc.playerId } })
    ]
  };
}

export const DEFAULT_CHOICE: Record<ArcKind, string> = { INJURY_COMEBACK: 'plan', WANTS_SNAPS: 'compete' };

const article = (arc: StoryArc, suffix: string, week: number, headline: string, content: string, team: string, sentiment: NewsArticle['impactSentiment'] = 'POSITIVE'): NewsArticle => ({
  id: `news_arc_${arc.id}_${suffix}`,
  week,
  outlet: 'TOWN_JOURNAL',
  headline,
  content,
  impactSentiment: sentiment,
  featuredPlayerName: arc.playerName,
  featuredTeamName: team
});

/** Starts the off-season arcs for the first off-season weeks. Pure: returns the arcs to add (never past the cap). */
export function startArcs(arcs: StoryArc[], team: Team, year: number, week: number, seed: string): StoryArc[] {
  const open = arcs.length;
  if (open >= MAX_OPEN_ARCS) return [];
  const out: StoryArc[] = [];
  const mk = (kind: ArcKind, p: Player): StoryArc => ({ id: `${kind === 'INJURY_COMEBACK' ? 'cb' : 'sn'}${year}`, kind, year, step: 1, dueWeek: week + 1, playerId: p.id, playerName: playerMention(p) });
  if (week === FIRST_ARC_WEEK && !arcs.some((a) => a.kind === 'INJURY_COMEBACK' && a.year === year)) {
    const p = comebackCandidate(team.roster, year);
    if (p) out.push(mk('INJURY_COMEBACK', p));
  } else if (week === FIRST_ARC_WEEK + 1 && !arcs.some((a) => a.kind === 'WANTS_SNAPS' && a.year === year)) {
    const rng = seededRng(`snaps:${seed}:${year}`);
    if (rng() < SNAPS_CHANCE) {
      const p = snapsCandidate(team.roster, rng);
      // one new decision a week: none while another decision still waits
      if (p && !arcs.some((a) => a.step === 1)) out.push(mk('WANTS_SNAPS', p));
    }
  }
  return out.slice(0, MAX_OPEN_ARCS - open);
}

/** The arc after its decision: the news of the next season, or done. Returns the arc to keep (or null) and any news now. */
export function answerArc(arc: StoryArc, choiceId: string, team: Team, week: number): { arc: StoryArc | null; news: NewsArticle[] } {
  const answered = { ...arc, answer: choiceId };
  if (arc.kind === 'INJURY_COMEBACK') return { arc: { ...answered, step: 2, dueWeek: COMEBACK_NEWS_WEEK }, news: [] };
  if (choiceId === 'wish')
    return { arc: null, news: [article(arc, 'left', week, `${arc.playerName} Transfers Out`, `${arc.playerName} and family chose a school with a clearer path to the field. ${team.name} wished them well.`, team.name, 'NEUTRAL')] };
  return { arc: { ...answered, step: 2, dueWeek: COMEBACK_NEWS_WEEK }, news: [] };
}

/** Next season's news steps: runs when the week arrives. Returns the arcs still open and the lines written. */
export function tickArcs(arcs: StoryArc[], team: Team, year: number, week: number): { arcs: StoryArc[]; news: NewsArticle[] } {
  const news: NewsArticle[] = [];
  const keep: StoryArc[] = [];
  arcs.forEach((arc) => {
    // a step-2 or step-3 arc waits for the next season: its news runs when that season's week arrives
    if (arc.step === 1 || year <= arc.year) return void keep.push(arc);
    const here = team.roster.some((p) => p.id === arc.playerId);
    if (!here) return; // graduated, left or moved on: the story ends quietly
    if (arc.kind === 'WANTS_SNAPS') {
      if (week >= arc.dueWeek)
        news.push(article(arc, 'camp', week, `${arc.playerName} Competes for a Bigger Role`, arc.answer === 'role' ? `${arc.playerName} is working on special teams and pushing for snaps in camp.` : `${arc.playerName} stayed and is in an open competition for playing time.`, team.name));
      else keep.push(arc);
      return;
    }
    if (arc.step === 2) {
      if (week >= arc.dueWeek) {
        news.push(article(arc, 'full_go', week, `${arc.playerName} Is Full Go`, `After a season lost to injury, ${arc.playerName} is cleared and practicing in camp.`, team.name));
        keep.push({ ...arc, step: 3, dueWeek: COMEBACK_BACK_WEEK });
      } else keep.push(arc);
    } else if (week >= arc.dueWeek) news.push(article(arc, 'back', week, `${arc.playerName}: Back on Friday Night`, `${arc.playerName} is back on the field after the long road back from injury.`, team.name));
    else keep.push(arc);
  });
  return { arcs: keep, news };
}
