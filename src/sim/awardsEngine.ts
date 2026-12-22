import { Player, Position, Team } from '../types/game';
import type { PlayoffBracketState } from './playoffEngine';
import type { AwardEntry } from './almanac';
import { playoffRecord, recordText, playoffRecords } from './seasonRecord';
import { playerBio } from './playerBio';

// ---------------------------------------------------------------------------
// End-of-season honors for the state: Mr. Football, the Offensive and Defensive Players of the Year (three
// different players), Coach of the Year (the best season against expectations, playoffs included), the full
// All-State 1st Team, and the coach's own top performers with where they ranked at their position.
// ---------------------------------------------------------------------------

export interface AwardWinner {
  awardTitle: string;
  player: Player;
  teamId: string;
  teamName: string;
  teamRecord: string; // the full season, playoffs included
  statHeadline: string;
}

/** One line of a position's top five: what the All-State page lists when a spot is tapped. Kept small: it is saved. */
export interface AllStateContender {
  playerId: string;
  name: string; // "M. Baker"
  num: number;
  teamId: string;
  teamName: string;
  values: string[]; // one per ALL_STATE_COLUMNS of the position
}

export interface TopPerformer {
  player: Player;
  statHeadline: string;
  positionRank: number; // where he ranked among the state's players at his position
  allState: boolean;
}

export interface SeasonAwardsRecord {
  year: number;
  mrFootballStateMVP: AwardWinner;
  offensivePlayerOfTheYear: AwardWinner;
  defensivePlayerOfTheYear: AwardWinner;
  coachOfTheYear: { coachName: string; teamId: string; teamName: string; record: string; note: string };
  allStateOffense: AwardWinner[];
  allStateDefense: AwardWinner[];
  allStateFirstTeam: AwardWinner[]; // offense then defense
  allStateTop?: Partial<Record<Position, AllStateContender[]>>; // missing in a season decided before it was kept
  allAmerican?: AwardWinner[]; // the national team, offense then defense
  allAmericanTop?: Partial<Record<Position, AllStateContender[]>>;
  honors?: AwardEntry[]; // the class, district and national awards (honors.ts), as names
}

/** The All-State 1st Team's spots. */
export const ALL_STATE_OFFENSE: [Position, number][] = [['QB', 1], ['RB', 1], ['WR', 3], ['TE', 1], ['OT', 2], ['OG', 2], ['C', 1]];
export const ALL_STATE_DEFENSE: [Position, number][] = [['DE', 2], ['DT', 2], ['LB', 3], ['CB', 2], ['S', 2], ['K', 1], ['P', 1]];
const OFFENSE = new Set<Position>(['QB', 'RB', 'WR', 'TE']);
const DEFENSE = new Set<Position>(['DE', 'DT', 'LB', 'CB', 'S']);
// Linemen and punters have no box score: they're judged on their play (rating) and a little on the team's season
const NO_STATS = new Set<Position>(['OT', 'OG', 'C', 'P']);

/**
 * The big awards compare players across positions: each position's season score is scaled so a typical state
 * leader at QB lands level with a typical leading rusher, and a leading receiver or defender a little below. So
 * the best season wins: measured over 120 simulated state seasons (2026-10-14), Mr. Football went about 38% RB,
 * 33% QB, 15% WR and 13% defenders, and Defensive Player of the Year about 48% LB, 20% DE, 20% CB, 12% S.
 */
export const AWARD_WEIGHT: Partial<Record<Position, number>> = { RB: 1, QB: 1.07, WR: 1.2, TE: 2.6, LB: 1.3, DE: 1.9, CB: 2.1, S: 2.2 };
// Re-fitted 2026-12-21: the old weights (QB 1.35, WR 1.5, LB 1.1, DE 1.35, CB and S 1.8) were fitted to the engine of October.
// With today's stat lines Mr. Football went to a receiver 11 times in 12 seasons and Defensive Player to a corner 8 times in 12.
// Measured over 24 seasons (2026-12-21): Mr. Football about 45% RB, 30% WR, 15% QB, 10% others; Offensive POY split QB, WR and RB; Defensive POY over S, DE and CB.

