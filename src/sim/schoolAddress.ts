import SCHOOL_SLUGS from '../data/schoolSlugs.json';
import { slugify } from './teamLink';
import type { Program } from './quickPick';

// ---------------------------------------------------------------------------
// A school's address on the site: /team_page/?state=<state folder>&school=<address>. The address is the school's name
// slug, except for the 75 or so schools whose name clashes in their state, which carry their city (src/data/schoolSlugs.json,
// written by scripts/build-all-teams.mjs from the frozen list in scripts/data/school-slugs.json; see
// scripts/lib/schoolSlugs.mjs for the rules).
// ---------------------------------------------------------------------------

const EXCEPTIONS: Record<string, Record<string, string>> = SCHOOL_SLUGS;

/** "texas" for Texas, "north-carolina" for North Carolina: the state's folder on the site. */
export const stateAddress = (state: string) => slugify(state);

/** The school's address in its state: "cypress-lakes", or "springfield-holland" for a clashing name. */
export function schoolAddress(state: string, id: string, name: string): string {
  return EXCEPTIONS[state]?.[id] ?? slugify(name);
}

/** The school a link's address names in New Game's program index, or undefined when no school holds that address. */
export function linkedProgram(programs: Program[], link: { state: string; address: string }): Program | undefined {
  return programs.find((p) => p.state === link.state && schoolAddress(p.state, p.id ?? '', p.name) === link.address);
}

/** The school's page: /team_page/?state=texas&school=cypress-lakes */
export function schoolPagePath(state: string, id: string, name: string): string {
  return `/team_page/?state=${stateAddress(state)}&school=${schoolAddress(state, id, name)}`;
}
