import { ScheduledGame, Team } from '../types/game';
import { simulateMacroMatch, rollGameInjuries } from './macroSim';
import { LAST_REGULAR_SEASON_WEEK } from './scheduleEngine';
import { LeagueStructure, playoffRoundCount } from './league';

// ---------------------------------------------------------------------------
// Playoff brackets: their shape, round names, seeding helpers, and playing them round by round. The brackets
// themselves are built by classSeason.ts from each class's rules.
// ---------------------------------------------------------------------------

export type PlayoffRound =
  | 'BI_DISTRICT'
  | 'AREA'
  | 'REGIONAL_SEMIFINAL'
  | 'REGIONAL_FINAL'
  | 'STATE_SEMIFINAL'
  | 'STATE_FINAL';

/** Round names for a bracket without its own (each class's bracket carries its own names). */
export const ROUND_LABELS: Record<PlayoffRound, string> = {
  BI_DISTRICT: 'Bi-District',
  AREA: 'Area',
  REGIONAL_SEMIFINAL: 'Regional Semifinal',
  REGIONAL_FINAL: 'Regional Final',
  STATE_SEMIFINAL: 'State Semifinal',
  STATE_FINAL: 'State Championship'
};

/** One line on what each round is (the schedule shows it for weeks without the user's game). */
export const ROUND_DESCRIPTIONS: Record<PlayoffRound, string> = {
  BI_DISTRICT: 'Opening round: the top four in each district face the paired district',
  AREA: 'Bi-District winners meet',
  REGIONAL_SEMIFINAL: 'Final four in each region',
  REGIONAL_FINAL: 'The winner is region champion',
  STATE_SEMIFINAL: 'Region champions meet for a spot in the title game',
  STATE_FINAL: 'The title game at AT&T Stadium in Arlington'
};

export interface BracketNode {
  matchupId: string;
  round: PlayoffRound;
  region?: string; // set while the game is inside a region bracket
  team1: Team; // higher seed / host
  team2: Team;
  team1Score?: number;
  team2Score?: number;
  winnerTeamId?: string;
  isBye?: boolean; // the paired district had no qualifier: team1 advances without playing (team2 repeats team1)
  // The game's place in its round's full bracket (0-based); the next round pairs slots 2k and 2k + 1. Missing in
  // older saves and the fixed-format brackets, whose rounds are complete: the node's index is its slot.
  slot?: number;
}

export interface PlayoffDivision {
  name: string; // "Division 1", "Division 2", or "State" when divisions are not split
  rounds: BracketNode[][];
  championTeamId?: string;
}

export interface PlayoffBracketState {
  isPlayoffsActive: boolean;
  roundNames: PlayoffRound[];
  currentRoundIndex: number;
  firstWeek?: number; // the week of the first round (missing in older saves: week 18)
  divisions: PlayoffDivision[];
  championshipTitle?: string;
  championshipVenue?: string;
  // The real round names, one per round (per-class brackets); older saves and the fixed formats use the state's
  // roundLabels by PlayoffRound (see bracketRoundLabel)
  roundLabels?: string[];
}

/** A round's display name: the bracket's own round names when it has them, else the state's label for the round. */
export function bracketRoundLabel(bracket: Pick<PlayoffBracketState, 'roundNames' | 'roundLabels'>, roundIndex: number, labels: Record<PlayoffRound, string>): string {
  const own = bracket.roundLabels?.[roundIndex];
  if (own) return own;
  const round = bracket.roundNames[roundIndex];
  return round ? labels[round] : '';
}

/** Plays one bracket game: the home team is team1 (default: the macro engine, with game injuries). */
export type PlayoffGameSim = (node: BracketNode, week: number) => { homeScore: number; awayScore: number };

const macroPlayoffGame: PlayoffGameSim = (node, week) => {
  const res = simulateMacroMatch(`po_${node.matchupId}`, week, node.team1, node.team2, 'CLEAR');
  rollGameInjuries(node.team1, week);
  rollGameInjuries(node.team2, week);
  return res;
};

/** The rounds a league's playoffs will have (before the bracket exists): a single bracket of its round count. */
export const leagueRoundNames = (league: LeagueStructure): PlayoffRound[] => bracketRoundNames(playoffRoundCount(league));

/** A single statewide bracket's rounds: up to five use the region slots and the final; six add a state semifinal (Ohio). */
export const bracketRoundNames = (rounds: number): PlayoffRound[] => (rounds <= 0 ? [] : rounds <= 5 ? roundNamesFor(rounds - 1, 1) : roundNamesFor(rounds - 2, 2));

