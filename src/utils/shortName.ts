// A school's short name (12 characters at most) for the places where space is tight: the match scoreboards, the end
// zone, the play-by-play, the stats sheets and the compact score lists. The full name stays everywhere else.
// Teams built from the team data carry their short name. Saves made before short names existed get them from the
// national states' top classes (src/data/topClasses.json), looked up by state and name.
import { TOP_CLASSES } from '../data/topClasses';

const byStateAndName = new Map<string, string>();
const byName = new Map<string, string | null>(); // null: two states disagree, so the state must decide
for (const [state, data] of Object.entries(TOP_CLASSES)) {
  for (const c of data.classes)
    for (const district of c.districts)
      for (const s of district.schools) {
        if (!s.shortName || s.name.length <= 12) continue; // only real abbreviations ("Westlake" stays "Westlake")
        byStateAndName.set(`${state}|${s.name}`, s.shortName);
        const seen = byName.get(s.name);
        byName.set(s.name, seen === undefined || seen === s.shortName ? s.shortName : null);
      }
}

/** The short name of a school (a team, or just its name), or its full name when it's short enough or isn't known. */
export function shortName(team: { name: string; state?: string; shortName?: string } | string): string {
  if (typeof team !== 'string' && team.shortName) return team.shortName; // teams built from the team data carry theirs
  const name = typeof team === 'string' ? team : team.name;
  const state = typeof team === 'string' ? undefined : team.state;
  return (state && byStateAndName.get(`${state}|${name}`)) || byName.get(name) || (state ? undefined : byStateAndName.get(`Texas|${name}`)) || name;
}
