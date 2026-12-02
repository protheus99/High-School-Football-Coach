import { ScheduledGame, Team } from '../types/game';

// Season calendar: Pre Season (weeks 1-4, feeder signing day in week 2), Training Camp (5-7, depth chart set
// in week 7), non-district games (8-10), the district round robin (11-17), one week per playoff round (six
// for Texas 6A), the banquet week (post season) and four off-season weeks (feeder program events)
export const PRESEASON_WEEKS = 4;
export const FEEDER_SIGNING_WEEK = 2; // the last week prospects can be won over; they pick a school as it ends
export const FIRST_TRAINING_CAMP_WEEK = 5;
export const LAST_TRAINING_CAMP_WEEK = 7; // depth chart selection closes camp
export const FIRST_NON_DISTRICT_WEEK = 8;
export const FIRST_DISTRICT_WEEK = 11;
export const LAST_REGULAR_SEASON_WEEK = 17;
export const OFF_SEASON_WEEKS = 4;
// Every state shares one calendar and plays its title game in the same week (week 23). Texas's six playoff
// rounds start in week 18; a five-round state starts a week later and has an open week 18.
export const MAX_PLAYOFF_ROUNDS = 6;
export const STATE_FINAL_WEEK = LAST_REGULAR_SEASON_WEEK + MAX_PLAYOFF_ROUNDS;
export const firstPlayoffWeek = (rounds: number) => STATE_FINAL_WEEK - rounds + 1;
/** Weeks in a year of the game: the season, the banquet week and the off season. */
const YEAR_WEEKS = STATE_FINAL_WEEK + 1 + OFF_SEASON_WEEKS;

/** Weeks until registrations close (pre season week 2 of the class's year): 0 is this week. */
export function weeksUntilRegistrationsClose(currentYear: number, currentWeek: number, classYear: number): number {
  if (currentYear >= classYear && currentWeek <= FEEDER_SIGNING_WEEK) return FEEDER_SIGNING_WEEK - currentWeek;
  const yearsAhead = Math.max(1, classYear - currentYear);
  return YEAR_WEEKS - currentWeek + (yearsAhead - 1) * YEAR_WEEKS + FEEDER_SIGNING_WEEK;
}
const DISTRICT_POINT_DIFFERENTIAL_CAP = 17;

export type SeasonPhase = 'SPRING_EVALUATION' | 'SUMMER_CAMP' | 'NON_DISTRICT' | 'DISTRICT_PLAY' | 'STATE_PLAYOFFS' | 'POST_SEASON' | 'OFF_SEASON';

/** What each part of the calendar is called on screen. */
export const SEASON_PHASE_LABELS: Record<SeasonPhase, string> = {
  SPRING_EVALUATION: 'Pre Season',
  SUMMER_CAMP: 'Training Camp',
  NON_DISTRICT: 'Regular Season Non District',
  DISTRICT_PLAY: 'Regular Season District',
  STATE_PLAYOFFS: 'Playoffs',
  POST_SEASON: 'Post Season',
  OFF_SEASON: 'Off Season'
};

export function getSeasonPhase(week: number): SeasonPhase {
  if (week <= PRESEASON_WEEKS) return 'SPRING_EVALUATION';
  if (week <= LAST_TRAINING_CAMP_WEEK) return 'SUMMER_CAMP';
  if (week < FIRST_DISTRICT_WEEK) return 'NON_DISTRICT';
  if (week <= LAST_REGULAR_SEASON_WEEK) return 'DISTRICT_PLAY';
  if (week <= STATE_FINAL_WEEK) return 'STATE_PLAYOFFS'; // including a five-round state's open week
  if (week === STATE_FINAL_WEEK + 1) return 'POST_SEASON'; // the banquet and signing day
  return 'OFF_SEASON';
}

/** Circle-method round robin: every team plays every other team once (n - 1 rounds for even n). */
export function roundRobinRounds(teamIds: string[]): [string, string][][] {
  const ids = teamIds.length % 2 === 0 ? [...teamIds] : [...teamIds, 'BYE'];
  const rounds: [string, string][][] = [];
  for (let r = 0; r < ids.length - 1; r++) {
    const pairs: [string, string][] = [];
    for (let i = 0; i < ids.length / 2; i++) {
      const a = ids[i];
      const b = ids[ids.length - 1 - i];
      if (a !== 'BYE' && b !== 'BYE') {
        // Fixed team alternates by round; other slots alternate by position (3-4 home games each for 8 teams)
        const firstIsHome = i === 0 ? r % 2 === 0 : i % 2 === 1;
        pairs.push(firstIsHome ? [a, b] : [b, a]);
      }
    }
    rounds.push(pairs);
    ids.splice(1, 0, ids.pop()!); // rotate everyone except the first team
  }
  return rounds;
}

/**
 * A district's round robin with its locked rival games all in the last round (null when it has none): the teams are
 * seated so the circle method's first round holds every locked pair, and that round moves to the end. A big district's
 * partial round robin keeps it as its last of `weeks` rounds. The season itself is booked by classSeason.ts.
 */
