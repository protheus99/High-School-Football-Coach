import { describe, expect, it } from 'vitest';
import { generateDistrictTeams } from '../../generators/rosterGenerator';
import { LibPlay, planReplay } from '../../replayTest/replayLibrary';
import { pickHighlights } from '../highlights';
import type { PlayEvent } from '../../types/game';

// A tiny made-up library: the matching only reads the ball's last spot and the marked players
const play = (id: string, res: string, over: Partial<LibPlay> = {}): LibPlay =>
  ({ id, kind: 'SHORT_PASS', res, yards: 0, goal: 70, td: false, fumble: false, qb: false, roles: [], key: { qb: 0 }, snap: 0, start: -1, end: 1, throw: 0, arrive: 1, p: [[0, 0], [0, 0]], ball: [[0, 0], [0, 0]], ...over });
const lib = [
  play('sack-nobody', 'S'),
  play('sack', 'S', { key: { qb: 0, sacker: 11 } }),
  play('pick-nobody', 'IN'),
  play('pick', 'IN', { key: { qb: 0, intercepter: 20 } }),
  play('pick-six', 'IN', { td: true, key: { qb: 0, intercepter: 20 }, ball: [[0, 0], [0, -310]] })
];
const event = (over: Partial<PlayEvent>): PlayEvent => ({ playId: 'x', playConcept: 'SHORT_PASS', yardsGained: -5, snapYardLine: 60, snapTeamId: 'h', textCommentary: '', isTry: false, isTurnover: false, ...over }) as PlayEvent;

describe('highlight plays match what happened', () => {
  const [home, away] = generateDistrictTeams();
  const plan = (over: Partial<PlayEvent>, n: number) => planReplay(lib, event({ ...over, playId: `p${n}` }), home, away, new Set())!;
  it('picks a sack with its sacker and a pick with its interceptor, never an unmarked one', () => {
    for (let n = 0; n < 20; n++) {
      expect(plan({ textCommentary: 'SACKED! DE Bell drags down QB Wood' }, n).play.id).toBe('sack');
      expect(plan({ turnoverType: 'INTERCEPTION', isTurnover: true, textCommentary: 'INTERCEPTED!' }, n).play.id).toBe('pick');
    }
  });
  it('runs a pick-six into the other end zone from anywhere', () => {
    const p = plan({ turnoverType: 'INTERCEPTION', isTurnover: true, scoreType: 'TOUCHDOWN', textCommentary: 'INTERCEPTED! DEFENSIVE TOUCHDOWN!' }, 1);
    expect(p.play.id).toBe('pick-six');
    expect(p.los + p.play.ball[1][1] / 10 + p.delta).toBeLessThanOrEqual(0);
  });
});

describe('the reel shows the play the live field showed', () => {
  const [home, away] = generateDistrictTeams();
  // several real plays fit the same snap equally well, so which one is picked depends on what was already used
  const many = Array.from({ length: 6 }, (_, i) => play(`deep-${i}`, 'C', { kind: 'DEEP_PASS', yards: 40, start: 0, ball: [[0, 0], [0, 400]] }));
  const snap = event({ playId: 'live-7', playConcept: 'DEEP_PASS', yardsGained: 40, snapYardLine: 30, textCommentary: 'complete to WR' });

  it('records the live choice on the highlight and plays it again, whatever a fresh match would pick', () => {
    const fresh = planReplay(many, snap, home, away, new Set())!.play.id;
    const live = planReplay(many, snap, home, away, new Set([fresh]))!.play.id; // the field had used that one earlier
    expect(live).not.toBe(fresh);
    const [highlight] = pickHighlights([snap], { 'live-7': live });
    expect(highlight.clip).toBe(live);
    expect(planReplay(many, highlight.event, home, away, new Set(), highlight.clip)!.play.id).toBe(live);
  });
  it('matches as usual for a snap never shown, or a play the library no longer has', () => {
    expect(pickHighlights([snap])[0].clip).toBeUndefined();
    expect(planReplay(many, snap, home, away, new Set(), 'gone')!.play.id).toBe(planReplay(many, snap, home, away, new Set())!.play.id);
  });
});
