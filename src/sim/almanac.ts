import type { PlayerStats, Position, WeatherType } from '../types/game';
import type { PlayoffBracketState } from './playoffEngine';

/**
 * The almanac: what the game remembers about the past (Phase 1; shapes in recommendations/planning/phase-1/data-model.md).
 * One optional field on the save. Release 1 only creates the structure: nothing writes players, seasons, games or
 * records yet (the banquet, bracket, box score and record-book writers come after it). Every field is optional or
 * empty so old saves open unchanged, and the screens say "History starts in {since}" instead of looking broken.
 */

/** Bumped when the almanac's shape changes in a way an older build could not read. */
export const ALMANAC_VERSION = 1;

/**
 * The save's schema: absent or 1 is a save from before the almanac, 2 carries it. A build that finds a number above
 * its own is reading a save written by a newer build and warns instead of saving over what it cannot read.
 */
export const SAVE_SCHEMA_V = 2;

// --- Shapes the later tasks fill (T3 to T6); they may be refined when each is built ---------------------

export interface PlayerSeasonRow {
  y: number;
  cls: 'Fr' | 'So' | 'Jr' | 'Sr';
  ovr: number; // rating at season end
  ovr0: number; // rating at season start
  tier: 1 | 2 | 3;
  s: Partial<PlayerStats>; // the season line, zero fields omitted
  h?: number; // height (in) that season
  w?: number; // weight (lb) that season
  aw?: string[]; // award ids
  gp?: number;
}

/** One of the coach's current or former players. */
export interface PlayerHistory {
  f: string;
  l: string;
  pos: Position;
  num: number;
  rows: PlayerSeasonRow[];
  college?: string;
  grad?: number; // the year he left
}

/** The level an award is given at (the state's own honors carry no level). */
export type AwardLevel = 'national' | 'state' | 'class' | 'district';

export interface AwardEntry {
  award: string;
  level?: AwardLevel;
  scope?: string; // the class's name, the district's id, or 'USA'
  coach?: true; // a coach award: playerId is `coach:<team id>`, name is the head coach, pos is unused
  playerId: string;
  name: string;
  pos: Position;
  teamId: string;
  teamName: string;
  line?: string;
}

export interface LeaderEntry {
  stat: string;
  scope: 'state' | 'national';
  rank: number;
  name: string;
  team: string;
  value: number;
}

export interface SeasonEntry {
  y: number;
  school: string;
  schoolId: string;
  cls: string;
  state: string;
  w: number;
  l: number;
  pf: number;
  pa: number;
  po: { w: number; l: number; roundReached: string; champion: boolean };
  district: { finish: number; w: number; l: number };
  rank: { state?: number; national?: number };
  results: [week: number, oppId: string, oppName: string, home: boolean, us: number, them: number, kind: 'D' | 'N' | 'O' | 'P', rivalry?: 1][];
  bracket?: PlayoffBracketState; // the coach's class bracket, in its compact form
  otherBrackets?: PlayoffBracketState[];
  names?: Record<string, string>; // team id -> name, for every team in the saved brackets (they hold ids only)
  champions: [state: string, cls: string, division: string, teamId: string, name: string][];
  top25: [rank: number, teamId: string, name: string, w: number, l: number][];
  awards: AwardEntry[];
  /** Each All-State position's top five, for the field on the Awards screen (absent in seasons saved before it was kept). */
  allStateTop?: Partial<Record<Position, import('./awardsEngine').AllStateContender[]>>;
  allAmericanTop?: Partial<Record<Position, import('./awardsEngine').AllStateContender[]>>;
  leaders: LeaderEntry[];
  coach: { name: string; staffNote?: string };
}

export interface TeamStub {
  id: string;
  name: string;
  short: string;
  color: string;
  rank?: number;
  record?: string;
}

export interface BoxScore {
  y: number;
  w: number;
  kind: 'D' | 'N' | 'O' | 'P';
  round?: string;
  home: TeamStub;
  away: TeamStub;
  score: [number, number];
  ot?: number;
  quarters: [number[], number[]];
  totals: [BoxTotals, BoxTotals];
  lines: [playerId: string, name: string, pos: Position, num: number, side: 'home' | 'away', line: Partial<PlayerStats>][];
  ball?: string;
  sim?: 1;
  weather?: WeatherType;
  notes?: string[];
}