export function lockedRoundRobin(ids: string[], locked: [string, string][], weeks: number): { ids: string[]; rounds: [string, string][][] } | null {
  const mine = locked.filter(([a, b]) => ids.includes(a) && ids.includes(b));
  if (mine.length === 0) return null;
  // The first round pairs seat i with seat m-1-i (m counts the bye seat an odd district adds at the end, which
  // takes seat 0's partner), so locked pairs take the seats from 1 (odd) or 0 (even) inward
  const m = ids.length + (ids.length % 2);
  const start = ids.length % 2;
  const seats: (string | undefined)[] = Array.from({ length: ids.length });
  mine.forEach(([a, b], j) => {
    seats[start + j] = a;
    seats[m - 1 - start - j] = b;
  });
  const rest = ids.filter((id) => !mine.some(([a, b]) => a === id || b === id));
  const ordered = seats.map((id) => id ?? rest.shift()!);
  const all = roundRobinRounds(ordered);
  return { ids: ordered, rounds: [...all.slice(1, Math.max(1, Math.min(all.length, weeks))), all[0]] };
}

export function getTeamGameForWeek(schedule: ScheduledGame[], week: number, teamId: string): ScheduledGame | undefined {
  return schedule.find((g) => g.week === week && (g.homeTeamId === teamId || g.awayTeamId === teamId));
}

/** Records a final score on both teams: overall record and, for district games, the standings fields. */
export function applyGameResult(home: Team, away: Team, homeScore: number, awayScore: number, isDistrictGame: boolean): void {
  const margin = homeScore - awayScore;
  const capped = Math.max(-DISTRICT_POINT_DIFFERENTIAL_CAP, Math.min(DISTRICT_POINT_DIFFERENTIAL_CAP, margin));

  const apply = (team: Team, opponent: Team, pointsFor: number, pointsAgainst: number, cappedMargin: number) => {
    const won = pointsFor > pointsAgainst;
    team.record.wins += won ? 1 : 0;
    team.record.losses += won ? 0 : 1;
    team.record.pointsFor += pointsFor;
    team.record.pointsAgainst += pointsAgainst;

    if (isDistrictGame) {
      team.record.districtWins += won ? 1 : 0;
      team.record.districtLosses += won ? 0 : 1;
      team.record.districtPointDifferential += cappedMargin;
      team.record.headToHeadHistory[opponent.id] = {
        opponentTeamId: opponent.id,
        won,
        pointsFor,
        pointsAgainst,
        pointDifferentialCapped: cappedMargin
      };
    }
  };

  apply(home, away, homeScore, awayScore, capped);
  apply(away, home, awayScore, homeScore, -capped);
}

/**
 * State association forfeit (design spec 12.2): the team's most recent district win becomes a
 * 1-0 forfeit loss, reversing both teams' records and the head-to-head entry. Returns the game, if any.
 */
export function forfeitMostRecentDistrictWin(schedule: ScheduledGame[], teams: Team[], teamId: string): ScheduledGame | undefined {
  const won = (g: ScheduledGame) =>
    g.homeScore !== undefined && g.awayScore !== undefined &&
    (g.homeTeamId === teamId ? g.homeScore > g.awayScore : g.awayScore > g.homeScore);
  const game = schedule
    .filter((g) => g.isDistrictGame && !g.forfeitedByTeamId && (g.homeTeamId === teamId || g.awayTeamId === teamId) && won(g))
    .sort((a, b) => b.week - a.week)[0];
  if (!game) return undefined;

  const team = teams.find((t) => t.id === teamId);
  const opponentId = game.homeTeamId === teamId ? game.awayTeamId : game.homeTeamId;
  const opponent = teams.find((t) => t.id === opponentId);
  if (!team || !opponent) return undefined;

  const teamScore = game.homeTeamId === teamId ? game.homeScore! : game.awayScore!;
  const opponentScore = game.homeTeamId === teamId ? game.awayScore! : game.homeScore!;
  const oldCapped = Math.max(-DISTRICT_POINT_DIFFERENTIAL_CAP, Math.min(DISTRICT_POINT_DIFFERENTIAL_CAP, teamScore - opponentScore));

  team.record.wins -= 1;
  team.record.losses += 1;
  team.record.districtWins -= 1;
  team.record.districtLosses += 1;
  team.record.districtPointDifferential += -1 - oldCapped;
  opponent.record.wins += 1;
  opponent.record.losses -= 1;
  opponent.record.districtWins += 1;
  opponent.record.districtLosses -= 1;
  opponent.record.districtPointDifferential += 1 + oldCapped;
  team.record.headToHeadHistory[opponentId] = { opponentTeamId: opponentId, won: false, pointsFor: 0, pointsAgainst: 1, pointDifferentialCapped: -1 };
  opponent.record.headToHeadHistory[teamId] = { opponentTeamId: teamId, won: true, pointsFor: 1, pointsAgainst: 0, pointDifferentialCapped: 1 };

  game.forfeitedByTeamId = teamId;
  return game;
}
