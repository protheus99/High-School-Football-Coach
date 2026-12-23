import type { ScheduledGame, Team } from '../types/game';
import { teamStarterRating } from './macroSim';
import { FIRST_NON_DISTRICT_WEEK } from './scheduleEngine';
import { rivalryFor } from './rivalryEngine';
import { expectedWins, gameFee, winChance } from './seasonGoals';
import { userGoalGames, type PreseasonWorld } from './preseason';

// ---------------------------------------------------------------------------
// Choosing non-district games (pre-season step 4). Weeks 8, 9 and 10 can be changed where the coach's game is a
// non-district, non-rival game. A change swaps two games in the same week: the coach U plays A and the chosen school B
// plays C; afterwards U plays B and A plays C, so nobody is left without a game. A school only plays a fair game (the
// coach's win chance between 15% and 85%), and the three picks together may make the schedule at most 0.5 expected wins
// easier than the one the coach was dealt. The stronger school pays a game fee by the coach's win chance (seasonGoals).
// ---------------------------------------------------------------------------

export const SLOT_WEEKS = [FIRST_NON_DISTRICT_WEEK, FIRST_NON_DISTRICT_WEEK + 1, FIRST_NON_DISTRICT_WEEK + 2];
export const FAIR_MIN = 0.15;
export const FAIR_MAX = 0.85;
export const EASE_LIMIT = 0.5;

export type Strength = 'Much stronger' | 'Stronger' | 'Even' | 'Weaker' | 'Much weaker';
/** How the opponent compares with the coach's team, from its rating gap (their rating minus the coach's). */
export function strengthLabel(theirMinusMine: number): Strength {
  if (theirMinusMine >= 4) return 'Much stronger';
  if (theirMinusMine >= 1.5) return 'Stronger';
  if (theirMinusMine > -1.5) return 'Even';
  if (theirMinusMine > -4) return 'Weaker';
  return 'Much weaker';
}

/** The games a swap replaced and put in, so a pick can be taken back. */
export interface SwapRecord {
  week: number;
  oldGames: ScheduledGame[];
  newGames: ScheduledGame[];
  /** The chance the dealt game had, for the ease limit. */
  dealtChance: number;
}

export interface Candidate {
  team: Team;
  rating: number;
  chance: number;
  fee: number;
  /** The coach's expected wins over the whole schedule after this change, and the displaced school. */
  expectedAfter: number;
  displaced: { opponent: Team; partner: Team };
}
export interface Declined {
  team: Team;
  reason: string;
}

const teamsById = (w: PreseasonWorld) => new Map([...w.leagueTeams, ...w.nationalLeagues.flatMap((l) => l.teams)].map((t) => [t.id, t]));
const allGames = (w: PreseasonWorld) => {
  const seen = new Set<string>();
  return [...w.seasonSchedule, ...w.interstateGames, ...w.nationalLeagues.flatMap((l) => l.schedule)].filter((g) => (seen.has(g.gameId) ? false : (seen.add(g.gameId), true)));
};
const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const gameOf = (games: ScheduledGame[], week: number, teamId: string) => games.find((g) => g.week === week && (g.homeTeamId === teamId || g.awayTeamId === teamId));
const other = (g: ScheduledGame, id: string) => (g.homeTeamId === id ? g.awayTeamId : g.homeTeamId);

/** The weeks the coach can change: a non-district game that is not a locked rival game. */
export function changeableWeeks(w: PreseasonWorld): number[] {
  const games = allGames(w);
  const teams = teamsById(w);
  const user = teams.get(w.userTeamId);
  return SLOT_WEEKS.filter((week) => {
    const g = gameOf(games, week, w.userTeamId);
    if (!g || g.isDistrictGame) return false;
    const opp = teams.get(other(g, w.userTeamId));
    return !(week > FIRST_NON_DISTRICT_WEEK && user && opp && rivalryFor(user, opp));
  });
}

/** Expected wins of the whole regular season as it stands. */
export const scheduleExpectedWins = (w: PreseasonWorld) => expectedWins(userGoalGames(w).map((g) => g.chance));

const swapGames = (w: PreseasonWorld, week: number, candidate: Team) => {
  const games = allGames(w);
  const teams = teamsById(w);
  const uGame = gameOf(games, week, w.userTeamId)!;
  const a = teams.get(other(uGame, w.userTeamId))!;
  const bGame = gameOf(games, week, candidate.id)!;
  const c = teams.get(other(bGame, candidate.id))!;
  const userHome = uGame.homeTeamId === w.userTeamId;
  const bHome = bGame.homeTeamId === candidate.id;
  const make = (home: string, away: string): ScheduledGame => ({ gameId: `y${uGame.gameId.match(/^y(\d+)/)?.[1] ?? ''}_w${week}_${home}_${away}`, week, homeTeamId: home, awayTeamId: away, isDistrictGame: false });
  const newU = userHome ? make(w.userTeamId, candidate.id) : make(candidate.id, w.userTeamId);
  const newA = bHome ? make(a.id, c.id) : make(c.id, a.id);
  return { uGame, bGame, a, c, newU, newA };
};

