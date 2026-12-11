#!/usr/bin/env node
// Rebuilds src/data/associationClasses.json (the real association class of the schools the game plays in another
// class on purpose, for the public pages) from expansion/overrides/class-moves.csv and the team files, without
// rebuilding the team files. build-all-teams.mjs runs the same step at its end.
//
//   node scripts/build-association-classes.mjs [expansionDir] [--check]
// --check writes nothing and fails when the file is out of date, a class-moves row matches no school, or a page would
// name another class than the row's "(was ...)" class.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findExpansionDir } from './lib/expansion.mjs';
import { ASSOCIATION_CLASSES, associationClasses, associationClassesText, buildAssociationClasses, loadAssociationClasses, pageClass } from './lib/associationClasses.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const expansion = findExpansionDir(repo, args.find((a) => !a.startsWith('--')));

if (args.includes('--check')) {
  const { lookup, problems, rows } = associationClasses(repo, expansion);
  const file = path.join(repo, ASSOCIATION_CLASSES);
  const old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : null;
  if (old !== associationClassesText(lookup)) problems.push(`${ASSOCIATION_CLASSES} is out of date (run node scripts/build-association-classes.mjs)`);
  const committed = old === null ? {} : loadAssociationClasses(repo);
  for (const r of rows) {
    const shown = pageClass(committed, { id: r.id }, r.gameClass);
    if (shown !== r.real) problems.push(`${r.label}: a page would say ${shown}, the association says ${r.real}`);
  }
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  console.log(`${ASSOCIATION_CLASSES} is up to date.`);
} else {
  console.log(`${buildAssociationClasses(repo, expansion)} schools -> ${ASSOCIATION_CLASSES}`);
}
