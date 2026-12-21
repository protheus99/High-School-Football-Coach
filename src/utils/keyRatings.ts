import type { PlayerAttributes, Position } from '../types/game';

export type KeyRating = [label: string, attr: keyof PlayerAttributes, meaning: string];

const SPD: KeyRating = ['SPD', 'speed', 'speed'];
const CTH: KeyRating = ['CTH', 'catching', 'catching'];
const TKL: KeyRating = ['TKL', 'tackling', 'tackling'];
const COV: KeyRating = ['COV', 'coverage', 'pass coverage'];
const LINE: KeyRating[] = [['PBK', 'passBlocking', 'pass blocking'], ['RBK', 'runBlocking', 'run blocking']];
const RUSH: KeyRating[] = [['RSH', 'passRush', 'pass rush'], TKL];
const KICK: KeyRating[] = [['KPW', 'kickingPower', 'kick power'], ['KAC', 'kickingAccuracy', 'kick accuracy']];

/** The two ratings shown beside a player at each position (the depth tables). */
export const KEY_RATINGS: Record<Position, KeyRating[]> = {
  QB: [['THP', 'armStrength', 'throwing power'], ['ACC', 'passingAccuracy', 'throwing accuracy']],
  RB: [SPD, ['ELU', 'agility', 'elusiveness']],
  WR: [SPD, CTH],
  TE: [['BLK', 'runBlocking', 'blocking'], CTH],
  OT: LINE,
  OG: LINE,
  C: LINE,
  DE: RUSH,
  DT: RUSH,
  LB: [TKL, COV],
  CB: [SPD, COV],
  S: [COV, TKL],
  K: KICK,
  P: KICK
};