export interface BoxTotals {
  yds: number;
  pass: number;
  rush: number;
  to: number;
  pen: number;
  penYds: number;
  first?: number;
}

export interface RecordEntry {
  v: number;
  pid?: string;
  name: string;
  num?: number;
  teamId: string;
  team: string;
  y: number;
  w?: number;
  opp?: string;
}

export type RecordScope = 'school' | 'class' | 'state' | 'national';
export type RecordBook = { [scope in RecordScope]?: { [stat: string]: { game?: RecordEntry[]; season?: RecordEntry[]; career?: RecordEntry[] } } };

/** A jersey the program has retired: no player wears the number again (Phase 4 retires them). */
export interface RetiredJersey {
  num: number;
  pid?: string;
  name?: string;
  y?: number;
}

export interface Almanac {
  v: typeof ALMANAC_VERSION;
  since: number; // first season recorded ("History starts 2027")
  schoolKey: string; // the coach's school now; a former school's history is kept under its own entry
  players: Record<string, PlayerHistory>;
  seasons: SeasonEntry[];
  games: BoxScore[];
  records: RecordBook; // the school scope belongs to the school now (schoolKey)
  retired: RetiredJersey[]; // the school now's retired jerseys
  /** A former school's record book and retired jerseys, frozen when the coach moved on (sim/almanacSchools.ts); written only after a job change. */
  former?: Record<string, { records: NonNullable<RecordBook['school']>; retired: RetiredJersey[] }>;
}

/** The school the almanac belongs to: its state and team id. */
export const schoolKeyOf = (state: string | undefined, teamId: string) => `${state ?? 'Texas'}:${teamId}`;

/** The team id inside a school key ("Georgia:team_buford" -> "team_buford"). */
export const teamIdOfKey = (key: string) => key.slice(key.indexOf(':') + 1);

/**
 * The school a player played for, worked out from the seasons his rows fall in (the banquet writes a season and the
 * roster's rows together), so nothing extra is stored. Undefined when none of his years has a season.
 */
export function schoolOfPlayer(almanac: Pick<Almanac, 'seasons'>, h: PlayerHistory): string | undefined {
  for (const r of h.rows) {
    const season = almanac.seasons.find((s) => s.y === r.y);
    if (season) return season.schoolId;
  }
  return undefined;
}

/** The players of one school: those whose rows fall in its seasons, and any whose school cannot be told (they count with the coach's school, as before a move was handled). */
export function playersOfSchool(almanac: Pick<Almanac, 'seasons' | 'players'>, teamId: string): Almanac['players'] {
  return Object.fromEntries(Object.entries(almanac.players).filter(([, h]) => {
    const school = schoolOfPlayer(almanac, h);
    return school === undefined || school === teamId;
  }));
}

/** A new, empty almanac that starts in this season. */
export function emptyAlmanac(since: number, schoolKey: string): Almanac {
  return { v: ALMANAC_VERSION, since, schoolKey, players: {}, seasons: [], games: [], records: {}, retired: [] };
}

/**
 * The almanac to use for a loaded save: its own, or (a save from before) an empty one that starts this season.
 * A save that has no almanac has no history to show, so "History starts in {year}".
 */
export function almanacForLoad(saved: Almanac | undefined, year: number, schoolKey: string): Almanac {
  if (!saved) return emptyAlmanac(year, schoolKey);
  return { ...emptyAlmanac(saved.since ?? year, saved.schoolKey ?? schoolKey), ...saved };
}

/** The numbers no player may wear again. */
export const retiredNumbers = (almanac: Pick<Almanac, 'retired'> | null | undefined): ReadonlySet<number> => new Set((almanac?.retired ?? []).map((r) => r.num));

/** True when a save was written by a newer build than this one. */
export const isNewerSave = (schemaV: number | undefined) => (schemaV ?? 1) > SAVE_SCHEMA_V;
