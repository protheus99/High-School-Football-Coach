// ---------------------------------------------------------------------------
// Season goals (Phase 5, pre-season and expectations). Pure functions, no store and no UI: win chances from the two
// teams' ratings, expected wins, targets set so every school faces the same odds, the booster pledge and its wishes,
// game fees, and the settling at the banquet. Goals move the school board, the boosters, Coach Points and the coach's
// reputation; they never touch Hall of Fame points.
// ---------------------------------------------------------------------------

/** The logistic slope the game already uses for win odds (sim/nationalWorld.ts): a 1-point edge wins about 62%. */
export const WIN_ODDS_PER_RATING = 0.49;
/** Home field is worth one rating point either way. */
export const HOME_FIELD_RATING = 1;

/** The chance the team wins: from its rating edge over the opponent, with home field worth one point. */
export function winChance(ratingGap: number, home: boolean | null = null): number {
  const gap = ratingGap + (home === null ? 0 : home ? HOME_FIELD_RATING : -HOME_FIELD_RATING);
  return 1 / (1 + Math.exp(-WIN_ODDS_PER_RATING * gap));
}

/** One regular-season game of the user's team, as the goals see it. */
export interface GoalGame {
  gameId: string;
  week: number;
  /** The user's team rating minus the opponent's (starter ratings). */
  ratingGap: number;
  home: boolean;
  isDistrict: boolean;
  /** The chance of winning, worked out with `winChance`. */
  chance: number;
}

export const goalGame = (g: Omit<GoalGame, 'chance'>): GoalGame => ({ ...g, chance: winChance(g.ratingGap, g.home) });

export const expectedWins = (chances: number[]) => chances.reduce((s, c) => s + c, 0);

/** P(exactly k wins) for k = 0..n (a sum of independent games). */
export function winDistribution(chances: number[]): number[] {
  let dist = [1];
  for (const c of chances) {
    const next = new Array(dist.length + 1).fill(0);
    dist.forEach((p, k) => {
      next[k] += p * (1 - c);
      next[k + 1] += p * c;
    });
    dist = next;
  }
  return dist;
}

/** P(at least `needed` wins) from the games still to play, after `alreadyWon` wins. */
export function chanceToReach(needed: number, alreadyWon: number, remaining: number[]): number {
  const need = needed - alreadyWon;
  if (need <= 0) return 1;
  if (need > remaining.length) return 0;
  return winDistribution(remaining).slice(need).reduce((s, p) => s + p, 0);
}

/** The most wins the team still reaches with at least `chance` probability (0 when even one win is less likely). */
export function winsAtChance(chances: number[], chance: number): number {
  const dist = winDistribution(chances);
  let tail = 0;
  for (let k = dist.length - 1; k >= 0; k--) {
    tail += dist[k];
    if (tail >= chance - 1e-9) return k;
  }
  return 0;
}

export const ADMIN_CHANCE = 0.75;
export const SOLID_CHANCE = 0.6;
export const BIG_YEAR_CHANCE = 0.25;

// --- School administration --------------------------------------------------------------------------------------

export type ProgramGoalKind = 'ineligible' | 'gpa' | 'clean' | 'strongFinish';
export const PROGRAM_GOAL_KINDS: ProgramGoalKind[] = ['ineligible', 'gpa', 'clean', 'strongFinish'];
export const MAX_INELIGIBLE = 1;
export const MAX_SUSPENSIONS = 2;
/** "Strong finish": win at least this many of the last games. */
export const STRONG_FINISH_WINS = 3;
export const STRONG_FINISH_GAMES = 4;
export const IMPROVEMENT_WINS = 2;
export const ADMIN_CP = 100;
export const ADMIN_BOARD_DELTA = 5;

export interface AdminGoal {
  kind: 'wins' | 'program' | 'improvement';
  programKind?: ProgramGoalKind;
  /** Wins needed (wins and improvement), or the team GPA line (program 'gpa'). */
  target: number;
  label: string;
}

export const programGoalLabel = (kind: ProgramGoalKind, gpaLine = 0): string =>
  ({
    ineligible: `No more than ${MAX_INELIGIBLE} player ineligible after the last report card`,
    gpa: `Team GPA of ${gpaLine.toFixed(2)} or better`,
    clean: `A clean program: at most ${MAX_SUSPENSIONS} suspensions and no state warning`,
    strongFinish: `Strong finish: win ${STRONG_FINISH_WINS} of the last ${STRONG_FINISH_GAMES} games`
  })[kind];

