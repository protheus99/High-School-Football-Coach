import type { Position } from '../../types/game';

export type UnitId = 'offense' | 'defense' | 'special';

/** A spot on the field: which starter it shows and where (percent of the field, left and top). */
export interface Spot {
  position: Position;
  index: number; // which starter at the position, in depth order
  x: number;
  y: number;
}

const spots = (position: Position, ...at: [number, number][]): Spot[] => at.map(([x, y], index) => ({ position, index, x, y }));

/** Offense faces up with a straight line; defense faces down; special teams are the kickers. */
export const FORMATIONS: Record<UnitId, Spot[]> = {
  offense: [
    ...spots('OT', [28, 16], [72, 16]),
    ...spots('OG', [39, 16], [61, 16]),
    ...spots('C', [50, 16]),
    ...spots('WR', [6, 16], [17, 40], [94, 16]),
    ...spots('TE', [83, 34]),
    ...spots('QB', [50, 56]),
    ...spots('RB', [65, 76])
  ],
  defense: [
    ...spots('DE', [29, 80], [71, 80]),
    ...spots('DT', [43, 80], [57, 80]),
    ...spots('LB', [29, 50], [50, 50], [71, 50]),
    ...spots('CB', [9, 66], [91, 66]),
    ...spots('S', [35, 18], [65, 18])
  ],
  special: [...spots('K', [35, 66]), ...spots('P', [65, 66])]
};

/** The positions of each unit, in the order the Roster view lists them. */
export const UNIT_POSITIONS: Record<UnitId, Position[]> = {
  offense: ['QB', 'RB', 'WR', 'TE', 'OT', 'OG', 'C'],
  defense: ['DE', 'DT', 'LB', 'CB', 'S'],
  special: ['K', 'P']
};
