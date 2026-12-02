import { SCENARIOS } from '../data/scenarios';
import { groupOf, Program, QuickGroup } from './quickPick';

// ---------------------------------------------------------------------------
// The country's schools for New Game: src/data/schoolIndex.json (every school in the team files, with its national size
// level; scripts/lib/schoolIndex.mjs). The scenario programs (the legends) are marked by state and name.
// ---------------------------------------------------------------------------

/** schoolIndex.json: [{ state, c: [{ n, d: [[district, level]], s: [[name, city, mascot, primary, secondary, prestige, id, district]] }] }] */
export type SchoolIndexRow = [string, string, string, string, string, number, string | 0, number];
export interface SchoolIndexState {
  state: string;
  c: { n: string; d: [string, number][]; s: SchoolIndexRow[] }[];
}

export interface ClassEntry {
  name: string;
  level: number; // the class's level (California: its biggest schools' level)
  total: number;
  groups: Record<QuickGroup, number>;
  districts: string[]; // named districts, in order
}

export interface StateEntry {
  state: string;
  total: number;
  classes: ClassEntry[]; // the data's classes, in order
}

export interface ProgramIndex {
  programs: Program[];
  states: StateEntry[];
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');

/** The legends (the hand-written scenario programs) by state and school name. */
const LEGENDS = new Map(
  SCENARIOS.flatMap((sc) => sc.programs.map((p) => [`${p.state}|${p.school}`, { scenario: sc.id as 'RECLAIM' | 'POWERHOUSE', displayName: p.displayName, legacy: p.legacy }] as const))
);

const emptyGroups = (): Record<QuickGroup, number> => ({ POWER: 0, RECLAIM: 0, CONTEND: 0, REBUILD: 0 });

/** A school's full id from its index entry (the prefix-less id, 0 for the name's slug, or a whole id like team_mater_dei). */
const fullId = (state: string, id: string | 0, name: string) => (id && id.startsWith('team_') ? id : `team_${slug(state)}_${id || slug(name)}`);

export function buildProgramIndex(index: SchoolIndexState[]): ProgramIndex {
  const programs: Program[] = [];
  const states: StateEntry[] = [];
  for (const { state, c: indexClasses } of [...index].sort((a, b) => a.state.localeCompare(b.state))) {
    const classes: ClassEntry[] = [];
    for (const c of indexClasses) {
      const cls: ClassEntry = { name: c.n, level: Math.min(...c.d.map(([, lv]) => lv)), total: 0, groups: emptyGroups(), districts: c.d.map(([n]) => n).filter(Boolean) };
      for (const [name, city, mascot, primary, secondary, prestige, id, di] of c.s) {
        const [district, level] = c.d[di];
        const legend = LEGENDS.get(`${state}|${name}`);
        const program = {
          key: fullId(state, id, name),
          id: fullId(state, id, name),
          name,
          ...(city && { city }),
          ...(mascot && { mascot }),
          ...(primary && { colors: [`#${primary}`, `#${secondary}`] as [string, string] }),
          prestige,
          state,
          className: c.n,
          ...(district && { district }),
          level,
          ...(legend && { legend })
        };
        const p = { ...program, group: groupOf(program) };
        programs.push(p);
        cls.total++;
        cls.groups[p.group]++;
      }
      if (cls.total > 0) classes.push(cls);
    }
    if (classes.length) states.push({ state, total: classes.reduce((n, c) => n + c.total, 0), classes });
  }
  return { programs, states };
}

let loading: Promise<ProgramIndex> | undefined;

/** The country's schools (the index is its own chunk, loaded the first time New Game opens). */
export function loadProgramIndex(): Promise<ProgramIndex> {
  loading ??= import('../data/schoolIndex.json').then((m) => buildProgramIndex(m.default as unknown as SchoolIndexState[]));
  loading.catch(() => (loading = undefined)); // a failed download can be tried again
  return loading;
}
