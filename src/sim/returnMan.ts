import type { Player, Position, Team } from '../types/game';

/**
 * The return man the coach picked. Until there is one (and whenever that player can't play) the game keeps its own
 * rule: the running back returns kickoffs and a cornerback returns punts.
 */

/** Who the coach can pick. */
export const RETURN_POSITIONS: Position[] = ['RB', 'WR', 'TE'];

const canPlay = (p: Player) => p.academics.isEligible && p.condition.injuryStatus === 'HEALTHY';

/** The picked return man when healthy and eligible, else undefined (the game's own rule applies). */
export function pickedReturner(team: Team): Player | undefined {
  if (!team.returnerId) return undefined;
  const p = team.roster.find((x) => x.id === team.returnerId);
  return p && RETURN_POSITIONS.includes(p.position) && canPlay(p) ? p : undefined;
}