/** "1 game", "4 games", "2 district games". */
const gamesText = (n: number, what = '') => `${n} ${what}game${n === 1 ? '' : 's'}`;

/** The administration's win target: the most wins the team still reaches 3 times in 4 (at least 1). */
export function adminWinTarget(chances: number[]): number {
  return Math.max(1, winsAtChance(chances, ADMIN_CHANCE));
}

/** The GPA line for the GPA goal: last year's team GPA (the current one in a first season). */
export const gpaLine = (lastYearGpa: number | null, currentGpa: number) => Math.round((lastYearGpa ?? currentGpa) * 100) / 100;

/** The administration's goals: the win target, the program goal the coach picked, and an improvement bonus after year one. */
export function adminGoals(chances: number[], programKind: ProgramGoalKind, opts: { lastYearWins: number | null; gpaLine: number }): AdminGoal[] {
  const wins = adminWinTarget(chances);
  const goals: AdminGoal[] = [
    { kind: 'wins', target: wins, label: `Win at least ${gamesText(wins)}` },
    { kind: 'program', programKind, target: programKind === 'gpa' ? opts.gpaLine : 0, label: programGoalLabel(programKind, opts.gpaLine) }
  ];
  if (opts.lastYearWins !== null) {
    const target = opts.lastYearWins + IMPROVEMENT_WINS;
    goals.push({ kind: 'improvement', target, label: `${IMPROVEMENT_WINS} more wins than last season (${target})` });
  }
  return goals;
}

// --- Booster pledge ---------------------------------------------------------------------------------------------

export type PledgeTier = 'stay' | 'solid' | 'big';
export interface PledgeTierInfo {
  weekly: number;
  rewards: number[];
  chance: number;
  /** Booster approval when fewer wishes than `needed` are met / when enough are. */
  needed: number;
  approvalIfMissed: number;
  approvalIfMet: number;
}
export const PLEDGE_TIERS: Record<PledgeTier, PledgeTierInfo> = {
  stay: { weekly: 5, rewards: [], chance: 1, needed: 0, approvalIfMissed: 0, approvalIfMet: 0 },
  solid: { weekly: 10, rewards: [75, 75], chance: SOLID_CHANCE, needed: 1, approvalIfMissed: -4, approvalIfMet: 4 },
  big: { weekly: 15, rewards: [100, 100, 150], chance: BIG_YEAR_CHANCE, needed: 2, approvalIfMissed: -8, approvalIfMet: 4 }
};
export const PLEDGE_FIRST_WEEK = 4;
export const PLEDGE_LAST_WEEK = 23;
export const HALVED_PLEDGE_FROM_WEEK = 14;
/** A "smaller wish" pays less than half the reward. */
export const EASED_REWARD_SHARE = 0.4;

export type WishKind = 'wins' | 'districtWins' | 'lastFiveWins' | 'game' | 'playoffs' | 'districtTitle' | 'playoffWins' | 'stateTitle' | 'nationalTop10' | 'nationalTitle';

export interface Wish {
  id: string;
  kind: WishKind;
  label: string;
  /** Wins needed (win wishes, playoffWins). */
  target: number;
  /** A single-game wish: the game. */
  gameId?: string;
  reward: number;
  /** The chance when it was offered. */
  chance: number;
  eased?: boolean;
}

/** A wish the caller can offer with a chance it estimated itself (single games, playoff and title finishes). */
export interface WishCandidate {
  id: string;
  kind: Exclude<WishKind, 'wins' | 'districtWins' | 'lastFiveWins'>;
  label: string;
  target?: number;
  gameId?: string;
  chance: number;
}

const lastFive = (games: GoalGame[]) => [...games].sort((a, b) => a.week - b.week).slice(-5);

/**
 * The wishes a pledge offers: win-count wishes worked out from the schedule, plus any single-game or finish candidates
 * whose chance fits the pledge. The likeliest comes first and the hardest last, and the rewards go in that order.
 * A candidate is offered only when its chance is at least the pledge's own chance. A team too weak for enough of those
 * still gets a full list: the likeliest of the rest (one win, or a finish) fill it.
 */
