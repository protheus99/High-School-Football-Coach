import { useGameStore } from '../store/gameStore';

/** The names of the hired coordinators: only they give game plan advice. */
export function useHiredCoordinators() {
  const staff = useGameStore((s) => s.coachingStaff);
  return {
    offense: staff.find((c) => c.role === 'OFFENSIVE_COORDINATOR')?.name,
    defense: staff.find((c) => c.role === 'DEFENSIVE_COORDINATOR')?.name
  };
}
