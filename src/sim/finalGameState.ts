import type { GameSimulationState, HurtPlayer, PlayerStats, Team } from '../types/game';
import { createEmptyPlayerStats } from './playerStats';

/** A finished game with no plays (a simmed one, or one reopened from the Hub), as the post-game steps read it. */
export function finalGameState(
  gameId: string,
  home: Team,
  away: Team,
  homeScore: number,
  awayScore: number,
  lines: Record<string, Partial<PlayerStats>>,
  hurt: HurtPlayer[] = []
): GameSimulationState {
  return {
    gameId,
    homeTeam: home,
    awayTeam: away,
    homeScore,
    awayScore,
    weather: 'CLEAR',
    temperatureFahrenheit: 68,
    windSpeedMph: 8,
    teamMomentum: 0,
    currentQuarter: 4,
    clockSecondsRemaining: 0,
    possessionTeamId: home.id,
    down: 1,
    distance: 10,
    yardLine: 25,
    isMercyRuleActive: false,
    isGameOver: true,
    eventLog: [],
    // (saved lines leave out zeros: the post-game steps read every number)
    playerGameStats: Object.fromEntries(Object.entries(lines).map(([id, line]) => [id, { ...createEmptyPlayerStats(), ...line }])),
    hurt
  };
}