interface Candidate {
  player: Player;
  team: Team;
  impact: number;
}

const playoffWins = (team: Team, bracket?: PlayoffBracketState | null) => playoffRecord(team.id, bracket);
const fullRecord = recordText;

/** How much a player did this season, on one scale across positions. */
export function seasonImpact(p: Player, teamWins: number): number {
  const s = p.stats;
  switch (p.position) {
    case 'QB':
      return s.passYards / 25 + s.passTDs * 4 - s.interceptionsThrown * 3 + s.rushYards / 10 + s.rushTDs * 6;
    case 'RB':
      return s.rushYards / 10 + s.rushTDs * 6 + s.receivingYards / 10 + s.receivingTDs * 6 - s.fumblesLost * 3;
    case 'WR':
    case 'TE':
      return s.receivingYards / 10 + s.receivingTDs * 6 + s.receptions * 0.5;
    case 'K':
      return s.fieldGoalsMade * 3 + (s.fieldGoalsAttempted > 0 ? (s.fieldGoalsMade / s.fieldGoalsAttempted) * 10 : 0);
    case 'OT':
    case 'OG':
    case 'C':
    case 'P':
      return p.overallRating + teamWins * 0.5;
    default:
      return s.tackles + s.tacklesForLoss * 2 + s.sacks * 4 + s.interceptionsCaught * 6;
  }
}

/** A player's line for the honors page: everything his season score counted ("1,556 rush · 312 rec · 18 TD"). */
export function statHeadline(p: Player): string {
  const s = p.stats;
  const n = (v: number) => v.toLocaleString('en-US');
  const line = (...parts: (string | false)[]) => parts.filter(Boolean).join(' · ');
  switch (p.position) {
    case 'QB':
      return line(`${n(s.passYards)} pass`, s.rushYards > 0 && `${n(s.rushYards)} rush`, `${s.passTDs + s.rushTDs} TD`, `${s.interceptionsThrown} INT`);
    case 'RB':
      return line(`${n(s.rushYards)} rush`, s.receivingYards > 0 && `${n(s.receivingYards)} rec`, `${s.rushTDs + s.receivingTDs} TD`);
    case 'WR':
    case 'TE':
      return line(`${n(s.receivingYards)} yds`, `${s.receptions} catches`, `${s.receivingTDs} TD`);
    case 'K':
      return `${s.fieldGoalsMade}/${s.fieldGoalsAttempted} FG`;
    case 'OT':
    case 'OG':
    case 'C':
    case 'P':
      return `${p.overallRating} OVR`;
    default:
      return line(s.tackles > 0 && `${s.tackles} tkl`, s.tacklesForLoss > 0 && `${s.tacklesForLoss} TFL`, s.sacks > 0 && `${s.sacks} sacks`, s.interceptionsCaught > 0 && `${s.interceptionsCaught} INT`) || `${p.overallRating} OVR`;
  }
}

const count = (v: number) => v.toLocaleString('en-US');
type Column = [label: string, value: (p: Player) => string];
const OVR: Column[] = [['OVR', (p) => `${p.overallRating}`]];
const CATCHES: Column[] = [['YDS', (p) => count(p.stats.receivingYards)], ['REC', (p) => `${p.stats.receptions}`], ['TD', (p) => `${p.stats.receivingTDs}`]];
const FRONT: Column[] = [['TKL', (p) => `${p.stats.tackles}`], ['TFL', (p) => `${p.stats.tacklesForLoss}`], ['SCK', (p) => `${p.stats.sacks}`]];
const BACK: Column[] = [['TKL', (p) => `${p.stats.tackles}`], ['INT', (p) => `${p.stats.interceptionsCaught}`], ['TFL', (p) => `${p.stats.tacklesForLoss}`]];