/** The schools that would play the coach in `week`, with what each changes, and those that would not (with the reason). */
export function candidatesFor(w: PreseasonWorld, week: number): { will: Candidate[]; wont: Declined[] } {
  const teams = teamsById(w);
  const user = teams.get(w.userTeamId);
  const games = allGames(w);
  const will: Candidate[] = [];
  const wont: Declined[] = [];
  if (!user || !changeableWeeks(w).includes(week)) return { will, wont };
  const uGame = gameOf(games, week, w.userTeamId)!;
  const a = teams.get(other(uGame, w.userTeamId))!;
  const met = new Set(games.map((g) => pairKey(g.homeTeamId, g.awayTeamId)));
  const userHome = uGame.homeTeamId === w.userTeamId;
  const mine = teamStarterRating(user);
  const base = scheduleExpectedWins(w);
  const dealtChance = winChance(mine - teamStarterRating(a), userHome);
  const pool = week === FIRST_NON_DISTRICT_WEEK ? w.nationalLeagues.flatMap((l) => l.teams) : w.leagueTeams.filter((t) => t.id !== w.userTeamId);
  for (const b of pool) {
    if (b.id === a.id || b.id === w.userTeamId) continue;
    const bGame = gameOf(games, week, b.id);
    const decline = (reason: string) => wont.push({ team: b, reason });
    if (!bGame) continue; // idle that week: no partner to give the other team
    if (bGame.isDistrictGame) {
      decline('Its date is taken by a district game');
      continue;
    }
    const c = teams.get(other(bGame, b.id));
    if (!c || c.id === w.userTeamId) continue;
    if (c.id === a.id) continue;
    if (week > FIRST_NON_DISTRICT_WEEK && rivalryFor(b, c)) {
      decline('It is booked for its own rival game');
      continue;
    }
    if (met.has(pairKey(w.userTeamId, b.id))) {
      decline('You already play them this season');
      continue;
    }
    if (met.has(pairKey(a.id, c.id)) || (week === FIRST_NON_DISTRICT_WEEK && (a.state ?? '') === (c.state ?? ''))) {
      decline('The swap would break another schedule');
      continue;
    }
    if (week > FIRST_NON_DISTRICT_WEEK && (a.state !== user.state || !w.leagueTeams.some((t) => t.id === a.id))) continue; // the displaced school must be in your league
    const rating = teamStarterRating(b);
    const chance = winChance(mine - rating, userHome);
    if (chance < FAIR_MIN || chance > FAIR_MAX) {
      decline(chance > FAIR_MAX ? 'They will not travel for a mismatch' : 'They want a game that counts');
      continue;
    }
    will.push({ team: b, rating, chance, fee: gameFee(chance), expectedAfter: base - dealtChance + chance, displaced: { opponent: a, partner: c } });
  }
  return { will: will.sort((x, y) => x.chance - y.chance), wont };
}

/** How much easier than dealt the schedule is, in expected wins, given the games that were swapped. */
export const easeSoFar = (w: PreseasonWorld, swaps: SwapRecord[]) =>
  swaps.reduce((sum, s) => {
    const now = userGoalGames(w).find((g) => g.week === s.week);
    return sum + ((now?.chance ?? s.dealtChance) - s.dealtChance);
  }, 0);

/** Replaces a game with another in every list that holds it (changes the lists in place: the games are shared). */
function replaceEverywhere(lists: ScheduledGame[][], oldId: string, replacement: ScheduledGame) {
  lists.forEach((list) => {
    const i = list.findIndex((g) => g.gameId === oldId);
    if (i >= 0) list[i] = replacement;
  });
}

const listsOf = (w: PreseasonWorld) => [w.seasonSchedule, w.interstateGames, ...w.nationalLeagues.map((l) => l.schedule)];

/** Books the school in `week` (changing the schedule in place) and returns what was swapped, so it can be undone. */
export function applySwap(w: PreseasonWorld, week: number, candidate: Team): SwapRecord {
  const { uGame, bGame, newU, newA } = swapGames(w, week, candidate);
  const user = teamsById(w).get(w.userTeamId)!;
  const dealtChance = winChance(teamStarterRating(user) - teamStarterRating(teamsById(w).get(other(uGame, w.userTeamId))!), uGame.homeTeamId === w.userTeamId);
  const lists = listsOf(w);
  replaceEverywhere(lists, uGame.gameId, newU);
  replaceEverywhere(lists, bGame.gameId, newA);
  return { week, oldGames: [{ ...uGame }, { ...bGame }], newGames: [newU, newA], dealtChance };
}

/** Takes a pick back: the original two games return. */
export function undoSwap(w: PreseasonWorld, swap: SwapRecord) {
  const lists = listsOf(w);
  replaceEverywhere(lists, swap.newGames[0].gameId, swap.oldGames[0]);
  replaceEverywhere(lists, swap.newGames[1].gameId, swap.oldGames[1]);
}

/** The fees the coach's non-district games in weeks 8 to 10 pay, by game (the stronger school pays, win or lose). */
export function feesFor(w: PreseasonWorld): Record<string, number> {
  const out: Record<string, number> = {};
  userGoalGames(w)
    .filter((g) => !g.isDistrict && SLOT_WEEKS.includes(g.week))
    .slice(0, 3)
    .forEach((g) => {
      const fee = gameFee(g.chance);
      if (fee > 0) out[g.gameId] = fee;
    });
  return out;
}

/** Puts a taken-back pick in again. */
export function redoSwap(w: PreseasonWorld, swap: SwapRecord) {
  const lists = listsOf(w);
  replaceEverywhere(lists, swap.oldGames[0].gameId, swap.newGames[0]);
  replaceEverywhere(lists, swap.oldGames[1].gameId, swap.newGames[1]);
}

/** Whether booking `candidate` keeps the schedule within the ease limit, given the other picks. */
export const withinEaseLimit = (w: PreseasonWorld, others: SwapRecord[], dealtChance: number, candidate: Pick<Candidate, 'chance'>) => easeSoFar(w, others) + (candidate.chance - dealtChance) <= EASE_LIMIT + 1e-9;
