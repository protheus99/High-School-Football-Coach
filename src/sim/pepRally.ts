/**
 * The rivalry-week pep rally (#59): three choices, all of them good, for that one game. The edge is in team-rating
 * points, the same scale the press and the staff use on game day (+1 is about 60% against an equal team), so it works
 * the same whether the game is played or simmed. Skipping is allowed.
 */
export type RallyChoice = 'GYM' | 'SENIORS' | 'BOOSTERS';

export interface Rally {
  id: RallyChoice;
  line: string;
  gains: string[];
  cost: number; // ₡
  edge: number; // team-rating points for this game
  boosters: number; // Rating points from the boosters
  seniorExposure: number; // college exposure for each senior starter
}

export const RALLIES: Rally[] = [
  { id: 'GYM', line: 'This gym is ours. Be loud on Friday.', gains: ['▲ Team +1 this game'], cost: 0, edge: 1, boosters: 0, seniorExposure: 0 },
  { id: 'SENIORS', line: 'Seniors, tell them what this game means.', gains: ['▲ Team +½ this game', '▲ Senior starters’ exposure'], cost: 0, edge: 0.5, boosters: 0, seniorExposure: 1 },
  { id: 'BOOSTERS', line: 'Booster pancake breakfast, band and cheer.', gains: ['▲ Team +½ this game', '▲ Booster approval'], cost: 15, edge: 0.5, boosters: 4, seniorExposure: 0 }
];

export const rallyById = (id: string) => RALLIES.find((r) => r.id === id);

/** The coach's answer this week, saved with the game (a skip too, so the card doesn't come back). */
export interface PepRallyRecord {
  year: number;
  week: number;
  choice: RallyChoice | 'SKIP';
}
