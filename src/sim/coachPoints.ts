import { boardCpModifier } from './programMeters';

// ---------------------------------------------------------------------------
// Coach Points (CP): the single currency for the head coach's time and influence.
//
// Earn:  a weekly allowance of 100 all year, +10 for a win and +20 for a playoff win. Unspent CP carries over:
//        a season brings about 2,800 + wins, so a talent takes most of a season of saving (balance review 2026-10-11).
// Spend: feeder events and prospect visits, college exposure (film, calls, camps), and permanent
//        coach talents in the skill tree.
// ---------------------------------------------------------------------------

export const WEEKLY_COACH_POINTS = 100;

/** Weekly allowance before talents: the same every week of the year. */
export function weeklyCoachPoints(_week: number): number {
  return WEEKLY_COACH_POINTS;
}

// Enough for a first spring of recruiting with a few assistants hired
export const STARTING_COACH_POINTS = 600;
export const WIN_CP_BONUS = 10;
export const PLAYOFF_WIN_CP_BONUS = 20;

export type TalentBranch = 'RECRUITER' | 'DEVELOPER' | 'POLITICIAN' | 'MANAGER';

export type TalentId =
  | 'RECRUITING_NETWORK'
  | 'COLLEGE_CONNECTIONS'
  | 'ASSISTANT_UPGRADE'
  | 'WEIGHT_ROOM_FANATIC'
  | 'BOARD_ROOM_SHIELD'
  | 'BOOSTER_BREAKFASTS'
  | 'BIGGER_BUDGET'
  | 'DEEP_POCKETS';

export interface CoachTalent {
  id: TalentId;
  branch: TalentBranch;
  name: string;
  description: string;
  cost: number; // CP: talents change core gameplay, so they take most of a season of saving
  requires?: TalentId; // the first talent in the branch
}

/** Every talent changes something real in the game (the effect helpers below are read by the systems). */
export const COACH_TALENTS: CoachTalent[] = [
  { id: 'RECRUITING_NETWORK', branch: 'RECRUITER', name: 'Recruiting Network', description: 'Prospect events cost 20% less.', cost: 2000 },
  {
    id: 'COLLEGE_CONNECTIONS',
    branch: 'RECRUITER',
    name: 'College Connections',
    description: 'Film, calls and camps for college prospects cost 40% less.',
    cost: 4000,
    requires: 'RECRUITING_NETWORK'
  },
  { id: 'ASSISTANT_UPGRADE', branch: 'DEVELOPER', name: 'Assistant Upgrade', description: 'Sharper assistants: +20% skill gain from every practice.', cost: 2000 },
  {
    id: 'WEIGHT_ROOM_FANATIC',
    branch: 'DEVELOPER',
    name: 'Weight Room Fanatic',
    description: 'Bigger off-season growth for every returning player.',
    cost: 4000,
    requires: 'ASSISTANT_UPGRADE'
  },
  { id: 'BOARD_ROOM_SHIELD', branch: 'POLITICIAN', name: 'Board Room Shield', description: 'Win over the school board: Rating up right away, and the board is more patient.', cost: 2000 },
  {
    id: 'BOOSTER_BREAKFASTS',
    branch: 'POLITICIAN',
    name: 'Booster Breakfasts',
    description: 'Win over the boosters: Rating up right away, and prospect recruiting gets a lift.',
    cost: 4000,
    requires: 'BOARD_ROOM_SHIELD'
  },
  { id: 'BIGGER_BUDGET', branch: 'MANAGER', name: 'Bigger Budget', description: '+₡10 every week.', cost: 2000 },
  { id: 'DEEP_POCKETS', branch: 'MANAGER', name: 'Deep Pockets', description: 'Win bonuses are doubled.', cost: 4000, requires: 'BIGGER_BUDGET' }
];

export const TALENT_BRANCH_LABELS: Record<TalentBranch, string> = {
  RECRUITER: 'Recruiter',
  DEVELOPER: 'Developer',
  POLITICIAN: 'Politician',
  MANAGER: 'Manager'
};

/** Why a talent can't be unlocked right now, or null if it can. */
export function talentBlocker(id: TalentId, owned: TalentId[], coachPoints: number): string | null {
  const talent = COACH_TALENTS.find((t) => t.id === id)!;
  if (owned.includes(id)) return 'Already unlocked';
  if (talent.requires && !owned.includes(talent.requires)) return `Unlock ${COACH_TALENTS.find((t) => t.id === talent.requires)!.name} first`;
  if (coachPoints < talent.cost) return `Needs ${formatCP(talent.cost)}`;
  return null;
}

