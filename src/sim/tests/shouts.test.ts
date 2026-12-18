import { describe, it, expect } from 'vitest';
import { GameSimulationState, PlayEvent } from '../../types/game';
import { NO_EFFECT } from '../talks';
import { SHOUTS, SHOUT_SNAPS, SHOUTS_PER_GAME, activeShout, shoutsLeft, combineEffects, startShout, talkEffect } from '../shouts';

const game = (log = 0): GameSimulationState =>
  ({ homeTeam: { id: 'A' }, awayTeam: { id: 'B' }, currentQuarter: 1, eventLog: new Array(log).fill({}) }) as unknown as GameSimulationState;

describe('Shout', () => {
  it('each call helps and costs, and stays under a speech (the strongest numbers are 8, a speech goes to 10)', () => {
    SHOUTS.forEach((a) => {
      expect(a.gains.length).toBeGreaterThan(0);
      expect(a.costs.length).toBeGreaterThan(0);
      (Object.keys(NO_EFFECT) as (keyof typeof NO_EFFECT)[]).forEach((k) => {
        if (k === 'preSnapFouls' || k === 'liveFouls' || k === 'tempo') expect(Math.abs(a.effect[k] - 1)).toBeLessThanOrEqual(1);
        else expect(Math.abs(a.effect[k])).toBeLessThanOrEqual(8);
      });
    });
  });
  it('gives two per game, one at a time, and never goes negative', () => {
    let s = startShout(game(), 'A', 'CONSERVATIVE');
    expect(shoutsLeft(s, 'A')).toBe(SHOUTS_PER_GAME - 1);
    expect(startShout(s, 'A', 'HIT')).toBe(s); // one is already running
    s = { ...s, eventLog: new Array(SHOUT_SNAPS).fill({}) as PlayEvent[] };
    expect(activeShout(s, 'A')).toBeUndefined(); // it ran out
    s = startShout(s, 'A', 'HIT');
    s = { ...s, eventLog: new Array(SHOUT_SNAPS * 3).fill({}) as PlayEvent[] };
    expect(shoutsLeft(s, 'A')).toBe(0);
    expect(startShout(s, 'A', 'SWARM')).toBe(s);
    expect(startShout(game(), 'A', 'NOPE').shout).toBeUndefined();
  });
  it('talkEffect is the speech alone when no call runs, and is per team', () => {
    expect(talkEffect(game(), 'A')).toEqual(NO_EFFECT);
    const s = startShout(game(), 'A', 'DEEP_SHOT');
    expect(talkEffect(s, 'A').explosive).toBe(8);
    expect(talkEffect(s, 'B')).toEqual(NO_EFFECT);
  });
  it('combines: numbers add inside the cap, multipliers multiply', () => {
    const a = { ...NO_EFFECT, offense: 10, tempo: 0.9 };
    const b = { ...NO_EFFECT, offense: 5, tempo: 1.15 };
    const c = combineEffects(a, b);
    expect(c.offense).toBe(12);
    expect(c.tempo).toBeCloseTo(1.035);
  });
});

