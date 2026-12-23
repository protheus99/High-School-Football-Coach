import { OffensiveScheme, Team, WeatherType } from '../types/game';
import { DEFENSE_NAMES, DefensiveFocus, FOCUS_NAMES, OFFENSE_NAMES, bestOffense, fitsTheirOffense, offenseMatchup } from './gamePlan';
import { scoutProfile } from './scoutTendencies';

export interface CoachPick {
  offense: OffensiveScheme | null; // null: no playbook stands out against their defense
  focus: DefensiveFocus;
  offenseCall: string; // the offensive coordinator's call: "Air Raid"
  offenseWhy: string; // "their 4-4 gives up passes"
  defenseCall: string; // the defensive coordinator's call: "Stop Pass"
  defenseWhy: string; // "they pass 68%"
}

/** What the coordinators recommend against this opponent: the game's own best-fit playbook and defensive plan, in words. */
export function coachPick(opponent: Team, weather: WeatherType = 'CLEAR'): CoachPick {
  const offense = bestOffense(opponent.schemeDefense, weather);
  const focus = fitsTheirOffense(opponent.schemeOffense);
  const theirDefense = DEFENSE_NAMES[opponent.schemeDefense];
  let offenseCall = 'your usual';
  let offenseWhy = `no playbook stands out against their ${theirDefense}`;
  if (offense) {
    const m = offenseMatchup(offense, opponent.schemeDefense, weather);
    offenseCall = OFFENSE_NAMES[offense];
    offenseWhy = m.pass >= m.run ? `their ${theirDefense} gives up passes` : `runs find room against their ${theirDefense}`;
  }
  const defenseWhy = scoutProfile(opponent).passHeavy ? 'they pass 68%' : 'they run 74%';
  return { offense, focus, offenseCall, offenseWhy, defenseCall: FOCUS_NAMES[focus], defenseWhy };
}
