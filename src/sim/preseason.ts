import type { LightLeague } from './nationalWorld';
import type { LeagueStructure } from './league';
import { playoffRoundCount } from './league';
import { leaguePlayoffRace } from './leagueRules';
import { teamStarterRating } from './macroSim';
import { riseEdge } from './opponentsRise';
import { FIRST_NON_DISTRICT_WEEK, LAST_REGULAR_SEASON_WEEK } from './scheduleEngine';
import { rivalryFor } from './rivalryEngine';
import {
  MAX_INELIGIBLE,
  MAX_SUSPENSIONS,
  STRONG_FINISH_GAMES,
  STRONG_FINISH_WINS,
  adminGoals,
  chanceToReach,
  easeWish,
  type Wish,
  goalStatus,
  type GoalStatus,
  gpaLine,
  goalGame,
  newPledge,
  newSeasonGoals,
  pledgeWeeklyCp,
  sponsorWeeklyCp,
  winChance,
  type GameResult,
  type GoalGame,
  type PledgeTier,
  type ProgramGoalKind,
  type SeasonGoals,
  type SeasonOutcome,
  type WishCandidate
} from './seasonGoals';
import type { ScheduledGame, Team } from '../types/game';

/** The parts of the game state the pre-season work reads. */
export interface PreseasonWorld {
  seasonSchedule: ScheduledGame[];
  interstateGames: ScheduledGame[];
  leagueTeams: Team[];
  districtTeams: Team[];
  nationalLeagues: LightLeague[];
  userTeamId: string;
  league: LeagueStructure | null;
}

const findTeam = (w: PreseasonWorld, id: string): Team | undefined => w.leagueTeams.find((t) => t.id === id) ?? w.nationalLeagues.flatMap((l) => l.teams).find((t) => t.id === id);

/** The user's regular-season games (weeks 8 to 17), in week order, each game once. */
export function userScheduledGames(w: PreseasonWorld): ScheduledGame[] {
  const seen = new Set<string>();
  return [...w.seasonSchedule, ...w.interstateGames]
    .filter((g) => g.week >= FIRST_NON_DISTRICT_WEEK && g.week <= LAST_REGULAR_SEASON_WEEK && (g.homeTeamId === w.userTeamId || g.awayTeamId === w.userTeamId))
    .filter((g) => (seen.has(g.gameId) ? false : (seen.add(g.gameId), true)))
    .sort((a, b) => a.week - b.week);
}

/** The user's rating edge in a game, less what an opponent makes up against a team on a long winning streak. */
export function effectiveGap(user: Team, opp: Team): number {
  const gap = teamStarterRating(user) - teamStarterRating(opp);
  return gap - riseEdge(user.riseLevel, gap);
}

/** Starter rating of the user's team minus an opponent's (see effectiveGap). */
export function ratingGapFor(w: PreseasonWorld, game: ScheduledGame): number {
  const user = findTeam(w, w.userTeamId);
  const opp = findTeam(w, game.homeTeamId === w.userTeamId ? game.awayTeamId : game.homeTeamId);
  return user && opp ? effectiveGap(user, opp) : 0;
}

/** The user's regular-season games with their win chances (worked out from the starters as they are now). */
export function userGoalGames(w: PreseasonWorld): GoalGame[] {
  return userScheduledGames(w).map((g) => goalGame({ gameId: g.gameId, week: g.week, ratingGap: ratingGapFor(w, g), home: g.homeTeamId === w.userTeamId, isDistrict: g.isDistrictGame }));
}

/** The opponent's name for a game. */
export function opponentOf(w: PreseasonWorld, game: Pick<ScheduledGame, 'homeTeamId' | 'awayTeamId'>): Team | undefined {
  return findTeam(w, game.homeTeamId === w.userTeamId ? game.awayTeamId : game.homeTeamId);
}

