import type { Player, PlayerClass, PlayerStats, Position } from '../types/game';
import type { Almanac, PlayerSeasonRow } from './almanac';
import { playerBio } from './playerBio';
import { addPlayerStats, createEmptyPlayerStats } from './playerStats';

/** What the player card shows, worked out from the live player and the history book (Phase 1). Nothing is saved. */

const CLASSES: PlayerClass[] = ['Freshman', 'Sophomore', 'Junior', 'Senior'];
const ABBR: PlayerSeasonRow['cls'][] = ['Fr', 'So', 'Jr', 'Sr'];

/** One class year in Player Progression. No `ovr`: that season is not on record, or has not been played yet. */
export interface ClassColumn {
  cls: string; // 'FR', 'SO', 'JR', 'SR'
  state: 'past' | 'now' | 'next';
  ovr?: number;
  gain?: number; // over the year before, when both are on record
  heightIn?: number;
  weightLb?: number;
}

/** Freshman to senior: recorded years from the history book, this year live. */
export function progression(p: Player, rows: PlayerSeasonRow[] = []): ClassColumn[] {
  const now = CLASSES.indexOf(p.classYear);
  const bio = playerBio(p);
  const columns: ClassColumn[] = ABBR.map((abbr, i) => {
    const cls = abbr.toUpperCase();
    if (i === now) return { cls, state: 'now', ovr: p.overallRating, heightIn: bio.heightIn, weightLb: bio.weightLb };
    if (i > now) return { cls, state: 'next' };
    const row = [...rows].reverse().find((r) => r.cls === abbr);
    return row ? { cls, state: 'past', ovr: row.ovr, heightIn: row.h, weightLb: row.w } : { cls, state: 'past' };
  });
  columns.forEach((c, i) => {
    const prior = columns[i - 1]?.ovr;
    if (c.ovr !== undefined && prior !== undefined && c.ovr !== prior) c.gain = c.ovr - prior;
  });
  return columns;
}

/** One line of the season-by-season table. */
export interface SeasonLine {
  label: string; // "SO 2027", "Earlier", "Career"
  stats: PlayerStats;
  total?: boolean;
}

const full = (s: Partial<PlayerStats>) => {
  const total = createEmptyPlayerStats();
  addPlayerStats(total, s);
  return total;
};

const played = (s: PlayerStats) => Object.values(s).some((v) => v > 0);

/**
 * Season by season, then one career row. Seasons from before the history book started are one "Earlier" line:
 * whatever the career totals hold that no recorded season accounts for.
 */
export function seasonLines(p: Player, rows: PlayerSeasonRow[], year: number): SeasonLine[] {
  const past = rows.filter((r) => r.y < year).sort((a, b) => a.y - b.y);
  const recorded = createEmptyPlayerStats();
  past.forEach((r) => addPlayerStats(recorded, full(r.s)));
  const earlier = createEmptyPlayerStats();
  (Object.keys(earlier) as (keyof PlayerStats)[]).forEach((k) => {
    earlier[k] = Math.max(0, (p.careerStats?.[k] ?? 0) - recorded[k]);
  });
  const lines: SeasonLine[] = [
    ...(played(earlier) ? [{ label: 'Earlier', stats: earlier }] : []),
    ...past.map((r) => ({ label: `${r.cls.toUpperCase()} ${r.y}`, stats: full(r.s) })),
    { label: `${ABBR[CLASSES.indexOf(p.classYear)].toUpperCase()} ${year}`, stats: full(p.stats) }
  ];
  const career = createEmptyPlayerStats();
  lines.forEach((l) => addPlayerStats(career, l.stats));
  return [...lines, { label: 'Career', stats: career, total: true }];
}

export interface StatColumn {
  label: string;
  value: (s: PlayerStats) => number | string;
  sep?: boolean; // starts a second group (rushing after passing)
}

const n = (v: number) => v.toLocaleString();
const per = (total: number, count: number, digits = 1) => (count > 0 ? (total / count).toFixed(digits) : '–');
const num = (label: string, key: keyof PlayerStats, sep?: boolean): StatColumn => ({ label, value: (s) => n(s[key]), sep });
const games = num('GP', 'gamesPlayed');

