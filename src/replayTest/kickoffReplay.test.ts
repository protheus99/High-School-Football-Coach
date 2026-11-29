import { describe, it, expect } from 'vitest';
import { generateDistrictTeams } from '../generators/rosterGenerator';
import { GameSimulationState, PlayEvent } from '../types/game';
import { kickoffBefore } from './kickoffReplay';
import { LibPlay, planReplay } from './replayLibrary';

const [home, away] = generateDistrictTeams();
const state = { homeTeam: home, awayTeam: away } as GameSimulationState;
const snap = (teamId: string, yardLine: number) => ({ playId: 'p2', snapTeamId: teamId, snapYardLine: yardLine, quarter: 2, snapQuarter: 2 }) as PlayEvent;
const scored = (text: string, scoreType: PlayEvent['scoreType']) => ({ playId: 'p1', playConcept: 'PAT_KICK', textCommentary: text, scoreType, snapQuarter: 2 }) as PlayEvent;

/** A real kickoff from the library: kicked at frame 2, caught at frame 20 at 60 yards, the returner down at 40 yards. */
function kickoff(id: string, returned = true): LibPlay {
  const frames = 60;
  const ballY = (f: number) => (f <= 2 ? 0 : f <= 20 ? (600 * (f - 2)) / 18 : returned ? 600 - (200 * (f - 20)) / 39 : 600 + 10 * (f - 20));
  const p = Array.from({ length: frames }, (_, f) => [240, -40 + f, 260, Math.round(ballY(f))]);
  return {
    id, kind: 'KICKOFF', res: 'KICKOFF', yards: 0, goal: 50, td: false, fumble: false, qb: false, roles: ['O:K', 'D:RB'], key: { qb: 0, carrier: 1 },
    snap: 2, start: returned ? 20 : -1, end: frames - 1, throw: -1, arrive: -1, p, ball: p.map((r) => [r[2], r[3]])
  };
}
const endOf = (lib: LibPlay[], ev: PlayEvent) => {
  const plan = planReplay(lib, ev, home, away, new Set())!;
  return plan.play.ball[plan.play.end][1] / 10 + plan.delta;
};

describe('Kickoffs on the match field', () => {
  it('kicks from the 40 and ends the return where the receiving team starts', () => {
    const ko = kickoffBefore(snap(away.id, 32), scored(`K Lee's extra point is GOOD. Diaz returns the kickoff 26 yds to the 32.`, 'PAT'), state)!;
    expect(ko.snapTeamId).toBe(home.id);
    expect(ko.possessionTeamId).toBe(away.id);
    expect(ko.snapYardLine).toBe(40);
    expect(ko.yardsGained).toBe(100 - 32 - 40);
  });

  it('kicks from the 20 after a safety', () => {
    const ko = kickoffBefore(snap(away.id, 45), scored(`SACKED! ... SAFETY! Tackled in end zone. Diaz returns the kickoff 20 yds to the 45.`, 'SAFETY'), state)!;
    expect(ko.snapYardLine).toBe(20);
    expect(ko.yardsGained).toBe(100 - 45 - 20);
  });

  it('gives a fumbled return to the kicking team, at the spot it recovered', () => {
    // The home team scored and kicked off; it recovered the fumble on the away team's 30 (its own 70) and snaps next
    const ko = kickoffBefore(snap(home.id, 70), scored(`K Lee's extra point is GOOD. Diaz FUMBLES the kickoff return! Home recovers!`, 'PAT'), state)!;
    expect(ko.snapTeamId).toBe(home.id);
    expect(ko.possessionTeamId).toBe(home.id);
    expect(ko.isTurnover).toBe(true);
    expect(ko.yardsGained).toBe(70 - 40);
    expect(ko.textCommentary).toMatch(/fumbles it, .+ recovers\./);
  });

  it('stretches a real return so even a long one ends on the spot', () => {
    const lib = [kickoff('k1')];
    [2, 10, 25, 40, 52, 57].forEach((spot) => {
      const ev = { playId: `ko-${spot}`, snapTeamId: home.id, snapYardLine: 40, yardLine: spot, playConcept: 'KICKOFF', yardsGained: 60 - spot, textCommentary: 'returns it' } as unknown as PlayEvent;
      expect(endOf(lib, ev)).toBeCloseTo(60 - spot, 5);
    });
  });

  it('never flips a kick: the kicker stays right-footed', () => {
    const lib = [kickoff('k1'), kickoff('tb', false)];
    for (let i = 0; i < 40; i++) {
      const ev = { playId: `ko-${i}`, snapTeamId: home.id, snapYardLine: 40, yardLine: 30, playConcept: 'KICKOFF', yardsGained: 30, textCommentary: 'returns it' } as unknown as PlayEvent;
      expect(planReplay(lib, ev, home, away, new Set())!.mirror).toBe(false);
    }
  });
});
