import { OffensiveScheme, Team, WeatherType } from '../types/game';
import { DEFENSE_NAMES, DefensiveFocus, FOCUS_NAMES, OFFENSE_NAMES, bestOffense, fitsTheirOffense, offenseMatchup } from './gamePlan';
import { scoutProfile } from './scoutTendencies';

export interface CoachPick {
  offense: OffensiveScheme | null; // null: no playbook stands out against their defense
  focus: DefensiveFocus;
  offenseLine: string; // the offensive coordinator's call: "Air Raid (their 4-4 gives up passes)"
  defenseLine: string; // the defensive coordinator's call: "Stop Pass (they pass 68%)"
}

/** What the coordinators recommend against this opponent: the game's own best-fit playbook and defensive plan, in words. */
export function coachPick(opponent: Team, weather: WeatherType = 'CLEAR'): CoachPick {
  const offense = bestOffense(opponent.schemeDefense, weather);
  const focus = fitsTheirOffense(opponent.schemeOffense);
  const theirDefense = DEFENSE_NAMES[opponent.schemeDefense];
  let offenseLine = `no playbook stands out against their ${theirDefense}, so stay with your usual`;
  if (offense) {
    const m = offenseMatchup(offense, opponent.schemeDefense, weather);
    offenseLine = `${OFFENSE_NAMES[offense]} (${m.pass >= m.run ? `their ${theirDefense} gives up passes` : `runs find room against their ${theirDefense}`})`;
  }
  const defenseLine = `${FOCUS_NAMES[focus]} (${scoutProfile(opponent).passHeavy ? 'they pass 68%' : 'they run 74%'})`;
  return { offense, focus, offenseLine, defenseLine };
}
