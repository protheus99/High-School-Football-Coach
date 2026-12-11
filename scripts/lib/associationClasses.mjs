// The real association class of the schools the game plays in another class on purpose. The scenario programs and the
// national powers in expansion/overrides/class-moves.csv sit in their state's top class in the game (Southern Columbia
// plays Pennsylvania 6A), but a public page must name the class the school really plays in (PIAA 2A): each row's Note
// ends "(was <class>)". The game keeps playing them where it does; only the pages read this.
//
// Written to src/data/associationClasses.json by build-all-teams.mjs, or on its own by build-association-classes.mjs.
// Format: { <school id>: { state, name, gameClass, class } }, name as in the team data, class the association's.
// A row whose school already plays in its real class in the game (a later reshape) needs no entry and gets none.
import fs from 'node:fs';
import path from 'node:path';
import { readCsvRows, slugify } from './expansion.mjs';

export const ASSOCIATION_CLASSES = 'src/data/associationClasses.json';

/** "scenario program (was 2A)" → "2A"; null when the note names no class. */
export function wasClass(note) {
  const m = /\(was ([^)]+)\)\s*$/.exec(note ?? '');
  return m ? m[1].trim() : null;
}

/** Every school in the team data by id, with its state and game class. */
function teamSchools(repo) {
  const byId = new Map();
  const teamsDir = path.join(repo, 'src', 'data', 'teams');
  for (const file of fs.readdirSync(teamsDir).filter((f) => f.endsWith('.json'))) {
    const data = JSON.parse(fs.readFileSync(path.join(teamsDir, file), 'utf8'));
    for (const c of data.classes) for (const d of c.districts) for (const s of d.schools) byId.set(s.id, { state: data.state, name: s.name, gameClass: c.className });
  }
  return byId;
}

/**
 * The lookup built from class-moves.csv and the team data, the rows placed (label, id, gameClass, real) and the
 * problems with those that could not be. A row finds its school the way build-all-teams.mjs gives ids: state, name
 * and city through scripts/data/school-ids.json (the team data shows some under hand-tuned names).
 */
export function associationClasses(repo, expansion) {
  const lock = JSON.parse(fs.readFileSync(path.join(repo, 'scripts', 'data', 'school-ids.json'), 'utf8'));
  const schools = teamSchools(repo);
  const out = {};
  const problems = [];
  const rows = [];
  for (const r of readCsvRows(path.join(expansion, 'overrides', 'class-moves.csv'))) {
    const label = `${r.State} ${r.FullName} (${r.City || 'no city'})`;
    const real = wasClass(r.Note);
    const id = lock[`${r.State}|${slugify(r.FullName)}|${slugify(r.City ?? '')}`];
    const school = id && schools.get(id);
    if (!real) problems.push(`${label}: the note names no "(was ...)" class`);
    else if (!school) problems.push(`${label}: no school with this name and city in the team data`);
    else {
      rows.push({ label, id, gameClass: school.gameClass, real });
      if (school.gameClass !== real) out[id] = { state: school.state, name: school.name, gameClass: school.gameClass, class: real };
    }
  }
  const sorted = Object.fromEntries(Object.entries(out).sort(([, a], [, b]) => a.state.localeCompare(b.state) || a.name.localeCompare(b.name)));
  return { lookup: sorted, problems, rows };
}

export const associationClassesText = (lookup) => JSON.stringify(lookup, null, 1) + '\n';

/** Writes src/data/associationClasses.json; throws when a class-moves row matches no school. */
export function buildAssociationClasses(repo, expansion) {
  const { lookup, problems } = associationClasses(repo, expansion);
  if (problems.length) throw new Error(`class-moves.csv:\n  ${problems.join('\n  ')}`);
  fs.writeFileSync(path.join(repo, ASSOCIATION_CLASSES), associationClassesText(lookup));
  return Object.keys(lookup).length;
}

/** The committed lookup, for the page builders. */
export function loadAssociationClasses(repo) {
  return JSON.parse(fs.readFileSync(path.join(repo, ASSOCIATION_CLASSES), 'utf8'));
}

/**
 * The class a public page names for a school: its association's class, which is the game's class except for the
 * schools in the lookup. school: a team-data school ({ id }); gameClass: the class it plays in the game.
 */
export function pageClass(lookup, school, gameClass) {
  return lookup[school.id]?.class ?? gameClass;
}
