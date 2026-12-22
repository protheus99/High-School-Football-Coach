import type { Player, PlayerClass, ScheduledGame, Team } from '../types/game';
import { type AwardWinner, type SeasonAwardsRecord } from './awardsEngine';
import { compactBracket, type PlayoffBracketState } from './playoffEngine';
import { playerBio } from './playerBio';
import { addPlayerStats, createEmptyPlayerStats } from './playerStats';
import type { Almanac, AwardEntry, PlayerHistory, PlayerSeasonRow, SeasonEntry } from './almanac';

/**
 * The banquet archive (Phase 1, T3 and T4): the season that just ended goes into the almanac before the seniors leave
 * and before the next season replaces last season's awards, bracket and polls. Pure: it returns a new almanac.
 */

const CLASS_ABBR: Record<PlayerClass, PlayerHistory['rows'][number]['cls']> = { Freshman: 'Fr', Sophomore: 'So', Junior: 'Jr', Senior: 'Sr' };

/** A season line with the zero fields left out (most players have a handful of non-zero stats). */
export function trimStats(stats: Player['stats']): PlayerSeasonRow['s'] {
  const out: PlayerSeasonRow['s'] = {};
  (Object.keys(stats) as (keyof Player['stats'])[]).forEach((k) => {
    if (stats[k]) out[k] = stats[k];
  });
  return out;
}

const awardEntry = (a: AwardWinner, name: string): AwardEntry => ({
  award: name,
  playerId: a.player.id,
  name: `${a.player.firstName} ${a.player.lastName}`,
  pos: a.player.position,
  teamId: a.teamId,
  teamName: a.teamName,
  line: a.statHeadline
});

const coachEntry = (c: SeasonAwardsRecord['coachOfTheYear']): AwardEntry => ({
  award: 'COY',
  coach: true,
  playerId: `coach:${c.teamId}`,
  name: c.coachName,
  pos: 'QB', // unused for a coach (no position)
  teamId: c.teamId,
  teamName: c.teamName,
  line: c.note ? `${c.record} · ${c.note}` : c.record
});

/** The state's honors as names (the Player objects are not kept). */
export function awardEntries(awards: SeasonAwardsRecord | null): AwardEntry[] {
  if (!awards) return [];
  return [
    awardEntry(awards.mrFootballStateMVP, 'MVP'),
    awardEntry(awards.offensivePlayerOfTheYear, 'OPOY'),
    awardEntry(awards.defensivePlayerOfTheYear, 'DPOY'),
    coachEntry(awards.coachOfTheYear),
    ...awards.allStateFirstTeam.map((a) => awardEntry(a, 'ALL_STATE_1')),
    ...(awards.allAmerican ?? []).map((a): AwardEntry => ({ ...awardEntry(a, 'ALL_AMERICAN'), level: 'national' })),
    ...(awards.honors ?? [])
  ];
}

/** The ids of a bracket's teams and their names. */
function bracketNames(b: PlayoffBracketState | null | undefined, into: Record<string, string>) {
  b?.divisions.forEach((d) => d.rounds.forEach((r) => r.forEach((n) => [n.team1, n.team2].forEach((t) => t?.id && (into[t.id] = t.name || into[t.id] || t.id)))));
}

/** How far the coach's team went in the playoffs. */
export function playoffRun(bracket: PlayoffBracketState | null | undefined, teamId: string): SeasonEntry['po'] {
  const po = { w: 0, l: 0, roundReached: '', champion: false };
  bracket?.divisions.forEach((d) =>
    d.rounds.forEach((round) =>
      round.forEach((n) => {
        if (n.isBye || (n.team1.id !== teamId && n.team2.id !== teamId) || !n.winnerTeamId) return;
        if (n.winnerTeamId === teamId) po.w += 1;
        else po.l += 1;
        po.roundReached = n.round;
      })
    )
  );
  po.champion = !!bracket?.divisions.some((d) => d.championTeamId === teamId);
  return po;
}

export interface BanquetInput {
  year: number;
  userTeam: Team;
  leagueTeams: Team[];
  schedule: ScheduledGame[]; // the coach's school's season, district and non-district
  bracket: PlayoffBracketState | null;
  otherBrackets: (PlayoffBracketState | null)[];
  awards: SeasonAwardsRecord | null;
  nationalTop25: { rank: number; teamId: string; teamName: string; record: { wins: number; losses: number } }[];
  stateTop?: number; // the school's rank in the state poll
  coachName: string;
  schoolState: string;
  allTeams: Team[]; // everyone, for opponent names
  districtFinish?: number;
}

