import type { PlayerStats, Team } from '../types/game';
import type { RecordBook, RecordScope } from './almanac';
import type { LeagueStructure } from './league';
import { AWARD_WEIGHT, seasonImpact } from './awardsEngine';
import { leagueClassRules } from './classLeague';
import { createEmptyPlayerStats } from './playerStats';
import { playerBio } from './playerBio';
import { addRecord, RECORD_FLOORS, RECORD_STATS } from './recordBook';
import { TOP_CARD } from './honors';

// ---------------------------------------------------------------------------
// What the week that just ended gave (Phase 4, wave 2): the Players of the Week of the coach's district, the next
// grouping his classification has, and his state; and single-game marks for the class, state and national books.
// ---------------------------------------------------------------------------

export const FIRST_STAR_WEEK = 8;
export const LAST_STAR_WEEK = 17;

export type WeekLines = Map<string, Partial<PlayerStats>>; // by player id

export const snapshotAll = (teams: Team[]): Map<string, PlayerStats> => new Map(teams.flatMap((t) => t.roster.map((p) => [p.id, { ...p.stats }] as const)));

/** Each player's line since the snapshot. `played` overrides: the coach's game, counted before the week was advanced. */
export function weekLines(teams: Team[], before: Map<string, PlayerStats>, played: [string, Partial<PlayerStats>][] = []): WeekLines {
  const out: WeekLines = new Map();
  teams.forEach((t) =>
    t.roster.forEach((p) => {
      const was = before.get(p.id);
      if (!was) return;
      const line: Partial<PlayerStats> = {};
      (Object.keys(p.stats) as (keyof PlayerStats)[]).forEach((k) => {
        if (p.stats[k] > was[k]) line[k] = p.stats[k] - was[k];
      });
      if (Object.keys(line).length) out.set(p.id, line);
    })
  );
  played.forEach(([id, line]) => out.set(id, line));
  return out;
}

export interface StarRow {
  id: string;
  name: string;
  teamId: string;
  team: string;
  pos: string;
  line: string;
}

export interface StarGroup {
  id: 'district' | 'middle' | 'state';
  title: string;
  rows: StarRow[];
}

export interface WeekStars {
  year: number;
  week: number;
  groups: StarGroup[];
}

const className = (name: string) => (/^D(\d+)$/.test(name) ? `Division ${name.slice(1)}` : /class|division|group|private|open/i.test(name) ? name : `Class ${name}`);

/** The coach's district, then the next grouping his classification has (a playoff region or half, else his class). */
export function starGroups(league: LeagueStructure, classTeams: Team[], userTeamId: string, state: string): { id: 'district' | 'middle'; title: string; teamIds: Set<string> }[] {
  const districts = league.regions.flatMap((r) => r.districts);
  const mine = districts.find((d) => d.teamIds.includes(userTeamId));
  if (!mine) return [];
  const rules = leagueClassRules(league);
  const label = rules?.districtLabel ?? 'District';
  const out: { id: 'district' | 'middle'; title: string; teamIds: Set<string> }[] = [
    { id: 'district', title: /^\d/.test(mine.name) ? `${label} ${mine.name}` : mine.name, teamIds: new Set(mine.teamIds) }
  ];
  const cls = league.className ?? '';
  const group = (title: string, ds: { teamIds: string[] }[]) => ({ id: 'middle' as const, title, teamIds: new Set(ds.flatMap((d) => d.teamIds)) });
  // A real grouping holds more than the coach's district and less than the whole class
  const real = (ds: unknown[]) => ds.length > 1 && ds.length < districts.length;
  const region = league.regions.find((r) => r.districts.includes(mine));
  if (region && real(region.districts)) return [...out, group(`${region.name} · ${cls}`, region.districts)];
  const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  const playoff = rules?.playoffs.regions.find((r) => r.districts.some((x) => sameName(x, mine.name)));
  if (playoff) {
    const ds = districts.filter((d) => playoff.districts.some((x) => sameName(x, d.name)));
    if (real(ds)) return [...out, group(`${playoff.name} · ${cls}`, ds)];
  }
  // Halves named with their district numbers: "South (Regions 1-4)"
  const number = (d: { name: string }) => Number(/^(\d+)/.exec(d.name)?.[1] ?? NaN);
  for (const half of rules?.playoffs.halves ?? []) {
    const m = /^(.*?)\s*\(\D*(\d+)-(\d+)\)/.exec(half);
    if (!m || !(number(mine) >= Number(m[2]) && number(mine) <= Number(m[3]))) continue;
    const ds = districts.filter((d) => number(d) >= Number(m[2]) && number(d) <= Number(m[3]));
    if (real(ds)) return [...out, group(`${m[1]} · ${cls}`, ds)];
  }
  const classIds = classTeams.map((t) => t.id);
  return [...out, { id: 'middle', title: cls ? className(cls) : state, teamIds: new Set(classIds) }];
}

