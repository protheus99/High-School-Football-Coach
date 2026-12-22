import type { PlayerClass, Position, Team } from '../types/game';
import { generateLightExtra, programTalent } from '../generators/rosterGenerator';
import type { PlayoffBracketState } from './playoffEngine';
import type { LightLeague } from './nationalWorld';

// ---------------------------------------------------------------------------
// State honors are open to every class of the coach's state on equal footing (owner's rule): the best season wins,
// whatever the class. The other classes are light leagues, so theirs also keep the positions the All-State team
// needs and a light team otherwise leaves out.
// ---------------------------------------------------------------------------

export const STATE_EXTRA_POSITIONS: Position[] = ['DT', 'OT', 'OG', 'C', 'K', 'P'];
const CLASSES: PlayerClass[] = ['Freshman', 'Sophomore', 'Junior', 'Senior'];

/** The teams of this state that already hold one of the extra positions (their newcomers are freshmen). */
export const teamsWithExtras = (leagues: LightLeague[], state: string): Set<string> =>
  new Set(leagues.filter((l) => l.state === state).flatMap((l) => l.teams.filter((t) => t.roster.some((p) => STATE_EXTRA_POSITIONS.includes(p.position))).map((t) => t.id)));

/**
 * Gives every light team of the state one player at each extra position it lacks. A team that had them before gets a
 * freshman (the one before him graduated); a team seen for the first time, or from an older save, gets any class year.
 */
export function fillStatePositions(leagues: LightLeague[], state: string, hadExtras: ReadonlySet<string> = new Set()): void {
  leagues
    .filter((l) => l.state === state)
    .forEach((l) =>
      l.teams.forEach((t) => {
        if (t.lightRating === undefined) return;
        const have = new Set(t.roster.map((p) => p.position));
        const missing = STATE_EXTRA_POSITIONS.filter((p) => !have.has(p));
        if (!missing.length) return;
        const taken = new Set(t.roster.map((p) => `${p.firstName} ${p.lastName}`));
        const talent = programTalent(t.prestige, state);
        missing.forEach((pos) => {
          const year = hadExtras.has(t.id) ? 'Freshman' : CLASSES[Math.floor(Math.random() * CLASSES.length)];
          t.roster.push(generateLightExtra(pos, talent, year, taken));
        });
      })
    );
}

/** Every team of the coach's state (his class and the others), and all of its playoff games as one bracket. */
export function stateField(classTeams: Team[], leagues: LightLeague[], state: string, bracket?: PlayoffBracketState | null): { teams: Team[]; bracket: PlayoffBracketState | null } {
  const others = leagues.filter((l) => l.state === state);
  const brackets = [bracket, ...others.map((l) => l.bracket)].filter((b): b is PlayoffBracketState => !!b);
  return {
    teams: [...classTeams, ...others.flatMap((l) => l.teams)],
    bracket: brackets.length ? { ...brackets[0], divisions: brackets.flatMap((b) => b.divisions) } : null
  };
}
