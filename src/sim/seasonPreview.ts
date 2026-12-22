import type { Player, PlayerClass, Position, Team } from '../types/game';
import { starterRatings } from './depthChart';

// ---------------------------------------------------------------------------
// The season preview (pre-season step 1). At each year turnover the user's team is snapshotted before the seniors
// leave; in week 3 the preview compares the new roster with it: who is back, who is new, who left, and the units'
// change. A career's first season has no snapshot and gets "meet your team" instead.
// ---------------------------------------------------------------------------

export interface PriorPlayer {
  id: string;
  name: string;
  pos: Position;
  /** His class in the season just played. */
  cls: PlayerClass;
  ovr: number;
  starter: boolean;
  /** A short stat line for the season. */
  line: string;
  /** The college a senior signed with. */
  college?: string;
}

export interface Units {
  team: number;
  offense: number;
  defense: number;
  special: number;
}

export interface PreseasonPrior {
  year: number;
  school: string;
  record: string;
  districtFinish?: number;
  players: PriorPlayer[];
  units: Units;
  rank?: { state: number; national: number };
}

const GROUPS: Record<string, Position[]> = {
  Quarterbacks: ['QB'],
  'Running backs': ['RB'],
  Receivers: ['WR', 'TE'],
  'Offensive line': ['OT', 'OG', 'C'],
  'Defensive line': ['DE', 'DT'],
  Linebackers: ['LB'],
  'Defensive backs': ['CB', 'S']
};

/** A compact season line, e.g. "1,275 rush yds, 20 TD" or "109 tackles, 4 sacks". */
export function seasonLine(p: Pick<Player, 'position' | 'stats'>): string {
  const s = p.stats;
  const parts: string[] = [];
  if (s.passAttempts > 0) parts.push(`${s.passYards.toLocaleString('en-US')} pass yds, ${s.passTDs} TD`);
  if (s.rushAttempts > 0 && (p.position === 'RB' || p.position === 'QB' || s.rushYards >= 150)) parts.push(`${s.rushYards.toLocaleString('en-US')} rush yds, ${s.rushTDs} TD`);
  if (s.receptions > 0) parts.push(`${s.receptions} catches, ${s.receivingYards} yds, ${s.receivingTDs} TD`);
  if (s.tackles + s.sacks + s.interceptionsCaught > 0) parts.push(`${s.tackles} tackles${s.sacks ? `, ${s.sacks} sacks` : ''}${s.interceptionsCaught ? `, ${s.interceptionsCaught} INT` : ''}`);
  if (s.fieldGoalsAttempted > 0) parts.push(`${s.fieldGoalsMade}/${s.fieldGoalsAttempted} FG`);
  if (parts.length === 0) return s.gamesPlayed > 0 ? `${s.gamesPlayed} games` : '';
  return parts.slice(0, 2).join(' · ');
}

const unitsOf = (team: Team): Units => {
  const r = starterRatings(team.roster);
  return { team: r.team.rating, offense: r.offense.rating, defense: r.defense.rating, special: r.special.rating };
};

/** The team as the season ended, for next preseason's preview. Taken before the seniors leave. */
export function snapshotTeam(team: Team, year: number, rank?: { state: number; national: number }, districtFinish?: number, played: { wins: number; losses: number } = team.record): PreseasonPrior {
  return {
    year,
    school: team.name,
    record: `${played.wins}-${played.losses}`, // playoffs included when the caller passes the full season
    districtFinish,
    units: unitsOf(team),
    rank,
    players: team.roster.map((p) => ({
      id: p.id,
      name: `${p.firstName} ${p.lastName}`,
      pos: p.position,
      cls: p.classYear,
      ovr: p.overallRating,
      starter: p.depthChartTier === 1,
      line: seasonLine(p),
      ...(p.recruiting.isNationalLetterOfIntentSigned && p.recruiting.committedCollege && { college: p.recruiting.committedCollege })
    }))
  };
}

export interface PreviewPlayer {
  player: Player;
  /** Last season's line and rating (a returner). */
  prior?: PriorPlayer;
  /** The player he replaces in the lineup: a leaver at his position. */
  replaces?: PriorPlayer;
}

