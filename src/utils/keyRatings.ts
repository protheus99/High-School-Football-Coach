import type { PlayerAttributes, Position } from '../types/game';

/** The two ratings shown beside a player at each position (the depth tables). */
export const KEY_RATINGS: Record<Position, [label: string, attr: keyof PlayerAttributes][]> = {
  QB: [['ACC', 'passingAccuracy'], ['ARM', 'armStrength']],
  RB: [['SPD', 'speed'], ['VIS', 'vision']],
  WR: [['SPD', 'speed'], ['CTH', 'catching']],
  TE: [['SPD', 'speed'], ['CTH', 'catching']],
  OT: [['RUN', 'runBlocking'], ['PASS', 'passBlocking']],
  OG: [['RUN', 'runBlocking'], ['PASS', 'passBlocking']],
  C: [['RUN', 'runBlocking'], ['PASS', 'passBlocking']],
  DE: [['RSH', 'passRush'], ['TKL', 'tackling']],
  DT: [['RSH', 'passRush'], ['TKL', 'tackling']],
  LB: [['TKL', 'tackling'], ['COV', 'coverage']],
  CB: [['COV', 'coverage'], ['SPD', 'speed']],
  S: [['COV', 'coverage'], ['TKL', 'tackling']],
  K: [['PWR', 'kickingPower'], ['ACC', 'kickingAccuracy']],
  P: [['PWR', 'kickingPower'], ['ACC', 'kickingAccuracy']]
};
