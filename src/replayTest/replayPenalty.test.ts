import { describe, it, expect } from 'vitest';
import { LibPlay } from './replayLibrary';
import { flaggedPlayOf, pickPenaltyBase } from './replayPenalty';

/** A real pass from the library, small enough to check: 30 frames, a quarterback and a receiver, the ball caught `yards` past the line. */
function pass(id: string, res: 'C' | 'I', yards: number, td = false): LibPlay {
  const frames = 30;
  const p = Array.from({ length: frames }, (_, f) => [250, -50, 250, Math.round((yards * 10 * f) / frames)]);
  return {
    id, kind: yards >= 20 ? 'DEEP_PASS' : 'SHORT_PASS', res, yards, goal: td ? yards : 60, td, fumble: false, qb: false,
    roles: ['O:QB', 'O:WR'], key: { qb: 0, target: 1 }, snap: 0, start: res === 'C' ? 12 : -1, end: frames - 1, throw: 4, arrive: 12,
    p, ball: p.map((r) => [r[2], r[3]])
  };
}

const TD_48 = pass('td48', 'C', 48, true);
const CATCH_7 = pass('c7', 'C', 7);
const CATCH_40 = pass('c40', 'C', 40);
const INCOMPLETE = pass('inc', 'I', 0);
const LIB = [TD_48, CATCH_7, CATCH_40, INCOMPLETE];
const SEEDS = Array.from({ length: 40 }, (_, i) => `play_${i}`);

describe('Flag replays', () => {
  it("reads what the game's flag line says the play did", () => {
    expect(flaggedPlayOf('QB Reed complete to WR Hill for 7 yds.')).toEqual({ res: 'C', yards: 7 });
    expect(flaggedPlayOf("QB Reed's pass falls incomplete.")).toEqual({ res: 'I', yards: 0 });
    expect(flaggedPlayOf('QB Reed goes deep for WR Hill... incomplete.')).toEqual({ res: 'I', yards: 0 });
    expect(flaggedPlayOf('RB Cole runs for 4 yds.')).toEqual({ res: 'RUN', yards: 4 });
    expect(flaggedPlayOf(undefined)).toBeNull();
  });

  it('never shows a touchdown that a roughing-the-passer flag takes back', () => {
    // Snapped at the opponent's 48: the real 48-yard touchdown pass would reach the end zone on the field
    SEEDS.forEach((seed) => {
      const base = pickPenaltyBase(LIB, 'ROUGHING_THE_PASSER', seed, { res: 'C', yards: 7, los: 52 });
      expect(base?.id).toBe('c7');
    });
  });

  it('shows the play the game describes: an incompletion, or a catch close to its gain short of the goal line', () => {
    SEEDS.forEach((seed) => {
      expect(pickPenaltyBase(LIB, 'PASS_INTERFERENCE', seed, { res: 'I', yards: 0, los: 30 })?.id).toBe('inc');
      // Offensive pass interference: the 18-yard catch it wipes out, never a gain past the goal line from the 70
      const held = pickPenaltyBase(LIB, 'OFFENSIVE_PASS_INTERFERENCE', seed, { res: 'C', yards: 18, los: 70 });
      expect(held?.td).toBe(false);
      expect(held!.yards).toBeLessThan(30);
    });
  });
});