/** Round names: region rounds count up from Bi-District, state rounds count down to the final. */
export function roundNamesFor(regionRounds: number, stateRounds: number): PlayoffRound[] {
  const region: PlayoffRound[][] = [[], ['REGIONAL_FINAL'], ['BI_DISTRICT', 'REGIONAL_FINAL'], ['BI_DISTRICT', 'AREA', 'REGIONAL_FINAL'],
    ['BI_DISTRICT', 'AREA', 'REGIONAL_SEMIFINAL', 'REGIONAL_FINAL']];
  const state: PlayoffRound[][] = [[], ['STATE_FINAL'], ['STATE_SEMIFINAL', 'STATE_FINAL']];
  const names = [...region[regionRounds], ...state[stateRounds]];
  if (stateRounds === 0) names[names.length - 1] = 'STATE_FINAL';
  return names;
}

/** The week a bracket's round is played; and the round played in a week (-1 before the first, e.g. an open week). */
export const bracketRoundWeek = (bracket: PlayoffBracketState, roundIndex: number) => (bracket.firstWeek ?? LAST_REGULAR_SEASON_WEEK + 1) + roundIndex;
export const bracketRoundForWeek = (bracket: PlayoffBracketState, week: number) => week - (bracket.firstWeek ?? LAST_REGULAR_SEASON_WEEK + 1);

/**
 * Power ratings in the GHSA style: a team's win % x its opponents' win % x its opponents' opponents' win %
 * (regular-season games), a strength-of-schedule measure like the NCAA's RPI.
 */
export function powerRatings(teams: Team[], schedule: ScheduledGame[]): Map<string, number> {
  const opponents = new Map<string, string[]>();
  schedule
    .filter((g) => g.homeScore !== undefined)
    .forEach((g) => {
      opponents.set(g.homeTeamId, [...(opponents.get(g.homeTeamId) ?? []), g.awayTeamId]);
      opponents.set(g.awayTeamId, [...(opponents.get(g.awayTeamId) ?? []), g.homeTeamId]);
    });
  const byId = new Map(teams.map((t) => [t.id, t]));
  const winPct = (id: string) => {
    const t = byId.get(id);
    const games = t ? t.record.wins + t.record.losses : 0;
    return games ? t!.record.wins / games : 0;
  };
  const average = (values: number[]) => (values.length ? values.reduce((s, v) => s + v, 0) / values.length : 0);
  // Opponents outside the list (an out-of-state game) don't count toward the strength of schedule
  const known = (id: string) => (opponents.get(id) ?? []).filter((o) => byId.has(o));
  const opponentsWinPct = (id: string) => average(known(id).map(winPct));
  return new Map(teams.map((t) => [t.id, winPct(t.id) * opponentsWinPct(t.id) * average(known(t.id).map(opponentsWinPct))]));
}

/** Standard bracket order for seeds 1..n: adjacent pairs meet, and the top seeds can only meet late. */
export function seedOrder(n: number): number[] {
  let order = [1];
  while (order.length < n) {
    const size = order.length * 2;
    order = order.flatMap((s) => [s, size + 1 - s]);
  }
  return order;
}

export function currentRound(bracketState: PlayoffBracketState): PlayoffRound {
  return bracketState.roundNames[bracketState.currentRoundIndex];
}

/** The user's game in the current round, if they are still alive. */
export function findUserNode(bracketState: PlayoffBracketState, userTeamId: string): { division: PlayoffDivision; node: BracketNode } | undefined {
  for (const division of bracketState.divisions) {
    const node = division.rounds[bracketState.currentRoundIndex]?.find((n) => n.team1.id === userTeamId || n.team2.id === userTeamId);
    if (node) return { division, node };
  }
  return undefined;
}

/** Which division the user's team entered (undefined if it did not qualify). */
export function userDivisionIndex(bracketState: PlayoffBracketState, userTeamId: string): number | undefined {
  const index = bracketState.divisions.findIndex((d) => d.rounds[0].some((n) => n.team1.id === userTeamId || n.team2.id === userTeamId));
  return index >= 0 ? index : undefined;
}

/**
 * Points the bracket at the league's team objects (a loaded save stores separate copies), so injuries
 * and eligibility from the league carry into simulated playoff games and back.
 */
/**
 * A bracket for saving: each game names its teams by id only (relinkBracketTeams restores them on load). A full
 * team copy in every game would repeat each team once per round it plays.
 */
export function compactBracket(bracketState: PlayoffBracketState): PlayoffBracketState {
  const stub = (team: Team) => ({ id: team.id }) as Team;
  return {
    ...bracketState,
    divisions: bracketState.divisions.map((d) => ({ ...d, rounds: d.rounds.map((round) => round.map((n) => ({ ...n, team1: stub(n.team1), team2: stub(n.team2) }))) }))
  };
}

