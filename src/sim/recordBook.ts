import type { PlayerStats, Team } from '../types/game';
import { playerBio } from './playerBio';
import type { Almanac, BoxScore, PlayerHistory, RecordBook, RecordEntry, RecordScope } from './almanac';
import { careerFromRows } from './almanacWriter';

/**
 * The record book (Phase 1, T6): the top three for each stat, kept for the coach's school and, for a season, for the
 * state and the country. Written at the banquet, after the season's archive. Other states' players are comparable
 * because the light leagues credit their stat leaders a full team's shares (see macroSim). Phase 4 builds the screens
 * and the "record broken" moments on it.
 *
 * Kept: school game / season / career; state and national season. (Class records, and state and national game and
 * career records, wait for Phase 4: they need every game of every league and the other states' players have no career.)
 */

export const RECORD_STATS: { key: keyof PlayerStats; label: string; group: 'Rushing' | 'Passing' | 'Receiving' | 'Defense' | 'Kicking' }[] = [
  { key: 'rushYards', label: 'Rushing yards', group: 'Rushing' },
  { key: 'rushAttempts', label: 'Carries', group: 'Rushing' },
  { key: 'rushTDs', label: 'Rushing TDs', group: 'Rushing' },
  { key: 'passYards', label: 'Passing yards', group: 'Passing' },
  { key: 'passCompletions', label: 'Completions', group: 'Passing' },
  { key: 'passTDs', label: 'Passing TDs', group: 'Passing' },
  { key: 'receivingYards', label: 'Receiving yards', group: 'Receiving' },
  { key: 'receptions', label: 'Catches', group: 'Receiving' },
  { key: 'receivingTDs', label: 'Receiving TDs', group: 'Receiving' },
  { key: 'tackles', label: 'Tackles', group: 'Defense' },
  { key: 'tacklesForLoss', label: 'Tackles for loss', group: 'Defense' },
  { key: 'sacks', label: 'Sacks', group: 'Defense' },
  { key: 'interceptionsCaught', label: 'Interceptions', group: 'Defense' },
  { key: 'fieldGoalsMade', label: 'Field goals', group: 'Kicking' }
];

export const TOP_PER_RECORD = 3;

type Span = 'game' | 'season' | 'career';

// A career record is one per player (a later season replaces his earlier total); a season or game one per player-season-game
const keyOf = (e: RecordEntry, span: Span) => (span === 'career' ? `${e.pid ?? e.name}` : `${e.pid ?? e.name}|${e.y}|${e.w ?? ''}`);

/** The list with a new entry in it: best first, three kept, the same player-season-game only once. */
export function addRecord(list: RecordEntry[] | undefined, entry: RecordEntry, span: Span = 'season'): RecordEntry[] {
  const rest = (list ?? []).filter((e) => keyOf(e, span) !== keyOf(entry, span));
  if (entry.v <= 0) return rest;
  return [...rest, entry].sort((a, b) => b.v - a.v || a.y - b.y).slice(0, TOP_PER_RECORD);
}

/** The book with an entry for this stat added at the scope and span. Returns the same book object, changed. */
function put(book: RecordBook, scope: RecordScope, stat: string, span: Span, entry: RecordEntry) {
  const s = (book[scope] ??= {});
  const t = (s[stat] ??= {});
  t[span] = addRecord(t[span], entry, span);
}

export interface RecordInput {
  year: number;
  userTeamId: string;
  stateTeams: Team[]; // the coach's league
  everyone: Team[]; // every team in every league
}

/** The book after this season: every player's season line against the state's and the country's, the coach's school's against its own history. */
export function updateRecordBook(almanac: Almanac, input: RecordInput): RecordBook {
  const book: RecordBook = JSON.parse(JSON.stringify(almanac.records ?? {}));
  const userTeam = input.stateTeams.find((t) => t.id === input.userTeamId);
  const stateIds = new Set(input.stateTeams.map((t) => t.id));
  const forTeam = (t: Team) => (p: Team['roster'][number], v: number, extra: Partial<RecordEntry> = {}): RecordEntry => ({
    v,
    pid: p.id,
    name: `${p.firstName} ${p.lastName}`,
    num: playerBio(p).num,
    teamId: t.id,
    team: t.name,
    y: input.year,
    ...extra
  });
  input.everyone.forEach((t) => {
    const entry = forTeam(t);
    t.roster.forEach((p) => {
      RECORD_STATS.forEach(({ key }) => {
        const v = p.stats[key];
        if (!v) return;
        put(book, 'national', key, 'season', entry(p, v));
        if (stateIds.has(t.id)) put(book, 'state', key, 'season', entry(p, v));
        if (t.id === input.userTeamId) put(book, 'school', key, 'season', entry(p, v));
      });
    });
  });
  // The school's careers (the almanac's rows, this season's included) and its single games
  if (userTeam) {
    const school = (id: string, h: PlayerHistory) => ({ v: 0, pid: id, name: `${h.f} ${h.l}`, num: h.num, teamId: userTeam.id, team: userTeam.name, y: h.grad ?? h.rows[h.rows.length - 1].y });
    Object.entries(almanac.players).forEach(([id, h]) => {
      const total = careerFromRows(h.rows);
      RECORD_STATS.forEach(({ key }) => put(book, 'school', key, 'career', { ...school(id, h), v: total[key] }));
    });
    almanac.games
      .filter((g) => g.y === input.year)
      .forEach((g: BoxScore) => {
        g.lines.forEach(([pid, name, , num, side, line]) => {
          const team = side === 'home' ? g.home : g.away;
          if (team.id !== userTeam.id) return;
          RECORD_STATS.forEach(({ key }) => {
            const v = line[key];
            if (v) put(book, 'school', key, 'game', { v, pid, name, num, teamId: team.id, team: team.name, y: g.y, w: g.w, opp: (side === 'home' ? g.away : g.home).name });
          });
        });
      });
  }
  return book;
}

/** The top entry of a record, for the History tab. */
export const recordOf = (book: RecordBook, scope: RecordScope, stat: string, span: Span): RecordEntry[] => book[scope]?.[stat]?.[span] ?? [];
