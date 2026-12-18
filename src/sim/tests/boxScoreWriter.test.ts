import { describe, it, expect } from 'vitest';
import { evenQuarters, quartersFromEvents } from '../boxScoreWriter';
import type { PlayEvent } from '../../types/game';

const play = (quarter: PlayEvent['quarter'], h: number, a: number) => ({ quarter, homeScoreAfter: h, awayScoreAfter: a }) as PlayEvent;

describe('box score line scores', () => {
  it('splits a log\'s running score into quarters and overtime, and adds up to the final', () => {
    const events = [play(1, 0, 0), play(1, 7, 0), play(2, 7, 3), play(3, 7, 3), play(4, 14, 3), play(4, 14, 10), play('OT', 20, 10)];
    const [home, away] = quartersFromEvents(events, 20, 10);
    expect(home).toEqual([7, 0, 0, 7, 6]);
    expect(away).toEqual([0, 3, 0, 7, 0]);
  });

  it('puts what a short log misses in the last period', () => {
    const [home] = quartersFromEvents([play(1, 7, 0)], 21, 0);
    expect(home.reduce((x, y) => x + y, 0)).toBe(21);
  });

  it('splits a final evenly when there are no plays', () => {
    expect(evenQuarters(31)).toEqual([7, 7, 7, 10]);
    expect(evenQuarters(0)).toEqual([0, 0, 0, 0]);
  });
});
