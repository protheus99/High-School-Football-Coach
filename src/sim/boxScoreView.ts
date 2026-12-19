import type { BoxScore } from './almanac';

export interface BoxSide {
  side: 'home' | 'away';
  team: BoxScore['home'];
  score: number;
  lines: BoxScore['lines'];
}

/** A box score's two teams, home first, each with its own score and the players who played for it (the side is saved with every line). */
export function boxSides(box: BoxScore): BoxSide[] {
  return [
    { side: 'home', team: box.home, score: box.score[0], lines: box.lines.filter((l) => l[4] === 'home') },
    { side: 'away', team: box.away, score: box.score[1], lines: box.lines.filter((l) => l[4] === 'away') }
  ];
}