export function buildWishes(tier: PledgeTier, games: GoalGame[], candidates: WishCandidate[] = []): Wish[] {
  const info = PLEDGE_TIERS[tier];
  if (info.rewards.length === 0) return [];
  const all = games.map((g) => g.chance);
  const pool: Omit<Wish, 'reward'>[] = [];
  const longShots: Omit<Wish, 'reward'>[] = [];
  const winWish = (id: string, kind: WishKind, label: (n: number) => string, chances: number[]) => {
    if (chances.length === 0) return;
    const n = winsAtChance(chances, info.chance);
    const target = Math.max(1, n);
    (n >= 1 ? pool : longShots).push({ id, kind, label: label(target), target, chance: chanceToReach(target, 0, chances) });
  };
  winWish('wins', 'wins', (n) => `Win at least ${gamesText(n)}`, all);
  winWish('districtWins', 'districtWins', (n) => `Win at least ${gamesText(n, 'district ')}`, games.filter((g) => g.isDistrict).map((g) => g.chance));
  winWish('lastFiveWins', 'lastFiveWins', (n) => `Win at least ${n} of the last 5 games`, lastFive(games).map((g) => g.chance));
  for (const c of candidates) {
    (c.chance >= info.chance - 1e-9 ? pool : longShots).push({ id: c.id, kind: c.kind, label: c.label, target: c.target ?? 1, gameId: c.gameId, chance: c.chance });
  }
  const likeliest = (a: { chance: number }, b: { chance: number }) => b.chance - a.chance;
  return [...pool.sort(likeliest), ...longShots.sort(likeliest)].slice(0, info.rewards.length).map((w, i) => ({ ...w, reward: info.rewards[i] }));
}

export interface PledgeState {
  tier: PledgeTier;
  weekly: number;
  halved: boolean;
  wishes: Wish[];
}

export const newPledge = (tier: PledgeTier, games: GoalGame[], candidates: WishCandidate[] = []): PledgeState => ({
  tier,
  weekly: PLEDGE_TIERS[tier].weekly,
  halved: false,
  wishes: buildWishes(tier, games, candidates)
});

/** The pledge's Coach Points for one week: weeks 4 to 23 only, half from week 14 once the coach stood by the plan. */
export function pledgeWeeklyCp(pledge: PledgeState | undefined, week: number): number {
  if (!pledge || week < PLEDGE_FIRST_WEEK || week > PLEDGE_LAST_WEEK) return 0;
  return pledge.halved && week >= HALVED_PLEDGE_FROM_WEEK ? Math.floor(pledge.weekly / 2) : pledge.weekly;
}

/** The "smaller wish": an easier target (60% from the games left) and less than half the reward; the pledge stays as it was. */
export function easeWish(wish: Wish, winsSoFar: number, remaining: number[]): Wish {
  if (wish.kind !== 'wins') return wish;
  let target = winsSoFar;
  for (let n = winsSoFar + remaining.length; n > winsSoFar; n--) {
    if (chanceToReach(n, winsSoFar, remaining) >= SOLID_CHANCE - 1e-9) {
      target = n;
      break;
    }
  }
  target = Math.max(1, Math.min(wish.target, target));
  return { ...wish, target, label: `Win at least ${gamesText(target)}`, reward: Math.floor(wish.reward * EASED_REWARD_SHARE), eased: true };
}

// --- Mid-season check -------------------------------------------------------------------------------------------

export type GoalStatus = 'On track' | 'Close' | 'Behind' | 'Out of reach';
export function goalStatus(chance: number): GoalStatus {
  if (chance >= 0.6) return 'On track';
  if (chance >= 0.35) return 'Close';
  return chance < 0.02 ? 'Out of reach' : 'Behind';
}

// --- Game fees --------------------------------------------------------------------------------------------------

export const MAX_FEE_GAMES = 3;
/** What the stronger school pays for the game, win or lose, by the user's chance of winning. Same table for every school. */
export function gameFee(chance: number): number {
  if (chance < 0.35) return 150;
  if (chance < 0.5) return 100;
  if (chance < 0.65) return 50;
  if (chance < 0.8) return 25;
  return 0;
}
/** A season's fees from the non-district games, up to three (at most ₡450). */
export const seasonFees = (nonDistrictChances: number[]) =>
  nonDistrictChances
    .slice(0, MAX_FEE_GAMES)
    .map(gameFee)
    .reduce((s, f) => s + f, 0);

