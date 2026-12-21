import type { Player, Position, Team } from '../types/game';
import { LIGHT_STARTERS } from '../generators/rosterGenerator';
import { graduateAndProgress } from './offseasonEngine';

/**
 * Other leagues keep their players from year to year (Phase 4, foundation task 4). A light team keeps about ten stat
 * leaders; until now the whole roster was drawn again every season, so no player outside the coach's league had a career
 * and state or national career records could not exist. Now last season's players who are not seniors move up a class
 * (growth and career totals as for any player, ids unchanged), the seniors graduate, and the open spots at each position
 * are filled from the freshly drawn roster as freshmen. A school that lost its program's data (no previous team) keeps
 * the fresh roster as it was.
 */
const FRESHMAN_AGE = 14;

export function carryLightRoster(previous: Team, fresh: Team, onGraduates?: (team: Team, graduated: Player[]) => void): void {
  if (!previous.roster.length) return;
  const graduated = graduateAndProgress(previous, 0);
  onGraduates?.(previous, graduated);
  const kept = [...previous.roster];
  const used = new Set(kept.map((p) => `${p.firstName} ${p.lastName}`));
  const unused = [...fresh.roster];
  LIGHT_STARTERS.forEach(([pos, want]: [Position, number]) => {
    let open = want - kept.filter((p) => p.position === pos).length;
    for (let i = 0; i < unused.length && open > 0; i++) {
      const candidate = unused[i];
      if (candidate.position !== pos) continue;
      unused.splice(i--, 1);
      const name = `${candidate.firstName} ${candidate.lastName}`;
      if (used.has(name)) continue; // a duplicate name on one team reads as one player
      used.add(name);
      candidate.classYear = 'Freshman';
      candidate.age = FRESHMAN_AGE;
      kept.push(candidate);
      open--;
    }
  });
  fresh.roster = kept;
}
