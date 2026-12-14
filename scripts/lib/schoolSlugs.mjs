// Every school's address on the site: /team_page/?state=<state folder>&school=<address> (docs/DYNAMIC-SCHOOL-PAGES-PLAN.md
// §1.2). The address is the school's name slug ("cypress-lakes"); when the name clashes inside its state, the school's id
// tail, which carries its city ("springfield-holland").
//
// Addresses are frozen in scripts/data/school-slugs.json ({ state: { id: address } }, commit it), so a published address
// never changes: a school keeps its address through a rename, a school added later with a clashing name takes its city,
// and the entries of schools that leave the data stay, so their addresses are never reused.
//
// A clash group (two or more schools in one state with the same name slug), the first time it's assigned:
//   - the one school whose id has no city (team_springfield, team_iowa_washington) keeps the plain name; the others take
//     their id tail (springfield-holland);
//   - when every id carries the city (Ohio's Norths), every school takes it and nobody holds the plain name: that address
//     shows "not found" with the state's schools of that name;
//   - when two ids have no city (Florida's team_seminole and team_florida_seminole), both take name-city.
//
// src/data/schoolSlugs.json, the small part the game bundles, holds only the schools whose address isn't their name slug.

/** "St. Peter's Prep" → "st-peter-s-prep" (the same slugs as src/sim/teamLink.ts and the site's pages). */
export const slugify = (text) =>
  String(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const ADDRESS_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** team_ohio_springfield_holland → springfield-holland; team_springfield → springfield */
export function idTail(state, id) {
  const prefix = `team_${slugify(state).replace(/-/g, '_')}_`;
  const rest = id.startsWith(prefix) ? id.slice(prefix.length) : id.replace(/^team_/, '');
  return slugify(rest);
}

/**
 * Gives every school in `states` ([{ state, schools: [{ id, name, city? }] }]) an address, keeping the ones in `lock`
 * ({ state: { id: address } }, changed in place). Returns the counts and the game's exceptions.
 */
export function assignSchoolSlugs(states, lock) {
  let added = 0;
  for (const { state, schools } of states) {
    const locked = (lock[state] ??= {});
    const taken = new Set(Object.values(locked));
    const fresh = schools.filter((s) => !locked[s.id]);
    const groups = new Map();
    for (const s of schools) {
      const key = slugify(s.name);
      groups.set(key, [...(groups.get(key) ?? []), s]);
    }
    const give = (s, address) => {
      let a = address;
      for (let n = 2; taken.has(a); n++) a = `${address}-${n}`;
      locked[s.id] = a;
      taken.add(a);
      added++;
    };
    // Plain names first, so a school that can hold its name isn't pushed off it by a namesake's fallback
    const later = [];
    for (const s of fresh) {
      const plain = slugify(s.name);
      const group = groups.get(plain);
      const bare = group.filter((g) => idTail(state, g.id) === plain);
      const holds = group.length === 1 || (bare.length === 1 && bare[0] === s);
      if (holds && !taken.has(plain)) give(s, plain);
      else later.push(s);
    }
    for (const s of later) {
      const plain = slugify(s.name);
      const tail = idTail(state, s.id);
      const withCity = s.city ? `${plain}-${slugify(s.city)}` : plain;
      give(s, tail !== plain && tail.startsWith(plain) ? tail : withCity);
    }
  }
  const exceptions = {};
  for (const { state, schools } of states)
    for (const s of schools)
      if (lock[state][s.id] !== slugify(s.name)) (exceptions[state] ??= {})[s.id] = lock[state][s.id];
  return { added, exceptions };
}
