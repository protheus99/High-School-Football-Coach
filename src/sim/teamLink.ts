import { TEAM_MANIFEST } from '../data/teamManifest';

// ---------------------------------------------------------------------------
// Links into New Game from the school pages: /?state=texas&school=cypress-lakes opens New Game with that school picked,
// in the job New Game gives it. Any of the country's schools: the school part is its address on the site
// (src/sim/schoolAddress.ts), which New Game matches against its program index once that's loaded. A link to an
// address no school holds opens New Game's home with nothing picked.
// ---------------------------------------------------------------------------

/** "St. Peter's Prep" → "st-peter-s-prep" */
export const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export interface TeamLink {
  state: string; // the state's name in the game
  address: string; // the school's address in its state (src/sim/schoolAddress.ts)
  source?: string; // where the visitor came from, e.g. team_page
  variant?: string; // the team page test version they saw
}

/** The state and school address a page link asks for, or null when it names no state in the game or no school. */
export function parseTeamLink(search: string): TeamLink | null {
  const params = new URLSearchParams(search);
  const stateSlug = params.get('state');
  const schoolSlug = params.get('school');
  if (!stateSlug || !schoolSlug) return null;
  const state = TEAM_MANIFEST.find((m) => slugify(m.state) === slugify(stateSlug))?.state;
  const address = slugify(schoolSlug);
  if (!state || !address || address.length > 80) return null;
  const clean = (v: string | null) => (v && /^[a-z0-9_-]{1,40}$/i.test(v) ? v : undefined);
  return { state, address, source: clean(params.get('src')), variant: clean(params.get('v')) };
}
