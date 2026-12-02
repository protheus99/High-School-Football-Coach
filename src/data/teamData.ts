import { TEAM_MANIFEST, ManifestState } from './teamManifest';
import { TOP_CLASSES, topClassName } from './topClasses';

// ---------------------------------------------------------------------------
// Every state's classes, districts and schools (src/data/teams/<slug>.json, built from expansion/final by
// scripts/build-all-teams.mjs). Each state is its own chunk: it loads the first time a game needs it, so the main bundle
// carries only the small manifest and the national states' top classes (topClasses.ts).
// ---------------------------------------------------------------------------

/** A school as the build script writes it. Missing mascot, city and short name are simply not on file. */
export interface TeamSchool {
  id: string; // permanent (scripts/data/school-ids.json): team_<state>_<name>, or team_<name> for the first top-class schools
  name: string;
  shortName?: string;
  city?: string;
  mascot?: string;
  primaryColor: string;
  secondaryColor: string;
  colorsConfirmed?: false; // present only when the school's colors are not on file (a neutral slate/white pair)
  prestige: number;
  offenseScheme: string;
  defenseScheme: string;
}

export interface TeamDistrict {
  name: string; // '' when the data has no district for these schools
  schools: TeamSchool[];
}

export interface TeamClass {
  className: string;
  districts: TeamDistrict[];
}

export interface StateTeamData {
  state: string;
  classes: TeamClass[];
}

const loaders = import.meta.glob<StateTeamData>('./teams/*.json', { import: 'default' });
const cache = new Map<string, StateTeamData>();

/** Every state with a team list, in the manifest's order. */
export const TEAM_STATES: string[] = TEAM_MANIFEST.map((m) => m.state);

export const manifestFor = (state: string): ManifestState | undefined => TEAM_MANIFEST.find((m) => m.state === state);

/** Loads one state's teams (its own chunk); resolves undefined for a state with no team list. */
export async function loadStateTeams(state: string): Promise<StateTeamData | undefined> {
  const cached = cache.get(state);
  if (cached) return cached;
  const entry = manifestFor(state);
  const load = entry && loaders[`./teams/${entry.slug}.json`];
  if (!load) return undefined;
  const data = await load();
  cache.set(state, data);
  return data;
}

/**
 * Before loading a save: its state's teams. A career in a national state's top class plays without them (the class is
 * bundled; its state's other classes just stay out of the background world), so a failed download (offline, or a chunk
 * gone after an update) never stops it. Any other career needs them (the throw becomes the load screen's error).
 * A save from before every class came from the team data has no class: it is the state's top class.
 */
export async function loadTeamsForSave(league?: { state?: string; className?: string } | null): Promise<void> {
  if (!league?.state) return;
  try {
    await loadStateTeams(league.state);
  } catch (e) {
    const className = league.className ?? topClassName(league.state);
    if (!(TOP_CLASSES[league.state] && className === topClassName(league.state))) throw e;
  }
}

/** A state's teams if they are already loaded (after loadStateTeams). */
export const cachedStateTeams = (state: string): StateTeamData | undefined => cache.get(state);

/** A state's teams: all of them once loaded, else (a national state) its bundled top class alone. */
export const teamsFor = (state: string): StateTeamData | undefined => cache.get(state) ?? TOP_CLASSES[state];
