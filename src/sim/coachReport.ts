import type { Player, Position, Team } from '../types/game';
import type { CoachRole } from './coachingStaff';

// ---------------------------------------------------------------------------
// The staff report card (Phase 6). Information only: it never changes a grade, a price or a contract. Three facts per
// coach, each compared with what the roster should have done (so a strong school does not earn a good card by being
// strong), then one verdict word. One season is a small sample and the card says so. No number out of 100.
// ---------------------------------------------------------------------------

export type Verdict = 'ABOVE' | 'EVEN' | 'BELOW';
export type Signal = -1 | 0 | 1;

/** One season's card for one coach (kept five seasons on the HiredCoach). */
export interface CoachSeasonLine {
  year: number;
  role: CoachRole;
  a: [number | null, number | null, number | null]; // the three facts, as they came out
  e: [number | null, number | null, number | null]; // and what was expected for each
  s: [Signal, Signal, Signal];
  verdict: Verdict;
  early: boolean; // a first season or fewer than six games: a small sample
  unitNow: number; // the unit's starters' average rating, kept so next year's card can show the change
  teamNow: number; // every starter's average rating
}

export const MAX_CARDS = 5;
export const MIN_GAMES = 6;
/** How far from expected a fact must be before it counts (a coach's effect is small, so the margins are wide). */
export const MARGINS = { points: 2.5, gap: 3, gain: 1.5, wear: 6 } as const;

const OFFENSE: Position[] = ['QB', 'RB', 'WR', 'TE', 'OT', 'OG', 'C'];
const DEFENSE: Position[] = ['DE', 'DT', 'LB', 'CB', 'S'];

const UNIT: Partial<Record<CoachRole, Position[]>> = {
  OFFENSIVE_COORDINATOR: OFFENSE,
  DEFENSIVE_COORDINATOR: DEFENSE,
  QUARTERBACKS: ['QB'],
  RUNNING_BACKS: ['RB'],
  WIDE_RECEIVERS: ['WR'],
  TIGHT_ENDS: ['TE'],
  OFFENSIVE_LINE: ['OT', 'OG', 'C'],
  DEFENSIVE_LINE: ['DE', 'DT'],
  LINEBACKERS: ['LB'],
  CORNERBACKS: ['CB'],
  SAFETIES: ['S'],
  SPECIAL_TEAMS: ['K', 'P']
};

/** Roles that get a card (support roles and the JV staff do not). */
export const hasCard = (role: CoachRole): boolean => !!UNIT[role];
export const isCoordinatorCard = (role: CoachRole): boolean => role === 'OFFENSIVE_COORDINATOR' || role === 'DEFENSIVE_COORDINATOR';
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const round1 = (n: number) => Math.round(n * 10) / 10;

const starters = (roster: Player[], positions?: Position[]) => roster.filter((p) => p.depthChartTier === 1 && (!positions || positions.includes(p.position)));

/** The expected y for x: a straight line through the points (the mean when the points do not spread). */
export function expectedFromLine(points: { x: number; y: number }[], x: number): number {
  if (points.length === 0) return 0;
  const mx = avg(points.map((p) => p.x));
  const my = avg(points.map((p) => p.y));
  const varX = points.reduce((s, p) => s + (p.x - mx) ** 2, 0);
  if (points.length < 4 || varX < 1e-6) return my;
  const slope = points.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0) / varX;
  return my + slope * (x - mx);
}

/** Above, even or below, by a margin; `higherIsBetter` false for points allowed and fatigue. */
export function signalOf(actual: number, expected: number, margin: number, higherIsBetter = true): Signal {
  const d = (actual - expected) * (higherIsBetter ? 1 : -1);
  return d >= margin ? 1 : d <= -margin ? -1 : 0;
}

/** Two or more: beat expectations. Minus two or less: fell short. In between: as expected. */
export function verdictOf(s: Signal[]): Verdict {
  const sum = s.reduce<number>((a, b) => a + b, 0);
  return sum >= 2 ? 'ABOVE' : sum <= -2 ? 'BELOW' : 'EVEN';
}

export const VERDICT_WORD: Record<Verdict, string> = { ABOVE: 'Beat expectations', EVEN: 'As expected', BELOW: 'Fell short' };