/** The stats a position's top five is listed by. Linemen and punters have no box score, so their rating. */
export const ALL_STATE_COLUMNS: Record<Position, Column[]> = {
  QB: [['YDS', (p) => count(p.stats.passYards)], ['TD', (p) => `${p.stats.passTDs + p.stats.rushTDs}`], ['INT', (p) => `${p.stats.interceptionsThrown}`]],
  RB: [['RUSH', (p) => count(p.stats.rushYards)], ['REC', (p) => count(p.stats.receivingYards)], ['TD', (p) => `${p.stats.rushTDs + p.stats.receivingTDs}`]],
  WR: CATCHES,
  TE: CATCHES,
  OT: OVR,
  OG: OVR,
  C: OVR,
  P: OVR,
  K: [['FG', (p) => `${p.stats.fieldGoalsMade}`], ['ATT', (p) => `${p.stats.fieldGoalsAttempted}`]],
  DE: FRONT,
  DT: FRONT,
  LB: FRONT,
  CB: BACK,
  S: BACK
};

const contender = ({ player, team }: Candidate): AllStateContender => ({
  playerId: player.id,
  name: `${player.firstName.charAt(0)}. ${player.lastName}`,
  num: playerBio(player).num,
  teamId: team.id,
  teamName: team.name,
  values: ALL_STATE_COLUMNS[player.position].map(([, value]) => value(player))
});

const winner = (c: Candidate, awardTitle: string, bracket?: PlayoffBracketState | null): AwardWinner => ({
  awardTitle,
  player: c.player,
  teamId: c.team.id,
  teamName: c.team.name,
  teamRecord: fullRecord(c.team, bracket),
  statHeadline: statHeadline(c.player)
});

/**
 * The season's honors across the state (call it once the state finals are played). Pass the bracket so
 * playoff wins count toward the records and Coach of the Year.
 */
export function calculateSeasonAwards(year: number, allTeams: Team[], bracket?: PlayoffBracketState | null): SeasonAwardsRecord {
  const teamWins = new Map(allTeams.map((t) => [t.id, t.record.wins + playoffWins(t, bracket).wins]));
  const candidates: Candidate[] = allTeams.flatMap((team) => team.roster.map((player) => ({ player, team, impact: seasonImpact(player, teamWins.get(team.id) ?? 0) })));
  const best = (filter: (c: Candidate) => boolean) => candidates.filter(filter).sort((a, b) => b.impact - a.impact || b.player.overallRating - a.player.overallRating);
  // The big awards weigh in the team's season a little, and scale each position (AWARD_WEIGHT): the MVP of a 14-win team over a similar line on a 4-win team
  const award = (c: Candidate) => c.impact * (AWARD_WEIGHT[c.player.position] ?? 1) * (1 + (teamWins.get(c.team.id) ?? 0) / 40);
  const ranked = (filter: (c: Candidate) => boolean) => candidates.filter(filter).sort((a, b) => award(b) - award(a));

  const mvp = ranked((c) => OFFENSE.has(c.player.position) || DEFENSE.has(c.player.position))[0];
  const opoy = ranked((c) => OFFENSE.has(c.player.position) && c !== mvp)[0];
  const dpoy = ranked((c) => DEFENSE.has(c.player.position) && c !== mvp)[0];

  const team = (spots: [Position, number][]) => spots.flatMap(([position, count]) => best((c) => c.player.position === position).slice(0, count).map((c) => winner(c, `All-State ${position}`, bracket)));
  const allStateOffense = team(ALL_STATE_OFFENSE);
  const allStateDefense = team(ALL_STATE_DEFENSE);

  const allStateTop = Object.fromEntries(
    [...ALL_STATE_OFFENSE, ...ALL_STATE_DEFENSE].map(([position]) => [position, best((c) => c.player.position === position).slice(0, 5).map(contender)])
  );

  // Coach of the Year: wins (playoffs included), a title, and how far the season beat the program's prestige
  const coachScore = (t: Team) => {
    const p = playoffWins(t, bracket);
    const games = t.record.wins + t.record.losses + p.wins + p.losses;
    const winPct = games > 0 ? (t.record.wins + p.wins) / games : 0;
    const expected = Math.max(0.1, Math.min(0.95, (t.prestige - 40) / 60));
    return t.record.wins + p.wins + (p.champion ? 5 : 0) + (winPct - expected) * 10;
  };
  const coachScores = new Map(allTeams.map((t) => [t, coachScore(t)])); // a whole state: score each program once
  const coachTeam = [...allTeams].sort((a, b) => coachScores.get(b)! - coachScores.get(a)!)[0];
  const coachPlayoffs = playoffWins(coachTeam, bracket);

  return {
    year,
    mrFootballStateMVP: winner(mvp, 'Mr. Football', bracket),
    offensivePlayerOfTheYear: winner(opoy, 'Offensive Player of the Year', bracket),
    defensivePlayerOfTheYear: winner(dpoy, 'Defensive Player of the Year', bracket),
    coachOfTheYear: {
      coachName: coachTeam.staff.headCoachName,
      teamId: coachTeam.id,
      teamName: coachTeam.name,
      record: fullRecord(coachTeam, bracket),
      note: coachPlayoffs.champion ? 'state champions' : coachPlayoffs.wins > 0 ? `${coachPlayoffs.wins} playoff win${coachPlayoffs.wins === 1 ? '' : 's'}` : ''
    },
    allStateOffense,
    allStateDefense,
    allStateFirstTeam: [...allStateOffense, ...allStateDefense],
    allStateTop
  };
}

