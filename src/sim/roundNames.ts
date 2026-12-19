import type { SeasonEntry } from './almanac';
import { bracketRoundLabel, type PlayoffBracketState } from './playoffEngine';
import { rulesForState } from './stateRules';

/** A round's own name in a state's playoffs ("Quarterfinals", "Second Round"), the way the season scorecard shows it. */
export const roundLabelFor = (bracket: PlayoffBracketState, index: number, state: string) => bracketRoundLabel(bracket, index, rulesForState(state).playoffs.roundLabels);

// Saved seasons from before a bracket was kept carry only the placeholder code of the round
const CODE_TEXT: Record<string, string> = {
  BI_DISTRICT: 'bi-district round',
  AREA: 'area round',
  REGIONAL_SEMIFINAL: 'regional semifinal',
  REGIONAL_FINAL: 'regional final',
  STATE_SEMIFINAL: 'state semifinal',
  STATE_FINAL: 'state final'
};

/** The name of the round the school lost in, from its bracket; the placeholder code's plain text without one; undefined when it did not lose in the playoffs. */
export function lostRoundLabel(season: SeasonEntry): string | undefined {
  const bracket = season.bracket;
  if (bracket) {
    const division = bracket.divisions.find((d) => d.rounds.some((r) => r.some((n) => n.team1.id === season.schoolId || n.team2.id === season.schoolId)));
    let lostAt = -1;
    division?.rounds.forEach((round, i) => {
      if (round.some((n) => !n.isBye && n.winnerTeamId && n.winnerTeamId !== season.schoolId && (n.team1.id === season.schoolId || n.team2.id === season.schoolId))) lostAt = i;
    });
    if (lostAt >= 0) return roundLabelFor(bracket, lostAt, season.state);
  }
  const code = season.po.roundReached;
  return code ? (CODE_TEXT[code] ?? code.replace(/_/g, ' ').toLowerCase()) : undefined;
}

/** How a season ended, in words ("State champions", "Lost in the Quarterfinals", "No playoffs"). */
export function seasonFinish(season: SeasonEntry): string {
  if (season.po.champion) return 'State champions';
  const lost = lostRoundLabel(season);
  return lost ? `Lost in the ${lost}` : 'No playoffs';
}
