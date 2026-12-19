import type { Player, PlayerClass, Position, PotentialGrade } from '../types/game';
import type { PracticeSeason } from './training';

/**
 * The development report: how each returning player's rating moved over the last year, split into what practice added
 * and the jump of the new year. Built once, at the turn of the year, from the coach's roster; only the last one is kept.
 */

export interface DevelopmentRow {
  id: string;
  name: string;
  pos: Position;
  classYear: PlayerClass; // the new season's
  potential: PotentialGrade;
  start: number; // rating at the start of last season
  practice: number; // gained at practice over the year
  after: number; // rating now
}

export interface DevelopmentReport {
  year: number; // the season it opens ("2029 → 2030" for 2030)
  seen: boolean; // false: the screen is up
  rows: DevelopmentRow[];
}

/** New-year growth at or above this is a breakout. */
export const BREAKOUT_GROWTH = 6;

export const growthOf = (r: DevelopmentRow) => r.after - r.start - r.practice;
export const gainOf = (r: DevelopmentRow) => r.after - r.start;
export const isBreakout = (r: DevelopmentRow) => growthOf(r) >= BREAKOUT_GROWTH;

/** Biggest total gain first; ties by the new-year growth, then the higher rating. */
export const byGain = (a: DevelopmentRow, b: DevelopmentRow) => gainOf(b) - gainOf(a) || growthOf(b) - growthOf(a) || b.after - a.after;

export const mostImproved = (rows: DevelopmentRow[]): DevelopmentRow | undefined => [...rows].sort(byGain).find((r) => gainOf(r) > 0);

/**
 * `before` is each player's rating at the last whistle of the old year (before seniors leave and ratings grow);
 * `roster` is the roster after the new year's growth. Players who were not there before are left out.
 */
export function buildDevelopmentReport(before: Map<string, number>, roster: Player[], practice: PracticeSeason | null, oldYear: number): DevelopmentReport {
  const season = practice?.year === oldYear ? practice : null;
  const rows = roster.flatMap((p): DevelopmentRow[] => {
    const was = before.get(p.id);
    if (was === undefined) return [];
    const start = season?.players[p.id]?.start ?? was;
    return [{ id: p.id, name: `${p.firstName} ${p.lastName}`, pos: p.position, classYear: p.classYear, potential: p.potential, start, practice: was - start, after: p.overallRating }];
  });
  return { year: oldYear + 1, seen: false, rows };
}

export const DEVELOPMENT_GROUPS: { label: string; short: string; positions: Position[] }[] = [
  { label: 'QB', short: 'QB', positions: ['QB'] },
  { label: 'RB', short: 'RB', positions: ['RB'] },
  { label: 'WR / TE', short: 'WR', positions: ['WR', 'TE'] },
  { label: 'OL', short: 'OL', positions: ['OT', 'OG', 'C'] },
  { label: 'DL', short: 'DL', positions: ['DE', 'DT'] },
  { label: 'LB', short: 'LB', positions: ['LB'] },
  { label: 'DB', short: 'DB', positions: ['CB', 'S'] },
  { label: 'K / P', short: 'KP', positions: ['K', 'P'] }
];

export type DevelopmentSide = 'ALL' | 'OFF' | 'DEF' | 'ST';

export const SIDE_POSITIONS: Record<DevelopmentSide, Position[]> = {
  ALL: DEVELOPMENT_GROUPS.flatMap((g) => g.positions),
  OFF: ['QB', 'RB', 'WR', 'TE', 'OT', 'OG', 'C'],
  DEF: ['DE', 'DT', 'LB', 'CB', 'S'],
  ST: ['K', 'P']
};
