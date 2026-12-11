import { execFileSync } from 'child_process';
import { existsSync, readdirSync, readFileSync } from 'fs';
import { dirname, join } from 'path';
import { describe, expect, it } from 'vitest';

// The real association class of the schools the game plays in another class on purpose (the scenario programs and
// national powers in expansion/overrides/class-moves.csv), for the public pages: src/data/associationClasses.json,
// written by scripts/build-association-classes.mjs. The game keeps playing them in their game class.
const root = join(__dirname, '..', '..');

interface Entry {
  state: string;
  name: string;
  gameClass: string;
  class: string;
}
const lookup: Record<string, Entry> = JSON.parse(readFileSync(join(root, 'src', 'data', 'associationClasses.json'), 'utf8'));

// Every school in the team data by id
const schools = new Map<string, { state: string; name: string; gameClass: string }>();
for (const f of readdirSync(join(root, 'src', 'data', 'teams')).filter((x) => x.endsWith('.json'))) {
  const data = JSON.parse(readFileSync(join(root, 'src', 'data', 'teams', f), 'utf8')) as {
    state: string;
    classes: { className: string; districts: { schools: { id: string; name: string }[] }[] }[];
  };
  for (const c of data.classes) for (const d of c.districts) for (const s of d.schools) schools.set(s.id, { state: data.state, name: s.name, gameClass: c.className });
}

/** The class a public page names: the association's (scripts/lib/associationClasses.mjs, pageClass). */
const pageClass = (id: string) => lookup[id]?.class ?? schools.get(id)?.gameClass;

// The research folder beside the repo (outside git), as scripts/lib/expansion.mjs finds it
function expansionDir(): string | null {
  if (process.env.HSFC_EXPANSION) return process.env.HSFC_EXPANSION;
  for (let dir = root; ; dir = dirname(dir)) {
    if (existsSync(join(dir, 'expansion', 'overrides', 'class-moves.csv'))) return join(dir, 'expansion');
    if (dirname(dir) === dir) return null;
  }
}
const expansion = expansionDir();
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');

describe('association classes for the public pages', () => {
  it('names schools the game still plays in their game class, each in a class of its own', () => {
    expect(Object.keys(lookup).length).toBeGreaterThan(0);
    for (const [id, e] of Object.entries(lookup)) {
      expect(schools.get(id), id).toEqual({ state: e.state, name: e.name, gameClass: e.gameClass });
      expect(e.class, id).not.toBe(e.gameClass);
    }
  });

  it('Southern Columbia plays 6A in the game and 2A on its pages', () => {
    const id = Object.keys(lookup).find((k) => lookup[k].name.startsWith('Southern Columbia'));
    expect(id).toBeDefined();
    expect(schools.get(id!)?.gameClass).toBe('6A');
    expect(pageClass(id!)).toBe('2A');
  });

  it.skipIf(!expansion)('resolves every class-moves row to a school whose page class is its "(was ...)" class', () => {
    const lock: Record<string, string> = JSON.parse(readFileSync(join(root, 'scripts', 'data', 'school-ids.json'), 'utf8'));
    const lines = readFileSync(join(expansion!, 'overrides', 'class-moves.csv'), 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean);
    expect(lines[0]).toBe('State,FullName,City,Class,District,Note');
    const rows = lines.slice(1);
    expect(rows.length).toBeGreaterThan(0);
    for (const line of rows) {
      const [state, fullName, city, , , note] = line.split(',');
      const was = /\(was ([^)]+)\)\s*$/.exec(note ?? '')?.[1];
      expect(was, line).toBeDefined();
      const id = lock[`${state}|${slug(fullName)}|${slug(city)}`];
      expect(schools.has(id), line).toBe(true);
      expect(pageClass(id), line).toBe(was);
    }
    // The committed file is what the script builds from the research folder today
    expect(() => execFileSync(process.execPath, [join(root, 'scripts', 'build-association-classes.mjs'), expansion!, '--check'], { stdio: 'pipe' })).not.toThrow();
  });
});