/** The All-American team: the All-State spots and measure, over every team given (all leagues' title games counted). */
export function allAmericanTeam(allTeams: Team[], brackets: (PlayoffBracketState | null | undefined)[]): { team: AwardWinner[]; top: Partial<Record<Position, AllStateContender[]>> } {
  const merged = brackets.filter((b): b is PlayoffBracketState => !!b);
  const bracket = merged.length ? { ...merged[0], divisions: merged.flatMap((b) => b.divisions) } : null;
  const playoffs = playoffRecords(merged);
  const byPosition = new Map<Position, Candidate[]>();
  allTeams.forEach((team) => {
    const wins = team.record.wins + (playoffs.get(team.id)?.wins ?? 0);
    team.roster.forEach((player) => {
      const list = byPosition.get(player.position) ?? [];
      list.push({ player, team, impact: seasonImpact(player, wins) });
      byPosition.set(player.position, list);
    });
  });
  byPosition.forEach((list) => list.sort((a, b) => b.impact - a.impact || b.player.overallRating - a.player.overallRating));
  const spots = [...ALL_STATE_OFFENSE, ...ALL_STATE_DEFENSE];
  return {
    team: spots.flatMap(([position, count]) => (byPosition.get(position) ?? []).slice(0, count).map((c) => winner(c, `All-American ${position}`, bracket))),
    top: Object.fromEntries(spots.map(([position]) => [position, (byPosition.get(position) ?? []).slice(0, 5).map(contender)]))
  };
}

/** Everyone honored: the All-State and All-American teams and the major award winners (each once). */
export function honoredPlayers(awards: SeasonAwardsRecord): Player[] {
  const all = [awards.mrFootballStateMVP, awards.offensivePlayerOfTheYear, awards.defensivePlayerOfTheYear, ...awards.allStateFirstTeam, ...(awards.allAmerican ?? [])].map((w) => w.player);
  return [...new Set(all)];
}

/**
 * The coach's three best performers this season, with where each ranked among the state's players at his position
 * (statewide, by the same measure the honors use).
 */
export function topPerformers(team: Team, allTeams: Team[], awards: SeasonAwardsRecord, count = 3): TopPerformer[] {
  const honored = new Set(awards.allStateFirstTeam.map((w) => w.player.id));
  const winsOf = (t: Team) => t.record.wins;
  const mine = team.roster
    .filter((p) => !NO_STATS.has(p.position) && p.stats.gamesPlayed > 0)
    .map((p) => ({ p, impact: seasonImpact(p, winsOf(team)) }))
    .sort((a, b) => b.impact - a.impact)
    .slice(0, count);
  return mine.map(({ p, impact }) => {
    const better = allTeams.reduce((n, t) => n + t.roster.filter((o) => o.position === p.position && seasonImpact(o, winsOf(t)) > impact).length, 0);
    return { player: p, statHeadline: statHeadline(p), positionRank: better + 1, allState: honored.has(p.id) };
  });
}