/** A season entry with the coach's results, run, awards and every bracket. */
export function seasonEntryFor(input: BanquetInput): SeasonEntry {
  const { userTeam, year, schedule, bracket, awards } = input;
  const byId = new Map(input.allTeams.map((t) => [t.id, t]));
  const seen = new Set<string>(); // out-of-state games can sit in both lists
  const results: SeasonEntry['results'] = schedule
    .filter((g) => !seen.has(g.gameId) && !!seen.add(g.gameId))
    .filter((g) => g.homeScore !== undefined && g.awayScore !== undefined && (g.homeTeamId === userTeam.id || g.awayTeamId === userTeam.id))
    .map((g) => {
      const home = g.homeTeamId === userTeam.id;
      const oppId = home ? g.awayTeamId : g.homeTeamId;
      return [g.week, oppId, byId.get(oppId)?.name ?? oppId, home, home ? g.homeScore! : g.awayScore!, home ? g.awayScore! : g.homeScore!, g.isDistrictGame ? 'D' : 'N'];
    });
  const names: Record<string, string> = {};
  bracketNames(bracket, names);
  input.otherBrackets.forEach((b) => bracketNames(b, names));
  const champions: SeasonEntry['champions'] = [];
  [bracket, ...input.otherBrackets].forEach((b) =>
    b?.divisions.forEach((d) => {
      const champ = d.championTeamId && byId.get(d.championTeamId);
      if (champ) champions.push([champ.state ?? input.schoolState, champ.className ?? champ.classification, d.name, champ.id, champ.name]);
    })
  );
  const rank = input.nationalTop25.find((e) => e.teamId === userTeam.id)?.rank;
  return {
    y: year,
    school: userTeam.name,
    schoolId: userTeam.id,
    cls: userTeam.className ?? userTeam.classification,
    state: input.schoolState,
    w: userTeam.record.wins,
    l: userTeam.record.losses,
    pf: userTeam.record.pointsFor,
    pa: userTeam.record.pointsAgainst,
    po: playoffRun(bracket, userTeam.id),
    district: { finish: input.districtFinish ?? 0, w: userTeam.record.districtWins, l: userTeam.record.districtLosses },
    rank: { ...(input.stateTop && { state: input.stateTop }), ...(rank && { national: rank }) },
    results,
    bracket: bracket ? compactBracket(bracket) : undefined,
    otherBrackets: input.otherBrackets.filter((b): b is PlayoffBracketState => !!b).map(compactBracket),
    names,
    champions,
    top25: input.nationalTop25.map((e) => [e.rank, e.teamId, e.teamName, e.record.wins, e.record.losses]),
    awards: awardEntries(awards),
    ...(awards?.allStateTop && { allStateTop: awards.allStateTop }),
    ...(awards?.allAmericanTop && { allAmericanTop: awards.allAmericanTop }),
    leaders: [],
    coach: { name: input.coachName }
  };
}

/** Writes this season's row for every player on the coach's roster. */
export function archivePlayers(players: Almanac['players'], roster: Player[], year: number, awards: SeasonAwardsRecord | null, graduating: ReadonlySet<string>): Almanac['players'] {
  const next = { ...players };
  const honors = new Map<string, string[]>();
  awardEntries(awards).forEach((a) => honors.set(a.playerId, [...(honors.get(a.playerId) ?? []), a.award]));
  roster.forEach((p) => {
    const bio = playerBio(p);
    const prior = next[p.id];
    const prev = prior?.rows[prior.rows.length - 1];
    const row: PlayerSeasonRow = {
      y: year,
      cls: CLASS_ABBR[p.classYear],
      ovr: p.overallRating,
      ovr0: prev?.ovr ?? p.overallRating,
      tier: p.depthChartTier,
      s: trimStats(p.stats),
      h: bio.heightIn,
      w: bio.weightLb,
      gp: p.stats.gamesPlayed,
      ...(honors.has(p.id) && { aw: honors.get(p.id) })
    };
    const rows = (prior?.rows ?? []).filter((r) => r.y !== year);
    next[p.id] = {
      f: p.firstName,
      l: p.lastName,
      pos: p.position,
      num: bio.num,
      rows: [...rows, row],
      ...(p.recruiting.committedCollege && { college: p.recruiting.committedCollege }),
      ...(graduating.has(p.id) && { grad: year })
    };
  });
  return next;
}

/** The almanac after this season's banquet. */
export function archiveSeason(almanac: Almanac, input: BanquetInput): Almanac {
  const graduating = new Set(input.userTeam.roster.filter((p) => p.classYear === 'Senior').map((p) => p.id));
  return {
    ...almanac,
    players: archivePlayers(almanac.players, input.userTeam.roster, input.year, input.awards, graduating),
    seasons: [...almanac.seasons.filter((s) => s.y !== input.year), seasonEntryFor(input)]
  };
}

// Kept so a roster's career totals can be rebuilt from rows (used by tests and the History page)
export function careerFromRows(rows: PlayerSeasonRow[]) {
  const total = createEmptyPlayerStats();
  rows.forEach((r) => addPlayerStats(total, { ...createEmptyPlayerStats(), ...r.s }));
  return total;
}

