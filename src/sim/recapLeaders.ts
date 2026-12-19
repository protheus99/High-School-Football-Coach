import type { BoxScore } from './almanac';
import type { PlayerStats, Position } from '../types/game';
import { gameLine } from './postGame';
import { createEmptyPlayerStats } from './playerStats';

export interface Leader {
  playerId: string;
  position: Position;
  name: string; // "T. Marlow"
  line: string; // "14/21, 206 yds, 1 TD"
}

const short = (full: string) => {
  const at = full.indexOf(' ');
  return at < 0 ? full : `${full.charAt(0)}. ${full.slice(at + 1)}`;
};

/** A side's leaders, one player each: passer, runner, receiver and defender, whoever did something. */
export function sideLeaders(box: BoxScore, side: 'home' | 'away'): Leader[] {
  const lines = box.lines
    .filter((l) => l[4] === side)
    .map(([playerId, name, position, , , line]) => ({ playerId, name, position, s: { ...createEmptyPlayerStats(), ...line } as PlayerStats }));
  const scores: ((s: PlayerStats) => number)[] = [
    (s) => (s.passAttempts > 0 ? s.passYards + 1 : 0),
    (s) => (s.rushAttempts > 0 ? s.rushYards + 1 : 0),
    (s) => (s.receptions > 0 ? s.receivingYards + 1 : 0),
    (s) => s.tackles + s.sacks * 3 + s.interceptionsCaught * 5
  ];
  const seen = new Set<string>();
  return scores.flatMap((score) => {
    const best = lines.filter((l) => !seen.has(l.playerId) && score(l.s) > 0).sort((a, b) => score(b.s) - score(a.s))[0];
    if (!best) return [];
    seen.add(best.playerId);
    return [{ playerId: best.playerId, position: best.position, name: short(best.name), line: gameLine(best.s) }];
  });
}
