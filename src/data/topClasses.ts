import TOP_CLASS_DATA from './topClasses.json';
import type { StateTeamData, TeamSchool } from './teamData';
import { NATIONAL_STATES, TEAM_MANIFEST } from './teamManifest';

// ---------------------------------------------------------------------------
// The national states' top classes (Texas 6A, Ohio D1, California's Southern Section ...), bundled with the game: the
// background world plays them every season without waiting for a state's team file. They are the same schools as in
// src/data/teams/<state>.json (both written by scripts/build-all-teams.mjs), so a school has one id everywhere.
// ---------------------------------------------------------------------------

export { NATIONAL_STATES };

/** The national states' top classes, by state. */
export const TOP_CLASSES = TOP_CLASS_DATA as unknown as Record<string, StateTeamData>;

/** A state's top class (California: the section with the most top-level schools). */
export const topClassName = (state?: string): string | undefined => TEAM_MANIFEST.find((m) => m.state === state)?.topClass;

/** A school in a national state's top class, by name, with its district. */
export function topClassSchool(state: string, name: string): (TeamSchool & { district: string }) | undefined {
  for (const c of TOP_CLASSES[state]?.classes ?? [])
    for (const d of c.districts) {
      const s = d.schools.find((x) => x.name === name);
      if (s) return { ...s, district: d.name };
    }
  return undefined;
}