/** What each of the three facts is called on the card, by role. */
export function factLabels(role: CoachRole): [string, string, string] {
  if (role === 'OFFENSIVE_COORDINATOR') return ['Points a game', 'Offense starters, rating change', 'Offense starters, fatigue'];
  if (role === 'DEFENSIVE_COORDINATOR') return ['Points allowed a game', 'Defense starters, rating change', 'Defense starters, fatigue'];
  return ['Group rating vs the team', 'Group starters, rating change', 'Group starters, fatigue'];
}

/**
 * The card for one coach after a season. `league` is every team of the class (the expected points come from how the
 * class's own teams scored for their unit rating). `previous` is last year's line for the same role, when there is one.
 */
export function buildCardLine(role: CoachRole, year: number, team: Team, league: Team[], previous?: CoachSeasonLine): CoachSeasonLine | null {
  const positions = UNIT[role];
  if (!positions) return null;
  const unit = starters(team.roster, positions);
  const all = starters(team.roster);
  const unitNow = avg(unit.map((p) => p.overallRating));
  const teamNow = avg(all.map((p) => p.overallRating));
  const games = team.record.wins + team.record.losses;
  let a1: number | null = null;
  let e1: number | null = null;
  let s1: Signal = 0;
  if (isCoordinatorCard(role)) {
    const offense = role === 'OFFENSIVE_COORDINATOR';
    const points = league
      .filter((t) => !t.lightRating && t.roster.length > 0 && t.record.wins + t.record.losses >= MIN_GAMES)
      .map((t) => ({ x: avg(starters(t.roster, positions).map((p) => p.overallRating)), y: (offense ? t.record.pointsFor : t.record.pointsAgainst) / (t.record.wins + t.record.losses) }));
    if (games > 0 && points.length > 0) {
      a1 = round1((offense ? team.record.pointsFor : team.record.pointsAgainst) / games);
      e1 = round1(expectedFromLine(points, unitNow));
      s1 = signalOf(a1, e1, MARGINS.points, offense);
    }
  } else if (unit.length > 0) {
    a1 = round1(unitNow);
    e1 = round1(teamNow);
    s1 = signalOf(unitNow, teamNow, MARGINS.gap);
  }
  // 2. players developed: the unit's change since last card against the whole roster's change
  let a2: number | null = null;
  let e2: number | null = null;
  let s2: Signal = 0;
  if (previous && previous.unitNow > 0 && unit.length > 0) {
    a2 = round1(unitNow - previous.unitNow);
    e2 = round1(teamNow - previous.teamNow);
    s2 = signalOf(a2, e2, MARGINS.gain);
  }
  // 3. wear: how tired his starters ran, against the team's starters
  const a3 = unit.length > 0 ? round1(avg(unit.map((p) => p.condition.seasonWear))) : null;
  const e3 = all.length > 0 ? round1(avg(all.map((p) => p.condition.seasonWear))) : null;
  const s3: Signal = a3 !== null && e3 !== null ? signalOf(a3, e3, MARGINS.wear, false) : 0;
  const s: [Signal, Signal, Signal] = [s1, s2, s3];
  return { year, role, a: [a1, a2, a3], e: [e1, e2, e3], s, verdict: verdictOf(s), early: !previous || games < MIN_GAMES, unitNow: round1(unitNow), teamNow: round1(teamNow) };
}

/** Add a line to a coach's cards (one per year, the last five). */
export const addCardLine = (cards: CoachSeasonLine[] | undefined, line: CoachSeasonLine): CoachSeasonLine[] =>
  [...(cards ?? []).filter((c) => !(c.year === line.year && c.role === line.role)), line].slice(-MAX_CARDS);

/** Last season's line for the role the coach holds now (a promoted coach starts a new card). */
export const lastCard = (cards: CoachSeasonLine[] | undefined, role: CoachRole): CoachSeasonLine | undefined => [...(cards ?? [])].reverse().find((c) => c.role === role);

/**
 * The report card as a hint where a contract decision is made (settle panel, offers, grade preview). Information
 * only: nothing here feeds a grade, a price or an answer. Null before the coach has a card.
 */
export interface CardHint {
  verdict: Verdict;
  text: string;
}
export function cardHint(cards: CoachSeasonLine[] | undefined, role: CoachRole): CardHint | null {
  const line = lastCard(cards, role);
  if (!line) return null;
  const base = line.verdict === 'ABOVE' ? 'Beat expectations last season.' : line.verdict === 'BELOW' ? 'Fell short last season.' : 'Delivered what the grade promises last season.';
  return { verdict: line.verdict, text: line.early ? `${base} One season is a small sample.` : base };
}