const n = (v: number) => v.toLocaleString('en-US');
const some = (v: number | undefined, text: string) => (v ? `${n(v)} ${text}` : '');

/** A game line in a few words, by position. */
function gameLine(pos: string, l: Partial<PlayerStats>): string {
  const parts =
    pos === 'QB'
      ? [some(l.passYards, 'pass yds'), some(l.passTDs, 'TD'), some(l.rushYards, 'rush yds'), some(l.rushTDs, 'rush TD')]
      : pos === 'RB'
        ? [some(l.rushYards, 'yds'), some((l.rushTDs ?? 0) + (l.receivingTDs ?? 0), 'TD'), some(l.receivingYards, 'rec yds')]
        : pos === 'WR' || pos === 'TE'
          ? [some(l.receivingYards, 'rec yds'), some(l.receivingTDs, 'TD'), some(l.receptions, 'catches')]
          : [some(l.tackles, 'tkl'), some(l.sacks, 'sacks'), some(l.tacklesForLoss, 'TFL'), some(l.interceptionsCaught, 'INT')];
  return parts.filter(Boolean).slice(0, 2).join(', ');
}

export interface StarInput {
  year: number;
  week: number;
  state: string;
  league: LeagueStructure;
  classTeams: Team[];
  stateTeams: Team[];
  userTeamId: string;
  lines: WeekLines;
  winners: Set<string>; // team ids that won this week
}

/** The top three of the week in each group (offense and defense). */
export function weekStars(input: StarInput): WeekStars {
  const scored = input.stateTeams
    .flatMap((t) =>
      t.roster.flatMap((p) => {
        const line = input.lines.get(p.id);
        if (!line || !TOP_CARD.has(p.position)) return [];
        // A tight end's season weight is too big for one game
        const weight = p.position === 'TE' ? (AWARD_WEIGHT.WR ?? 1) : (AWARD_WEIGHT[p.position] ?? 1);
        const score = seasonImpact({ ...p, stats: { ...createEmptyPlayerStats(), ...line } }, 0) * weight * (input.winners.has(t.id) ? 1.1 : 1);
        return score > 0 ? [{ score, row: { id: p.id, name: `${p.firstName} ${p.lastName}`, teamId: t.id, team: t.name, pos: p.position, line: gameLine(p.position, line) } }] : [];
      })
    )
    .sort((a, b) => b.score - a.score || (a.row.id < b.row.id ? -1 : 1));
  const groups = [
    ...starGroups(input.league, input.classTeams, input.userTeamId, input.state),
    { id: 'state' as const, title: input.state, teamIds: new Set(input.stateTeams.map((t) => t.id)) }
  ];
  return {
    year: input.year,
    week: input.week,
    groups: groups.map((g) => ({ id: g.id, title: g.title, rows: scored.filter((s) => g.teamIds.has(s.row.teamId)).slice(0, 3).map((s) => s.row) })).filter((g) => g.rows.length > 0)
  };
}

export interface GameMarkInput {
  year: number;
  week: number;
  everyone: Team[];
  stateIds: Set<string>;
  classIds: Set<string>;
  lines: WeekLines;
  opponents: Map<string, string>; // team id -> the opponent's name this week
}

/** The book with the week's single games at the class, state and national levels (the school's are written at the banquet). */
export function addGameRecords(records: RecordBook, input: GameMarkInput): RecordBook {
  const book: RecordBook = { ...records };
  const touched = new Set<RecordScope>();
  input.everyone.forEach((t) =>
    t.roster.forEach((p) => {
      const line = input.lines.get(p.id);
      if (!line) return;
      RECORD_STATS.forEach(({ key }) => {
        const v = line[key] ?? 0;
        if (v < (RECORD_FLOORS[key]?.[0] ?? 1)) return;
        const scopes: RecordScope[] = ['national', ...(input.stateIds.has(t.id) ? ['state' as const] : []), ...(input.classIds.has(t.id) ? ['class' as const] : [])];
        scopes.forEach((scope) => {
          if (!touched.has(scope)) {
            touched.add(scope);
            book[scope] = JSON.parse(JSON.stringify(book[scope] ?? {}));
          }
          const s = (book[scope]![key] ??= {});
          s.game = addRecord(s.game, { v, pid: p.id, name: `${p.firstName} ${p.lastName}`, num: playerBio(p).num, teamId: t.id, team: t.name, y: input.year, w: input.week, opp: input.opponents.get(t.id) }, 'game');
        });
      });
    })
  );
  return book;
}
