import { COACH_ROLES, CoachEffect, CoachRole, effectSlots, HiredCoach } from './coachingStaff';
import { CoachWorld, placeCoach, WorldSchool } from './coachWorld';
import { FIRST_OFF_SEASON_WEEK, staffWindowOpen } from './staffContracts';

// ---------------------------------------------------------------------------
// Assistant management (Phase 6): moving a position coach up into an open coordinator seat. Pure rules, no store.
// Promotion changes no price, no grade and no cap: the benefit is that the player picks the effects, nothing new is
// paid, and the coach (a person with a record) becomes more loyal. The staff edge cap (+2.0) is untouched.
// ---------------------------------------------------------------------------

export type CoordinatorRole = 'OFFENSIVE_COORDINATOR' | 'DEFENSIVE_COORDINATOR';

const OFFENSE_POSITIONS: CoachRole[] = ['QUARTERBACKS', 'RUNNING_BACKS', 'WIDE_RECEIVERS', 'TIGHT_ENDS', 'OFFENSIVE_LINE'];
const DEFENSE_POSITIONS: CoachRole[] = ['DEFENSIVE_LINE', 'LINEBACKERS', 'CORNERBACKS', 'SAFETIES'];

/** The coordinator seat a position coach can move up to (special teams, S&C, operations and JV are not promoted). */
export const coordinatorSeatFor = (role: CoachRole): CoordinatorRole | null =>
  OFFENSE_POSITIONS.includes(role) ? 'OFFENSIVE_COORDINATOR' : DEFENSE_POSITIONS.includes(role) ? 'DEFENSIVE_COORDINATOR' : null;

export const roleTitle = (role: CoachRole): string => COACH_ROLES.find((r) => r.role === role)?.title ?? role;

export interface PromotionOption {
  from: CoachRole;
  to: CoordinatorRole;
  coach: HiredCoach;
}

/** Has he served a full season for you? (the season he was hired in counts once the off-season has begun) */
export const servedSeason = (c: HiredCoach, year: number, week: number): boolean => (c.hiredSeason ?? year - 1) < year || week >= FIRST_OFF_SEASON_WEEK;

/** Position coaches who can move up now: staff window open, the coordinator seat open, a season served. */
export function eligiblePromotions(staff: HiredCoach[], year: number, week: number): PromotionOption[] {
  if (!staffWindowOpen(week)) return [];
  return staff.flatMap((coach) => {
    const to = coordinatorSeatFor(coach.role);
    if (!to || staff.some((c) => c.role === to) || !servedSeason(coach, year, week)) return [];
    return [{ from: coach.role, to, coach }];
  });
}

/** The coordinator's own effect list the player picks from. */
export const coordinatorEffects = (to: CoordinatorRole): CoachEffect[] => COACH_ROLES.find((r) => r.role === to)!.effects;

/** The effects a coach gives up when he moves (shown on the page before the player confirms). */
export const effectsGivenUp = (coach: HiredCoach): CoachEffect[] => (COACH_ROLES.find((r) => r.role === coach.role)?.effects ?? []).filter((e) => coach.effectIds.includes(e.id));

/** Why a pick is not allowed (null when it is): as many effects as his grade has slots, all from the coordinator's list. */
export function promotionProblem(coach: HiredCoach, to: CoordinatorRole, effectIds: string[]): string | null {
  const allowed = coordinatorEffects(to).map((e) => e.id);
  const slots = effectSlots(coach.rating);
  if (new Set(effectIds).size !== effectIds.length) return 'Pick each effect once.';
  if (effectIds.some((id) => !allowed.includes(id))) return 'Pick from the coordinator list.';
  if (effectIds.length !== slots) return `Pick ${slots} ${slots === 1 ? 'effect' : 'effects'}.`;
  return null;
}

/**
 * Move a position coach into his coordinator seat. Price, rating, contract and what is already paid stay exactly as
 * they are; only the role and the effects (chosen by the player) change. Returns the new staff, or null if not allowed.
 */
export function promoteCoach(staff: HiredCoach[], from: CoachRole, effectIds: string[], year: number): HiredCoach[] | null {
  const coach = staff.find((c) => c.role === from);
  const to = coordinatorSeatFor(from);
  if (!coach || !to || staff.some((c) => c.role === to)) return null;
  if (promotionProblem(coach, to, effectIds)) return null;
  return staff.map((c) => (c === coach ? { ...c, role: to, effectIds: [...effectIds], promotedFrom: from, promotedSeason: year } : c));
}

/** Underneath, never shown as numbers: loyalty +1 (cap 2), a note in his history, a two-off-season shield from offers. */
export function promoteInWorld(world: CoachWorld, coachId: string, to: CoordinatorRole, effectIds: string[], school: WorldSchool, year: number) {
  const c = world.coaches[coachId];
  if (!c) return;
  const worked = c.worked?.[c.worked.length - 1];
  if (worked) worked.to = year;
  placeCoach(c, school, to, year, 'PROMOTED');
  c.worked = [...(c.worked ?? []), { from: year, to: year, role: to }];
  c.loyalty = Math.min(2, c.loyalty + 1) as 0 | 1 | 2;
  c.offerShieldUntil = year + 2;
  c.effectsByRole = { ...c.effectsByRole, [to]: [...effectIds] };
}
