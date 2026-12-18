// What the film shows about a team (the Hub's "On film" list and the match preview read the same two facts).

import type { Team } from '../types/game';

export interface ScoutProfile {
  passHeavy: boolean; // an air-raid or spread offense
  blitzes: boolean; // a defensive coordinator who sends extra rushers on third down
}

export function scoutProfile(team: Team): ScoutProfile {
  return {
    passHeavy: team.schemeOffense === 'AIR_RAID' || team.schemeOffense === 'SPREAD',
    blitzes: team.staff.defensiveCoordinator.schemeDiscipline > 75
  };
}