/** A seeded-free quick estimate of how the district and the playoffs go, from a few hundred runs. */
export function estimateFinish(w: PreseasonWorld, runs = 300): { playoffs: number; districtTitle: number; twoPlayoffWins: number; stateTitle: number } {
  const user = findTeam(w, w.userTeamId);
  const districtIds = new Set(w.districtTeams.map((t) => t.id));
  const districtGames = w.seasonSchedule.filter((g) => g.isDistrictGame && districtIds.has(g.homeTeamId) && districtIds.has(g.awayTeamId));
  const ratings = new Map(w.districtTeams.map((t) => [t.id, teamStarterRating(t)]));
  const classAverage = w.leagueTeams.length ? w.leagueTeams.reduce((s, t) => s + teamStarterRating(t), 0) / w.leagueTeams.length : 0;
  const edge = user ? teamStarterRating(user) - classAverage : 0;
  const race = leaguePlayoffRace(w.league);
  const rounds = w.league ? Math.max(1, playoffRoundCount(w.league)) : 4;
  const spots = race.finishSpots > 0 ? race.finishSpots : Math.max(2, Math.ceil(w.districtTeams.length / 2));
  const total = { playoffs: 0, districtTitle: 0, twoPlayoffWins: 0, stateTitle: 0 };
  for (let r = 0; r < runs; r++) {
    const wins = new Map(w.districtTeams.map((t) => [t.id, 0]));
    districtGames.forEach((g) => {
      const gap = (ratings.get(g.homeTeamId) ?? 0) - (ratings.get(g.awayTeamId) ?? 0);
      const homeWon = Math.random() < winChance(gap, true);
      const winner = homeWon ? g.homeTeamId : g.awayTeamId;
      wins.set(winner, (wins.get(winner) ?? 0) + 1);
    });
    const order = [...wins.entries()].sort((a, b) => b[1] - a[1] || Math.random() - 0.5).map(([id]) => id);
    const rank = order.indexOf(w.userTeamId);
    const made = rank >= 0 && rank < spots;
    if (made) total.playoffs++;
    if (rank === 0) total.districtTitle++;
    let won = 0;
    if (made) for (let i = 0; i < rounds; i++) { if (Math.random() < winChance(edge - 1 - 0.6 * i)) won++; else break; }
    if (won >= 2) total.twoPlayoffWins++;
    if (won >= rounds) total.stateTitle++;
  }
  return { playoffs: total.playoffs / runs, districtTitle: total.districtTitle / runs, twoPlayoffWins: total.twoPlayoffWins / runs, stateTitle: total.stateTitle / runs };
}

/** Wishes the boosters can make beyond win counts, each with its estimated chance: the rival, the out-of-state opener, the finish. */
export function wishCandidates(w: PreseasonWorld, games: GoalGame[]): WishCandidate[] {
  const out: WishCandidate[] = [];
  const user = findTeam(w, w.userTeamId);
  const scheduled = userScheduledGames(w);
  for (const g of games) {
    const sg = scheduled.find((s) => s.gameId === g.gameId)!;
    const opp = opponentOf(w, sg);
    if (!opp || !user) continue;
    const shortName = opp.name;
    if (rivalryFor(user, opp)) out.push({ id: `beat-${g.gameId}`, kind: 'game', label: `Beat ${shortName}`, gameId: g.gameId, chance: g.chance });
    else if (g.week === FIRST_NON_DISTRICT_WEEK && opp.state && user.state && opp.state !== user.state) out.push({ id: `beat-${g.gameId}`, kind: 'game', label: `Win the out-of-state opener against ${shortName}`, gameId: g.gameId, chance: g.chance });
  }
  const f = estimateFinish(w);
  out.push({ id: 'playoffs', kind: 'playoffs', label: 'Make the playoffs', chance: f.playoffs });
  out.push({ id: 'districtTitle', kind: 'districtTitle', label: 'Win the district title', chance: f.districtTitle });
  out.push({ id: 'playoffWins2', kind: 'playoffWins', label: 'Win 2 playoff games', target: 2, chance: f.twoPlayoffWins });
  out.push({ id: 'stateTitle', kind: 'stateTitle', label: 'Win the state title', chance: f.stateTitle });
  return out;
}

/** The team GPA of the roster, the number the program goal reads. */
export const teamGpa = (team: Team) => (team.roster.length ? team.roster.reduce((s, p) => s + p.academics.gpa, 0) / team.roster.length : 0);

export const ineligibleCount = (team: Team) => team.roster.filter((p) => !p.academics.isEligible).length;

