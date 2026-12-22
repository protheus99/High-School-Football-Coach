import { CoachGrade, coachGrade, HiredCoach } from './coachingStaff';
import { formatCP } from './coachPoints';
import { COACH_DUCAT_PRICES, formatDucats } from '../data/ducats';
import { FIRST_NON_DISTRICT_WEEK, getSeasonPhase, STATE_FINAL_WEEK } from './scheduleEngine';

// ---------------------------------------------------------------------------
// Assistant coach contracts. A coach is hired for 1, 2 or 3 seasons and paid a year at a time: the first season
// when he's hired, each later one in the off-season. Coaches graded C+ and below cost Coach Points; B and above
// cost ducats (₾, bought with real money and kept on the player's account, see data/ducats.ts). Hiring and
// releasing are only open in the off-season and pre-season (through training camp); the staff locks at the
// season opener. In the off-season every coach needs next season paid: Coach Point coaches still under contract
// are paid automatically when there's enough (ducats are only ever spent when the coach taps to pay), and expiring
// contracts are renewed or let go. Anyone not paid for by the end of the off-season leaves.
// ---------------------------------------------------------------------------

export type StaffCurrency = 'CP' | 'DUCATS';

export interface CoachPrice {
  currency: StaffCurrency;
  amount: number; // per season
}

/** Price per season by grade: ducats for B and up (₾1 is one cent), Coach Points below. */
export const COACH_PRICES: Record<CoachGrade, CoachPrice> = {
  'S+': { currency: 'DUCATS', amount: COACH_DUCAT_PRICES['S+']! },
  S: { currency: 'DUCATS', amount: COACH_DUCAT_PRICES.S! },
  'A+': { currency: 'DUCATS', amount: COACH_DUCAT_PRICES['A+']! },
  A: { currency: 'DUCATS', amount: COACH_DUCAT_PRICES.A! },
  'B+': { currency: 'DUCATS', amount: COACH_DUCAT_PRICES['B+']! },
  B: { currency: 'DUCATS', amount: COACH_DUCAT_PRICES.B! },
  'C+': { currency: 'CP', amount: 200 },
  C: { currency: 'CP', amount: 150 },
  'D+': { currency: 'CP', amount: 100 },
  D: { currency: 'CP', amount: 50 }
};

/** Extra Coach Points a season for each grade step above C+ for a coach who was hired in Coach Points and improved (Phase 5 confirms). */
export const CP_STEP_ABOVE_CPLUS = 40;
const GRADE_STEPS_ABOVE_CPLUS: Partial<Record<CoachGrade, number>> = { B: 1, 'B+': 2, A: 3, 'A+': 4, S: 5, 'S+': 6 };

/** The currency a coach of this rating is hired in: B and up in ducats, C+ and below in Coach Points. */
export const hiringCurrency = (rating: number): StaffCurrency => COACH_PRICES[coachGrade(rating)].currency;

/**
 * A season's price. Without a currency it is the hiring price list. With one, the currency is fixed at hiring: a Coach
 * Point coach who improves stays in Coach Points and costs about ₡40 more a grade step; a ducat coach who slips below B
 * may be renewed in Coach Points (cheaper), and the currency never moves up.
 */
export const coachPrice = (rating: number, currency?: StaffCurrency): CoachPrice => {
  const list = COACH_PRICES[coachGrade(rating)];
  if (!currency || currency === list.currency) return list;
  if (currency === 'CP') return { currency: 'CP', amount: COACH_PRICES['C+'].amount + CP_STEP_ABOVE_CPLUS * (GRADE_STEPS_ABOVE_CPLUS[coachGrade(rating)] ?? 0) };
  return list; // a ducat coach who slipped: the Coach Point list price
};

/** What a hired coach costs a season (his own currency). */
export const priceOf = (c: Pick<HiredCoach, 'rating' | 'currency'>): CoachPrice => coachPrice(c.rating, c.currency);
export const formatPrice = (p: CoachPrice) => (p.currency === 'CP' ? formatCP(p.amount) : formatDucats(p.amount));

/** What a group of coaches costs for a season, in each currency. */
export function seasonCost(coaches: HiredCoach[]): { cp: number; ducats: number } {
  return coaches.reduce(
    (sum, c) => {
      const p = priceOf(c);
      return p.currency === 'CP' ? { ...sum, cp: sum.cp + p.amount } : { ...sum, ducats: sum.ducats + p.amount };
    },
    { cp: 0, ducats: 0 }
  );
}

/** A cost in both currencies, e.g. "₡200 + ₾150" (just one when the other is zero). */
export const formatCost = (cost: { cp: number; ducats: number }) =>
  [cost.cp > 0 && formatCP(cost.cp), cost.ducats > 0 && formatDucats(cost.ducats)].filter(Boolean).join(' + ') || formatCP(0);

export const CONTRACT_YEARS = [1, 2, 3] as const;
export type ContractYears = (typeof CONTRACT_YEARS)[number];

/** The staff locks when the season opens and reopens with the off-season. */
export const STAFF_LOCK_WEEK = FIRST_NON_DISTRICT_WEEK;
export const FIRST_OFF_SEASON_WEEK = STATE_FINAL_WEEK + 2;

export const staffWindowOpen = (week: number) => week < STAFF_LOCK_WEEK || getSeasonPhase(week) === 'OFF_SEASON';

/** The first season a coach hired now works: next season when hired in the off-season. */
export const firstContractSeason = (week: number, year: number) => (getSeasonPhase(week) === 'OFF_SEASON' ? year + 1 : year);

/** A hired coach's contract: the seasons it covers, the first one paid. */
export function contractTerms(week: number, year: number, years: ContractYears): Pick<HiredCoach, 'contractEndSeason' | 'paidThroughSeason'> {
  const first = firstContractSeason(week, year);
  return { contractEndSeason: first + years - 1, paidThroughSeason: first };
}

/** Coaches from before contracts: their deal runs through this season. */
export function withContract(coach: HiredCoach, year: number): HiredCoach {
  return coach.contractEndSeason !== undefined ? coach : { ...coach, contractEndSeason: year, paidThroughSeason: year };
}

/** In the off-season: does next season still need paying for this coach? */
export const needsSettling = (coach: HiredCoach, week: number, year: number) => getSeasonPhase(week) === 'OFF_SEASON' && (coach.paidThroughSeason ?? year) <= year;

/** Still under contract next season (just needs paying), or the contract is up (renew or let go). */
export const settleKind = (coach: HiredCoach, year: number): 'PAYMENT' | 'RENEWAL' => ((coach.contractEndSeason ?? year) > year ? 'PAYMENT' : 'RENEWAL');

/** Next season paid for (a renewal adds one season at the same price). */
export function settled(coach: HiredCoach, year: number): HiredCoach {
  return { ...coach, paidThroughSeason: year + 1, contractEndSeason: Math.max(coach.contractEndSeason ?? year, year + 1) };
}