export interface SeasonPreview {
  firstSeason: boolean;
  year: number;
  units: Units;
  unitChange: Units | null;
  rank?: { state: number; national: number };
  rankChange: { state: number; national: number } | null;
  lastSeason: { record: string; districtFinish?: number } | null;
  returningStarters: number;
  starters: number;
  returning: number;
  newcomers: number;
  topPlayers: PreviewPlayer[];
  newStarters: PreviewPlayer[];
  newFaces: Player[];
  graduated: PriorPlayer[];
  leftOther: PriorPlayer[];
  classCounts: Record<PlayerClass, number>;
  seniorStarters: number;
  strongest: { group: string; rating: number } | null;
  softest: { group: string; rating: number } | null;
}

const average = (xs: number[]) => (xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : 0);

/** What the preview shows for the user's team in the new season. */
export function buildPreview(team: Team, prior: PreseasonPrior | null, ranks: { state: number; national: number } | undefined, currentYear: number): SeasonPreview {
  const units = unitsOf(team);
  const usable = prior && prior.year === currentYear - 1 ? prior : null;
  const starters = team.roster.filter((p) => p.depthChartTier === 1);
  const priorById = new Map((usable?.players ?? []).map((p) => [p.id, p]));
  const returningPlayers = usable ? team.roster.filter((p) => priorById.has(p.id)) : [];
  const newcomers = usable ? team.roster.filter((p) => !priorById.has(p.id)) : [];
  const rosterIds = new Set(team.roster.map((p) => p.id));
  const left = (usable?.players ?? []).filter((p) => !rosterIds.has(p.id)).sort((a, b) => b.ovr - a.ovr);
  const graduated = left.filter((p) => p.cls === 'Senior');
  const leftOther = left.filter((p) => p.cls !== 'Senior');

  // Who each new starter replaces: the best leaver at his position not already taken
  const available = [...left];
  const newStarterRows: PreviewPlayer[] = starters
    .filter((p) => !priorById.get(p.id)?.starter)
    .sort((a, b) => b.overallRating - a.overallRating)
    .map((p) => {
      const i = available.findIndex((l) => l.pos === p.position && l.starter);
      const replaces = i >= 0 ? available.splice(i, 1)[0] : undefined;
      return { player: p, prior: priorById.get(p.id), replaces };
    });

  const groupRatings = Object.entries(GROUPS)
    .map(([group, positions]) => ({ group, rating: average(starters.filter((p) => positions.includes(p.position)).map((p) => p.overallRating)), n: starters.filter((p) => positions.includes(p.position)).length }))
    .filter((g) => g.n > 0);
  const sorted = [...groupRatings].sort((a, b) => b.rating - a.rating);
  const classCounts = { Freshman: 0, Sophomore: 0, Junior: 0, Senior: 0 } as Record<PlayerClass, number>;
  team.roster.forEach((p) => classCounts[p.classYear]++);
  const top = [...team.roster].sort((a, b) => b.overallRating - a.overallRating).slice(0, 5);

  return {
    firstSeason: !usable,
    year: currentYear,
    units,
    unitChange: usable ? { team: units.team - usable.units.team, offense: units.offense - usable.units.offense, defense: units.defense - usable.units.defense, special: units.special - usable.units.special } : null,
    rank: ranks,
    rankChange: usable?.rank && ranks ? { state: usable.rank.state - ranks.state, national: usable.rank.national - ranks.national } : null,
    lastSeason: usable ? { record: usable.record, districtFinish: usable.districtFinish } : null,
    returningStarters: starters.filter((p) => priorById.get(p.id)?.starter).length,
    starters: starters.length,
    returning: returningPlayers.length,
    newcomers: newcomers.length,
    topPlayers: top.map((p) => ({ player: p, prior: priorById.get(p.id) })),
    newStarters: newStarterRows,
    newFaces: [...newcomers].sort((a, b) => b.overallRating - a.overallRating),
    graduated,
    leftOther,
    classCounts,
    seniorStarters: starters.filter((p) => p.classYear === 'Senior').length,
    strongest: sorted[0] ? { group: sorted[0].group, rating: sorted[0].rating } : null,
    softest: sorted.length > 1 ? { group: sorted[sorted.length - 1].group, rating: sorted[sorted.length - 1].rating } : null
  };
}