/** The season's goals for the user's team, worked out from the schedule as it stands. */
export function buildGoals(w: PreseasonWorld, year: number, tier: PledgeTier, programKind: ProgramGoalKind, opts: { lastYearWins: number | null; lastYearGpa: number | null; candidates?: WishCandidate[] }): SeasonGoals {
  const games = userGoalGames(w);
  const user = findTeam(w, w.userTeamId)!;
  const line = gpaLine(opts.lastYearGpa, teamGpa(user));
  const admin = adminGoals(games.map((g) => g.chance), programKind, { lastYearWins: opts.lastYearWins, gpaLine: line });
  const candidates = tier === 'stay' ? [] : (opts.candidates ?? wishCandidates(w, games));
  return newSeasonGoals(year, games, admin, newPledge(tier, games, candidates));
}

/** How the user's regular season went so far, game by game. */
export function userResults(w: PreseasonWorld): GameResult[] {
  return userScheduledGames(w)
    .filter((g) => g.homeScore !== undefined && g.awayScore !== undefined)
    .map((g) => {
      const home = g.homeTeamId === w.userTeamId;
      const forfeit = g.forfeitedByTeamId !== undefined;
      const won = forfeit ? g.forfeitedByTeamId !== w.userTeamId : home ? g.homeScore! > g.awayScore! : g.awayScore! > g.homeScore!;
      return { gameId: g.gameId, week: g.week, won, isDistrict: g.isDistrictGame };
    });
}

/** What the finished season looks like to the goals. The caller says how the playoffs went. */
export function seasonOutcomeOf(w: PreseasonWorld, extra: Pick<SeasonOutcome, 'madePlayoffs' | 'playoffWins' | 'stateTitle' | 'nationalTitle' | 'nationalTop10'> & { suspensions: number; stateWarning: boolean; districtTitle: boolean }): SeasonOutcome {
  const user = findTeam(w, w.userTeamId)!;
  return {
    results: userResults(w),
    ineligibleAfterLastReport: ineligibleCount(user),
    teamGpa: teamGpa(user),
    ...extra
  };
}

/** The season's goals when the coach never set them: Stay the course, and the program goal most schools meet. */
export const DEFAULT_PLEDGE: PledgeTier = 'stay';
export const DEFAULT_PROGRAM_GOAL: ProgramGoalKind = 'ineligible';

/** The money the season's goals pay this week, paid when the week advances. */
export function goalPayFor(
  state: { currentYear: number; seasonGoals: SeasonGoals | null; preseason: { year: number; sponsors?: (string | null)[]; fees?: Record<string, number> } | null },
  week: { currentWeek: number; nextWeek: number; game: Pick<ScheduledGame, 'gameId' | 'isDistrictGame' | 'homeScore'> | undefined; homeGame: boolean }
): { pledge: number; sponsors: number; fees: number } {
  const goals = state.seasonGoals?.year === state.currentYear ? state.seasonGoals : null;
  const pre = state.preseason?.year === state.currentYear ? state.preseason : null;
  const played = week.game?.homeScore !== undefined || week.currentWeek > LAST_REGULAR_SEASON_WEEK;
  const spots = (pre?.sponsors ?? []).filter(Boolean).length;
  return {
    pledge: goals ? pledgeWeeklyCp(goals.pledge, week.nextWeek) : 0,
    sponsors: played ? sponsorWeeklyCp(spots, week.currentWeek, week.homeGame) : 0,
    fees: week.game && week.game.homeScore !== undefined && !week.game.isDistrictGame ? (pre?.fees?.[week.game.gameId] ?? 0) : 0
  };
}

export interface GoalProgress {
  label: string;
  chance: number;
  status: GoalStatus;
  /** A short line: what is still needed. */
  note: string;
  /** Booster wishes: the reward at stake. */
  reward?: number;
  wishId?: string;
}

const need = (target: number, won: number, left: number) => (target <= won ? 'Reached' : `${won} of ${target} · ${target - won > left ? 'out of games' : `you need ${target - won} of the last ${left}`}`);

