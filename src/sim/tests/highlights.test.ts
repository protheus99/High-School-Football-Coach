import { describe, expect, it } from 'vitest';
import type { PlayEvent } from '../../types/game';
import { HIGHLIGHT_CAP, highlightKind, pickHighlights } from '../highlights';

let n = 0;
const play = (over: Partial<PlayEvent>): PlayEvent =>
  ({ playId: `p${++n}`, playConcept: 'INSIDE_RUN', yardsGained: 3, textCommentary: 'run', isTurnover: false, isTry: false, ...over }) as PlayEvent;

describe('highlights', () => {
  it('takes long passes and runs, picks and sacks, and nothing flagged or short', () => {
    expect(highlightKind(play({ playConcept: 'DEEP_PASS', yardsGained: 25 }))).toBe('PASS');
    expect(highlightKind(play({ playConcept: 'SHORT_PASS', yardsGained: 24 }))).toBeNull();
    expect(highlightKind(play({ yardsGained: 20 }))).toBe('RUN');
    expect(highlightKind(play({ yardsGained: 19 }))).toBeNull();
    expect(highlightKind(play({ playConcept: 'DEEP_PASS', turnoverType: 'INTERCEPTION', isTurnover: true, yardsGained: 0 }))).toBe('INTERCEPTION');
    expect(highlightKind(play({ playConcept: 'SHORT_PASS', textCommentary: 'SACKED! QB down', yardsGained: -7 }))).toBe('SACK');
    expect(highlightKind(play({ yardsGained: 40, penalty: {} as PlayEvent['penalty'] }))).toBeNull();
    expect(highlightKind(play({ yardsGained: 25, isTry: true }))).toBeNull();
  });
  it('keeps at most six, picks and sacks first, in game order, with the score before each', () => {
    const events = [
      ...Array.from({ length: 6 }, (_, i) => play({ yardsGained: 20 + i, homeScoreAfter: 0, awayScoreAfter: 0 })),
      play({ playConcept: 'DEEP_PASS', turnoverType: 'INTERCEPTION', isTurnover: true, yardsGained: 0, homeScoreAfter: 7, awayScoreAfter: 0 }),
      play({ playConcept: 'SHORT_PASS', textCommentary: 'SACKED!', yardsGained: -5, homeScoreAfter: 7, awayScoreAfter: 0 })
    ];
    const reel = pickHighlights(events);
    expect(reel).toHaveLength(HIGHLIGHT_CAP);
    expect(reel.filter((h) => h.kind === 'INTERCEPTION' || h.kind === 'SACK')).toHaveLength(2);
    expect(reel.map((h) => h.event.playId)).toEqual([...reel.map((h) => h.event.playId)].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1))));
    expect(reel[reel.length - 1].homeScore).toBe(7);
  });
  it('mixes the reel when there are many picks: one of each sort in turn', () => {
    const pick = () => play({ playConcept: 'DEEP_PASS', turnoverType: 'INTERCEPTION', isTurnover: true, yardsGained: 0 });
    const events = [
      ...Array.from({ length: 6 }, pick),
      play({ yardsGained: 40, scoreType: 'TOUCHDOWN' }),
      play({ yardsGained: 30 }),
      play({ playConcept: 'DEEP_PASS', yardsGained: 35 })
    ];
    const kinds = pickHighlights(events).map((h) => h.kind);
    expect(kinds).toHaveLength(HIGHLIGHT_CAP);
    expect(kinds.filter((k) => k === 'INTERCEPTION')).toHaveLength(3);
    expect(kinds.filter((k) => k === 'RUN')).toHaveLength(2);
    expect(kinds).toContain('PASS');
  });
});