const isDefense = (p: Position) => p === 'DE' || p === 'DT' || p === 'LB' || p === 'CB' || p === 'S';

/** The season-by-season table's columns for a position. */
export function tableColumns(pos: Position): StatColumn[] {
  if (pos === 'QB') return [games, num('YDS', 'passYards'), num('TD', 'passTDs'), num('INT', 'interceptionsThrown'), num('RUSH', 'rushYards', true), num('TD', 'rushTDs')];
  if (pos === 'RB') return [games, num('CAR', 'rushAttempts'), num('YDS', 'rushYards'), num('TD', 'rushTDs'), num('REC', 'receptions', true), num('YDS', 'receivingYards')];
  if (pos === 'WR' || pos === 'TE') return [games, num('REC', 'receptions'), num('YDS', 'receivingYards'), { label: 'AVG', value: (s) => per(s.receivingYards, s.receptions) }, num('TD', 'receivingTDs')];
  if (isDefense(pos)) return [games, num('TKL', 'tackles'), num('TFL', 'tacklesForLoss'), num('SACK', 'sacks'), num('INT', 'interceptionsCaught')];
  if (pos === 'K') return [games, num('FGM', 'fieldGoalsMade'), num('FGA', 'fieldGoalsAttempted')];
  return [games];
}

/** This season's figures as small boxes: the position's numbers, plus carries or catches it also has. */
export function seasonCells(pos: Position, s: PlayerStats): [string, string][] {
  const rush: [string, string][] = [['CAR', n(s.rushAttempts)], ['RUSH', n(s.rushYards)], ['AVG', per(s.rushYards, s.rushAttempts)], ['R TD', n(s.rushTDs)]];
  const catches: [string, string][] = [['REC', n(s.receptions)], ['REC YDS', n(s.receivingYards)], ['REC TD', n(s.receivingTDs)]];
  const tackles: [string, string][] = [['TKL', n(s.tackles)], ['TFL', n(s.tacklesForLoss)], ['SACK', n(s.sacks)], ['INT', n(s.interceptionsCaught)]];
  let cells: [string, string][] = [['GP', n(s.gamesPlayed)]];
  if (pos === 'QB') {
    cells = [
      ['CMP/ATT', `${s.passCompletions}/${s.passAttempts}`],
      ['CMP%', per(s.passCompletions * 100, s.passAttempts)],
      ['YDS', n(s.passYards)],
      ['TD', n(s.passTDs)],
      ['INT', n(s.interceptionsThrown)],
      ['YDS/G', per(s.passYards, s.gamesPlayed, 0)],
      ...rush
    ];
  } else if (pos === 'RB') {
    cells = [...cells, ...rush, ...catches];
  } else if (pos === 'WR' || pos === 'TE') {
    cells = [...cells, ...catches, ['AVG', per(s.receivingYards, s.receptions)], ...(s.rushAttempts > 0 ? rush : [])];
  } else if (isDefense(pos)) {
    cells = [...cells, ...tackles];
  } else if (pos === 'K') {
    cells = [...cells, ['FG', `${s.fieldGoalsMade}/${s.fieldGoalsAttempted}`], ['FG%', per(s.fieldGoalsMade * 100, s.fieldGoalsAttempted, 0)]];
  }
  return s.fumblesLost > 0 ? [...cells, ['FUM', n(s.fumblesLost)]] : cells;
}

/** The awards a player has won, newest first: each award once, with its years. */
export function awardsOf(almanac: Pick<Almanac, 'seasons'>, id: string): { award: string; years: number[] }[] {
  const found = new Map<string, number[]>();
  [...almanac.seasons]
    .sort((a, b) => b.y - a.y)
    .forEach((s) => s.awards.filter((a) => a.playerId === id).forEach((a) => found.set(a.award, [...(found.get(a.award) ?? []), s.y])));
  return [...found.entries()].map(([award, years]) => ({ award, years }));
}
