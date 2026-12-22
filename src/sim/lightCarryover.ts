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
    const take = (candidate: Player) => {
      unused.splice(unused.indexOf(candidate), 1);
      // A newcomer who shares a teammate's name gets another first name
      if (used.has(`${candidate.firstName} ${candidate.lastName}`)) {
        const other = [...fresh.roster, ...kept].find((o) => !used.has(`${o.firstName} ${candidate.lastName}`));
        if (other) candidate.firstName = other.firstName;
      }
      used.add(`${candidate.firstName} ${candidate.lastName}`);
      candidate.classYear = 'Freshman';
      candidate.age = FRESHMAN_AGE;
      kept.push(candidate);
      open--;
    };
    // Newcomers with a name nobody on the team has come first
    const pool = unused.filter((p) => p.position === pos);
    pool.forEach((c) => open > 0 && !used.has(`${c.firstName} ${c.lastName}`) && take(c));
    pool.filter((c) => unused.includes(c)).forEach((c) => open > 0 && take(c));
  });
  fresh.roster = kept;
}
