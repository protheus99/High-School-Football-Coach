// The words a school page shows for a school, built once in Node into the school data files (scripts/hub-pages/build.mjs)
// so the page's script only fills them in. Rules from docs/DYNAMIC-SCHOOL-PAGES-PLAN.md (§2.4, mockup choices D and E,
// and the titles in §3.4).

import fs from 'node:fs';
import path from 'node:path';

const SCHOOL_WORD = /\b(School|Academy|Prep|Preparatory|Institute|Secondary|High)\b/i;

/** "Cypress Lakes" → "Cypress Lakes High School"; "Auburn High" → "Auburn High School"; "Faith Academy" stays. */
export function headlineName(name) {
  if (/\bHigh School\b/i.test(name)) return name;
  if (/\bHigh$/i.test(name)) return `${name} School`;
  if (SCHOOL_WORD.test(name)) return name;
  return `${name} High School`;
}

/** Does the headline name already say "high school" (the titles need it somewhere)? */
export const saysHighSchool = (name) => /\bhigh school\b/i.test(headlineName(name));

/** The button's name: the school's name without " High (School)", up to 16 letters; past that the data's short name. */
export function buttonName(name, shortName) {
  const bare = name.replace(/\s+(Senior\s+)?High(\s+School)?$/i, '');
  if (bare.length <= 16 || !shortName) return bare;
  return shortName;
}

/** The scenario legends by "state|school": RECLAIM or POWERHOUSE, read from src/data/scenarios.ts. */
export function readLegends(root) {
  const src = fs.readFileSync(path.join(root, 'src', 'data', 'scenarios.ts'), 'utf8');
  const legends = new Map();
  const blocks = src.split(/\bid: '/).slice(1);
  for (const block of blocks) {
    const id = block.slice(0, block.indexOf("'"));
    if (id !== 'RECLAIM' && id !== 'POWERHOUSE') continue;
    for (const m of block.matchAll(/\{\s*state:\s*(['"])(.*?)\1,\s*school:\s*(['"])(.*?)\3/g)) legends.set(`${m[2]}|${m[4]}`, id);
  }
  return legends;
}

/** Each school's national size level, from New Game's index (src/data/schoolIndex.json), by full id. */
export function readLevels(root) {
  const index = JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', 'schoolIndex.json'), 'utf8'));
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  const levels = new Map();
  for (const { state, c } of index)
    for (const cls of c)
      for (const [name, , , , , , id, di] of cls.s) levels.set(id && String(id).startsWith('team_') ? id : `team_${slug(state)}_${id || slug(name)}`, cls.d[di][1]);
  return levels;
}

/** The job New Game opens a school as: the same rule as groupOf() in src/sim/quickPick.ts (checked by a test). */
export function jobGroup({ prestige, level, legend }) {
  if (legend === 'RECLAIM') return 'RECLAIM';
  if (prestige >= 98) return 'POWER';
  if (prestige >= 75) return 'CONTEND';
  if (prestige >= 60 && level <= 2) return 'RECLAIM';
  return 'REBUILD';
}
