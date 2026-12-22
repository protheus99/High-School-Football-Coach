import type { Team } from '../types/game';
import type { LeagueStructure } from './league';
import type { AwardLevel } from './almanac';
import type { PlayoffBracketState } from './playoffEngine';
import { statHeadline } from './awardsEngine';
import { candidates, Cand, coachRanking, HONOR_DEFS, MIN_CLASS_SCHOOLS, ranked, RULES, TOP_CARD, topScore } from './honors';

// ---------------------------------------------------------------------------
// The award races (Phase 4, wave 2): the banquet's measures on the season so far. National and state run one race each
// (the Player of the Year); the coach's class and district run every award. Pure: reads teams, returns standings.
// ---------------------------------------------------------------------------

/** The first week with standings: after week 10, three games in. */
export const RACES_OPEN_WEEK = 11;
export const RACE_ROWS = 5;

export interface RaceRow {
  id: string; // player id, or coach:<team id>
  name: string;
  teamId: string;
  team: string;
  line: string;
}

export interface Race {
  key: string; // level|award
  level: AwardLevel;
  award: string; // HONOR_DEFS id, or MR_FOOTBALL
  label: string;
  group: string;
  rows: RaceRow[];
}

export interface RaceInput {
  classTeams: Team[];
  stateTeams: Team[];
  everyone: Team[];
  userTeamId: string;
  state: string;
  bracket?: PlayoffBracketState | null;
}

/** The races' teams, from the game as it stands. */
export function raceInputOf(game: { leagueTeams: Team[]; nationalLeagues: { state?: string; teams: Team[] }[]; league: LeagueStructure | null; userTeamId: string; playoffBracket: PlayoffBracketState | null }): RaceInput {
  const state = game.league?.state ?? 'Texas';
  return {
    classTeams: game.leagueTeams,
    stateTeams: [...game.leagueTeams, ...game.nationalLeagues.filter((l) => (l.state ?? 'Texas') === state).flatMap((l) => l.teams)],
    everyone: [...game.leagueTeams, ...game.nationalLeagues.flatMap((l) => l.teams)],
    userTeamId: game.userTeamId,
    state,
    bracket: game.playoffBracket
  };
}

/** A player needs two thirds of his team's games (at least two); the throw and kick minimums grow with the season. */
const inSeason = (teams: Team[], bracket?: PlayoffBracketState | null): Cand[] =>
  candidates(teams, bracket)
    .filter((c) => c.p.stats.gamesPlayed >= Math.max(2, Math.ceil((c.games * 2) / 3)))
    .map((c) => ({ ...c, share: Math.min(1, c.games / 10) }));

const rowOf = (c: Cand, line: string): RaceRow => ({ id: c.p.id, name: `${c.p.firstName} ${c.p.lastName}`, teamId: c.team.id, team: c.team.name, line });

function topRace(level: AwardLevel, award: string, label: string, teams: Team[], bracket?: PlayoffBracketState | null): Race {
  const all = inSeason(teams, bracket).filter((c) => TOP_CARD.has(c.p.position));
  return { key: `${level}|${award}`, level, award, label, group: 'Top', rows: ranked(all, topScore).slice(0, RACE_ROWS).map((c) => rowOf(c, statHeadline(c.p))) };
}

function levelRaces(level: 'class' | 'district', teams: Team[], userTeamId: string, bracket?: PlayoffBracketState | null): Race[] {
  const all = inSeason(teams, bracket);
  const rushOf = new Map(teams.map((t) => [t.id, t.roster.reduce((s, p) => s + p.stats.rushYards, 0)]));
  const def = (id: string) => HONOR_DEFS.find((d) => d.id === id)!;
  const topId = level === 'class' ? 'CLASS_POY' : 'DISTRICT_MVP';
  const out: Race[] = [topRace(level, topId, def(topId).label, teams, bracket)];
  RULES.forEach((r) => {
    const list = ranked(all.filter(r.eligible), (c) => r.measure(c, rushOf.get(c.team.id) ?? 0), r.tie).slice(0, RACE_ROWS);
    // Linemen are judged on their rating, which only the coach's own staff can see
    const hidden = def(r.id).group === 'Line';
    out.push({ key: `${level}|${r.id}`, level, award: r.id, label: def(r.id).label, group: def(r.id).group, rows: list.map((c) => rowOf(c, hidden && c.team.id !== userTeamId ? '' : r.line(c))) });
  });
  (['SIDELINE', 'ARCHITECT', 'PRESS'] as const).forEach((id) => {
    const rows = coachRanking(teams, id, bracket)
      .slice(0, RACE_ROWS)
      .map((t) => ({ id: `coach:${t.id}`, name: t.staff.headCoachName, teamId: t.id, team: t.name, line: `${t.record.wins}-${t.record.losses}` }));
    out.push({ key: `${level}|${id}`, level, award: id, label: def(id).label, group: 'Coaches', rows });
  });
  return out.filter((race) => race.rows.length > 0);
}

export function computeRaces(input: RaceInput): Race[] {
  const { classTeams, stateTeams, everyone, userTeamId, state, bracket } = input;
  const mine = classTeams.find((t) => t.id === userTeamId);
  const district = mine ? classTeams.filter((t) => t.districtId === mine.districtId) : [];
  return [
    topRace('national', 'NATIONAL_POY', 'National Player of the Year', everyone, bracket),
    topRace('state', 'MR_FOOTBALL', state === 'Texas' ? 'Mr. Texas Football' : 'Mr. Football', stateTeams, bracket),
    ...(classTeams.length >= MIN_CLASS_SCHOOLS ? levelRaces('class', classTeams, userTeamId, bracket) : []),
    ...(district.length >= 3 ? levelRaces('district', district, userTeamId, bracket) : [])
  ].filter((race) => race.rows.length > 0);
}

/** Who stood where, to show the movement since last week. */
export const raceRanks = (races: Race[]): Record<string, string[]> => Object.fromEntries(races.map((r) => [r.key, r.rows.map((row) => row.id)]));