// --- Sponsors ---------------------------------------------------------------------------------------------------

export const SPONSOR_WEEKLY_PER_SPOT = 10;
export const SPONSOR_SPOTS = 2;
export const SPONSOR_FIRST_WEEK = 8;
export const SPONSOR_LAST_WEEK = 23;
/** Sponsor pay for a home game week: ₡10 per filled spot, only on home games in weeks 8 to 23. */
export const sponsorWeeklyCp = (spotsFilled: number, week: number, homeGame: boolean) =>
  homeGame && week >= SPONSOR_FIRST_WEEK && week <= SPONSOR_LAST_WEEK ? Math.min(SPONSOR_SPOTS, Math.max(0, spotsFilled)) * SPONSOR_WEEKLY_PER_SPOT : 0;

// --- Saved state ------------------------------------------------------------------------------------------------

export interface SeasonGoals {
  year: number;
  expectedWins: number;
  admin: AdminGoal[];
  pledge: PledgeState;
  midDone: boolean;
  settled: boolean;
  /** Suspensions this season and whether the state warned the program (read by the "clean program" goal). */
  suspensions?: number;
  warned?: boolean;
  /** The banquet's review, once the season is settled. */
  result?: Settlement;
  /** The team GPA at the banquet: next season's GPA line. */
  endGpa?: number;
}

export interface GoalHistoryEntry {
  year: number;
  school: string;
  expectedWins: number;
  wins: number;
  /** Goals met out of those set. */
  met: number;
  set: number;
  tier: PledgeTier;
}

export interface PreseasonState {
  year: number;
  /** Steps finished (or skipped to their default), by step number. */
  stepsDone: number[];
  /** The sponsors picked for the two field spots (sponsor ids; same one allowed twice). */
  sponsors?: (string | null)[];
  /** The non-district games' fees by game id, set when the games step closed. */
  fees?: Record<string, number>;
  /** Opponent changes the coach booked in weeks 8 to 10 (what was swapped, so a pick can be taken back). */
  swaps?: import('./scheduleChoice').SwapRecord[];
  /** Captains: player ids, and the perk each non-vote captain carries (see sim/captains). */
  captains?: string[];
  /** The perk each chosen captain comes with (a perk kind, sim/captains). */
  perks?: Record<string, string>;
  /** A weak pick is waiting on the coach's decision: the pick and the best leader left out. */
  captainDecision?: { weakId: string; bestId: string };
  /** The decision was answered (or there was none and the season opened): captains are fixed for the season. */
  captainsLocked?: boolean;
  perksGranted?: boolean;
  /** Perks that pay back later: a free contact, half price on a program, free tutors, a waived fine. */
  credits?: { contact?: boolean; program?: boolean; tutors?: number; fine?: boolean };
  /** The weekly perk: ₡5 a week while the player starts. */
  weeklyPerk?: { playerId: string; weeksLeft: number };
}

export const newSeasonGoals = (year: number, games: GoalGame[], admin: AdminGoal[], pledge: PledgeState): SeasonGoals => ({
  year,
  expectedWins: expectedWins(games.map((g) => g.chance)),
  admin,
  pledge,
  midDone: false,
  settled: false
});

// --- Settling ---------------------------------------------------------------------------------------------------

export interface GameResult {
  gameId: string;
  week: number;
  won: boolean;
  isDistrict: boolean;
}

/** What the season turned out to be, as the goals need it. */
export interface SeasonOutcome {
  results: GameResult[];
  ineligibleAfterLastReport: number;
  teamGpa: number;
  suspensions: number;
  stateWarning: boolean;
  madePlayoffs: boolean;
  districtTitle: boolean;
  playoffWins: number;
  stateTitle: boolean;
  nationalTop10: boolean;
  nationalTitle: boolean;
}

const winsOf = (results: GameResult[]) => results.filter((r) => r.won).length;
const byWeek = (results: GameResult[]) => [...results].sort((a, b) => a.week - b.week);

export function adminGoalMet(goal: AdminGoal, o: SeasonOutcome): boolean {
  const wins = winsOf(o.results);
  if (goal.kind === 'wins' || goal.kind === 'improvement') return wins >= goal.target;
  switch (goal.programKind) {
    case 'ineligible':
      return o.ineligibleAfterLastReport <= MAX_INELIGIBLE;
    case 'gpa':
      return o.teamGpa >= goal.target - 1e-9;
    case 'clean':
      return o.suspensions <= MAX_SUSPENSIONS && !o.stateWarning;
    case 'strongFinish':
      return winsOf(byWeek(o.results).slice(-STRONG_FINISH_GAMES)) >= STRONG_FINISH_WINS;
    default:
      return false;
  }
}