// --- Effects (read by the systems they change) -------------------------------------------------

/** CP for display: the colon sign with thousands separators, e.g. ₡6,000. */
export const formatCP = (amount: number) => `₡${amount.toLocaleString('en-US')}`;
/** Bonus CP for a win (doubled by Deep Pockets). */
export const winBonus = (playoff: boolean, owned: TalentId[]) => (playoff ? PLAYOFF_WIN_CP_BONUS : WIN_CP_BONUS) * (owned.includes('DEEP_POCKETS') ? 2 : 1);
/** Where a week's Coach Points come from, for the income sheet. `total` is what is paid. */
export interface CpIncomeBreakdown {
  /** The weekly allowance plus Bigger Budget. */
  base: number;
  /** The win bonus (₡10, ₡20 for a playoff win, doubled by Deep Pockets). */
  wins: number;
  /** The playoff part of `wins` (zero for a regular-season win), so a sheet can show it on its own line. */
  playoffs: number;
  /** The school board's support: -10 to +10 a week. */
  board: number;
  /** Staff: the Fundraiser and coaches' weekly CP, and the staff multiplier's share of the allowance. */
  staff: number;
  /** The booster pledge, paid weekly in weeks 4 to 23. */
  pledge: number;
  /** Field sponsors, ₡10 a spot on home games in weeks 8 to 23. */
  sponsors: number;
  /** The stronger school's game fee for a non-district game. */
  fees: number;
  total: number;
}

export interface CpIncomeOptions {
  /** The coaching staff's bonuses (`staffBonuses`): the weekly CP and the multiplier applied to the allowance. */
  staff?: { weeklyCoachPoints: number; coachPointMultiplier: number };
  /** Add a win bonus for this week: 'regular' (₡10) or 'playoff' (₡20). */
  win?: 'regular' | 'playoff';
  /** Pay from the season's goals, already worked out for the week (sim/seasonGoals). */
  pledge?: number;
  sponsors?: number;
  fees?: number;
}

/**
 * The one place Coach Point income is worked out (the store, the banquet, the new-year step and the screens all call it).
 * Allowance and Bigger Budget plus the board's support (never below 0), times the staff multiplier, plus the staff's weekly CP,
 * plus the win bonus when a win is passed in.
 */
export function weeklyCpBreakdown(week: number, owned: TalentId[], boardTrust = 70, opts: CpIncomeOptions = {}): CpIncomeBreakdown {
  const base = weeklyCoachPoints(week) + (owned.includes('BIGGER_BUDGET') ? 10 : 0);
  const board = boardCpModifier(boardTrust);
  const allowance = Math.max(0, base + board);
  const multiplier = opts.staff?.coachPointMultiplier ?? 1;
  const staff = Math.round(allowance * multiplier) - allowance + (opts.staff?.weeklyCoachPoints ?? 0);
  const wins = opts.win ? winBonus(opts.win === 'playoff', owned) : 0;
  const playoffs = opts.win === 'playoff' ? wins : 0;
  const pledge = opts.pledge ?? 0;
  const sponsors = opts.sponsors ?? 0;
  const fees = opts.fees ?? 0;
  return { base, wins, playoffs, board: allowance - base, staff, pledge, sponsors, fees, total: allowance + staff + wins + pledge + sponsors + fees };
}

/** Weekly CP: the allowance, Bigger Budget, and the school board's support (see programMeters); see `weeklyCpBreakdown` for options. */
export const weeklyCpIncome = (week: number, owned: TalentId[], boardTrust = 70, opts: CpIncomeOptions = {}) =>
  weeklyCpBreakdown(week, owned, boardTrust, opts).total;
/** A program's price: the Recruiting Network talent takes 20% off, the staff's Camp Directors their share. */
export const feederEventCost = (base: number, owned: TalentId[], staffDiscount = 0) =>
  Math.round(base * (owned.includes('RECRUITING_NETWORK') ? 0.8 : 1) * (1 - staffDiscount));
export const collegeActionCost = (base: number, owned: TalentId[]) => Math.max(1, Math.round(base * (owned.includes('COLLEGE_CONNECTIONS') ? 0.6 : 1)));
/** Strength-and-conditioning boost applied to the user's off-season progression. */
export const offseasonConditioningBonus = (owned: TalentId[]) => (owned.includes('WEIGHT_ROOM_FANATIC') ? 15 : 0);