/** Where every goal stands now, from the games left: the mid-season check and the Hub's goals card. */
export function goalProgress(w: PreseasonWorld, goals: SeasonGoals, flags: { suspensions: number; warned: boolean }): { admin: GoalProgress[]; wishes: GoalProgress[] } {
  const games = userGoalGames(w);
  const results = userResults(w);
  const playedIds = new Set(results.map((r) => r.gameId));
  const won = results.filter((r) => r.won).length;
  const left = games.filter((g) => !playedIds.has(g.gameId));
  const leftChances = left.map((g) => g.chance);
  const user = findTeam(w, w.userTeamId)!;
  const entry = (label: string, chance: number, note: string, extra: Partial<GoalProgress> = {}): GoalProgress => ({ label, chance, status: goalStatus(chance), note, ...extra });
  const lastGames = (n: number) => games.slice(-n);
  const lastWon = (n: number) => lastGames(n).filter((g) => results.some((r) => r.gameId === g.gameId && r.won)).length;
  const lastLeft = (n: number) => lastGames(n).filter((g) => !playedIds.has(g.gameId)).map((g) => g.chance);
  const admin = goals.admin.map((g) => {
    if (g.kind === 'wins' || g.kind === 'improvement') return entry(g.label, chanceToReach(g.target, won, leftChances), need(g.target, won, left.length));
    switch (g.programKind) {
      case 'ineligible': {
        const n = ineligibleCount(user);
        return entry(g.label, n <= MAX_INELIGIBLE ? 0.9 : 0.3, `${n} ineligible now`);
      }
      case 'gpa': {
        const gpa = teamGpa(user);
        return entry(g.label, gpa >= g.target ? 0.85 : 0.3, `Team GPA ${gpa.toFixed(2)}`);
      }
      case 'clean': {
        const bad = flags.suspensions > MAX_SUSPENSIONS || flags.warned;
        return entry(g.label, bad ? 0 : 0.85, `${flags.suspensions} suspension${flags.suspensions === 1 ? '' : 's'}${flags.warned ? ', state warning' : ''}`);
      }
      default:
        return entry(g.label, chanceToReach(STRONG_FINISH_WINS, lastWon(STRONG_FINISH_GAMES), lastLeft(STRONG_FINISH_GAMES)), `${lastWon(STRONG_FINISH_GAMES)} of the last ${STRONG_FINISH_GAMES} so far`);
    }
  });
  const wishes = goals.pledge.wishes.map((wish) => {
    let chance = wish.chance;
    let note = '';
    if (wish.kind === 'wins') {
      chance = chanceToReach(wish.target, won, leftChances);
      note = need(wish.target, won, left.length);
    } else if (wish.kind === 'districtWins') {
      const dg = games.filter((g) => g.isDistrict);
      const dWon = results.filter((r) => r.isDistrict && r.won).length;
      chance = chanceToReach(wish.target, dWon, dg.filter((g) => !playedIds.has(g.gameId)).map((g) => g.chance));
      note = need(wish.target, dWon, dg.filter((g) => !playedIds.has(g.gameId)).length);
    } else if (wish.kind === 'lastFiveWins') {
      chance = chanceToReach(wish.target, lastWon(5), lastLeft(5));
      note = `${lastWon(5)} of the last 5 so far`;
    } else if (wish.kind === 'game') {
      const g = games.find((x) => x.gameId === wish.gameId);
      const r = results.find((x) => x.gameId === wish.gameId);
      chance = r ? (r.won ? 1 : 0) : (g?.chance ?? wish.chance);
      note = r ? (r.won ? 'Won' : 'Lost') : `Week ${g?.week ?? ''}`;
    } else {
      note = 'Decided in the postseason';
    }
    return entry(wish.label, chance, note, { reward: wish.reward, wishId: wish.id });
  });
  return { admin, wishes };
}

/** The "smaller wish" answer: win wishes that are Behind are eased from the games left, the rest stay as they are. */
export function easeBehindWishes(w: PreseasonWorld, goals: SeasonGoals): Wish[] {
  const games = userGoalGames(w);
  const results = userResults(w);
  const played = new Set(results.map((r) => r.gameId));
  const won = results.filter((r) => r.won).length;
  const leftChances = games.filter((g) => !played.has(g.gameId)).map((g) => g.chance);
  return goals.pledge.wishes.map((wish) => (wish.kind === 'wins' && goalStatus(chanceToReach(wish.target, won, leftChances)) !== 'On track' ? easeWish(wish, won, leftChances) : wish));
}

/** The pre-season steps in the game, by number (1 preview, 2 captains, 3 goals, 4 games, 5 sponsors). */
export const PRESEASON_STEPS = [1, 2, 3, 4, 5];
export const PRESEASON_FIRST_WEEK = 3;
export const PRESEASON_LAST_WEEK = FIRST_NON_DISTRICT_WEEK - 1;
/** The steps this season has: a career's first season has no preview (no one has left, no one is new). */
export const stepsFor = (firstSeason: boolean) => PRESEASON_STEPS.filter((id) => !(firstSeason && id === 1));