export function relinkBracketTeams(bracketState: PlayoffBracketState, teams: Team[]): PlayoffBracketState {
  const byId = new Map(teams.map((t) => [t.id, t]));
  bracketState.divisions.forEach((d) =>
    d.rounds.forEach((round) =>
      round.forEach((n) => {
        n.team1 = byId.get(n.team1.id) ?? n.team1;
        n.team2 = byId.get(n.team2.id) ?? n.team2;
      })
    )
  );
  return bracketState;
}

/** Records the user's live result (team1 is the home team) on their node in the current round. */
export function recordPlayoffResult(
  bracketState: PlayoffBracketState,
  userTeamId: string,
  score: { homeScore: number; awayScore: number }
): PlayoffBracketState {
  const found = findUserNode(bracketState, userTeamId);
  if (found && !found.node.winnerTeamId) {
    found.node.team1Score = score.homeScore;
    found.node.team2Score = score.awayScore;
    found.node.winnerTeamId = score.homeScore > score.awayScore ? found.node.team1.id : found.node.team2.id;
  }
  return { ...bracketState };
}

/**
 * Resolves every undecided game in the current round across all divisions (including the user's, if it
 * was not played live), then seeds the next round from adjacent winners or crowns each division's champion.
 */
export function advancePlayoffRound(bracketState: PlayoffBracketState, play: PlayoffGameSim = macroPlayoffGame): PlayoffBracketState {
  if (!bracketState.isPlayoffsActive) return bracketState;
  const roundIndex = bracketState.currentRoundIndex;
  const isFinalRound = roundIndex === bracketState.roundNames.length - 1;
  const nextRound = bracketState.roundNames[roundIndex + 1];

  for (const division of bracketState.divisions) {
    const nodes = division.rounds[roundIndex] ?? [];
    nodes.forEach((node) => {
      if (node.winnerTeamId) return;
      const res = play(node, bracketRoundWeek(bracketState, roundIndex));
      node.team1Score = res.homeScore;
      node.team2Score = res.awayScore;
      node.winnerTeamId = res.homeScore > res.awayScore ? node.team1.id : node.team2.id;
    });
    const winnerOf = (n: BracketNode) => (n.winnerTeamId === n.team1.id ? n.team1 : n.team2);

    if (isFinalRound) {
      if (nodes[0]) division.championTeamId = winnerOf(nodes[0]).id;
    } else if (nodes.every((n) => n.slot === undefined)) {
      // Complete rounds (the fixed formats and older saves): adjacent games feed the next one
      const winners = nodes.map(winnerOf);
      division.rounds[roundIndex + 1] = Array.from({ length: winners.length / 2 }, (_, i) => {
        const left = nodes[i * 2];
        const sameRegion = left.region !== undefined && left.region === nodes[i * 2 + 1].region;
        return {
          matchupId: `${division.name.replace(/\s+/g, '').toLowerCase()}_${nextRound}_${i + 1}`,
          round: nextRound,
          ...(sameRegion && { region: left.region }),
          team1: winners[i * 2],
          team2: winners[i * 2 + 1]
        };
      });
    } else {
      // Slotted rounds (per-class brackets): slots 2k and 2k + 1 meet in slot k; a lone winner has a bye
      const bySlot = new Map(nodes.map((n, i) => [n.slot ?? i, n]));
      const lastSlot = Math.max(-1, ...bySlot.keys());
      const next: BracketNode[] = [];
      for (let k = 0; 2 * k <= lastSlot; k++) {
        const left = bySlot.get(2 * k);
        const right = bySlot.get(2 * k + 1);
        if (!left && !right) continue;
        const matchupId = `${division.name.replace(/\s+/g, '').toLowerCase()}_${nextRound}_${k + 1}`;
        if (left && right) {
          const sameRegion = left.region !== undefined && left.region === right.region;
          next.push({ matchupId, round: nextRound, ...(sameRegion && { region: left.region }), team1: winnerOf(left), team2: winnerOf(right), slot: k });
        } else {
          const only = (left ?? right)!;
          const team = winnerOf(only);
          next.push({ matchupId, round: nextRound, ...(only.region !== undefined && { region: only.region }), team1: team, team2: team, isBye: true, winnerTeamId: team.id, slot: k });
        }
      }
      division.rounds[roundIndex + 1] = next;
    }
  }

  if (isFinalRound) bracketState.isPlayoffsActive = false;
  else bracketState.currentRoundIndex = roundIndex + 1;
  return { ...bracketState };
}