export function wishMet(w: Wish, o: SeasonOutcome): boolean {
  switch (w.kind) {
    case 'wins':
      return winsOf(o.results) >= w.target;
    case 'districtWins':
      return winsOf(o.results.filter((r) => r.isDistrict)) >= w.target;
    case 'lastFiveWins':
      return winsOf(byWeek(o.results).slice(-5)) >= w.target;
    case 'game':
      return o.results.some((r) => r.gameId === w.gameId && r.won);
    case 'playoffs':
      return o.madePlayoffs;
    case 'districtTitle':
      return o.districtTitle;
    case 'playoffWins':
      return o.playoffWins >= w.target;
    case 'stateTitle':
      return o.stateTitle;
    case 'nationalTop10':
      return o.nationalTop10;
    case 'nationalTitle':
      return o.nationalTitle;
    default:
      return false;
  }
}

export interface SettledGoal {
  label: string;
  met: boolean;
  /** Coach Points paid. */
  cp: number;
}

export interface Settlement {
  admin: SettledGoal[];
  wishes: SettledGoal[];
  /** Coach Points for goals and wishes (the weekly pledge is paid week by week, not here). */
  cp: number;
  /** School board support change (the wins and program goals; the improvement bonus never costs anything). */
  boardSupport: number;
  /** Booster approval change. */
  boosterApproval: number;
  /** Big year missed: no Big year next season. */
  lockBigYearNextSeason: boolean;
  /** Goals met out of those set (admin plus wishes). */
  met: number;
  set: number;
  history: Omit<GoalHistoryEntry, 'year' | 'school'>;
}

/** Works out the banquet's review: which goals were met, the Coach Points, and the board and booster changes. */
export function settleSeason(goals: SeasonGoals, o: SeasonOutcome): Settlement {
  const admin = goals.admin.map((g) => {
    const met = adminGoalMet(g, o);
    return { label: g.label, met, cp: met ? ADMIN_CP : 0 };
  });
  const boardSupport = goals.admin.reduce((sum, g, i) => {
    if (g.kind === 'improvement') return sum;
    return sum + (admin[i].met ? ADMIN_BOARD_DELTA : -ADMIN_BOARD_DELTA);
  }, 0);
  const wishes = goals.pledge.wishes.map((w) => {
    const met = wishMet(w, o);
    return { label: w.label, met, cp: met ? w.reward : 0 };
  });
  const info = PLEDGE_TIERS[goals.pledge.tier];
  const wishesMet = wishes.filter((w) => w.met).length;
  // Seasons saved before every pledge had its full list can hold fewer wishes: a coach is judged on those he was given
  const needed = Math.min(info.needed, wishes.length);
  let boosterApproval = 0;
  if (wishes.length > 0) boosterApproval = wishesMet >= needed ? info.approvalIfMet : info.approvalIfMissed;
  // Solid: only missing both costs approval; one of two is neither
  if (goals.pledge.tier === 'solid') boosterApproval = wishes.length === 0 ? 0 : wishesMet === wishes.length ? info.approvalIfMet : wishesMet === 0 ? info.approvalIfMissed : 0;
  const cp = [...admin, ...wishes].reduce((s, g) => s + g.cp, 0);
  const all = [...admin, ...wishes];
  return {
    admin,
    wishes,
    cp,
    boardSupport,
    boosterApproval,
    lockBigYearNextSeason: goals.pledge.tier === 'big' && wishesMet < needed,
    met: all.filter((g) => g.met).length,
    set: all.length,
    history: { expectedWins: Math.round(goals.expectedWins * 10) / 10, wins: winsOf(o.results), met: all.filter((g) => g.met).length, set: all.length, tier: goals.pledge.tier }
  };
}

export const goalHistoryEntry = (year: number, school: string, s: Settlement): GoalHistoryEntry => ({ year, school, ...s.history });

/** Whether the Big year pledge can be chosen in `year` (it is locked the season after a missed Big year). */
export const bigYearAvailable = (year: number, lockedSeason: number | undefined) => lockedSeason !== year;
