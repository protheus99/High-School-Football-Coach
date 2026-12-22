import { describe, it, expect } from 'vitest';
import type { Player, PlayerStats } from '../../types/game';
import type { RecordBook } from '../almanac';
import { recordFalls } from '../recordFalls';

const stats = (passTDs: number) => ({ passTDs }) as PlayerStats;
const entry = (v: number, pid = 'old') => ({ v, pid, name: 'Eli Santoro', num: 7, teamId: 't', team: 'T', y: 2028 });
const player = (now: number, career = 0) => ({ id: 'me', lastName: 'Tillery', stats: stats(now), careerStats: stats(career) }) as Player;
const book: RecordBook = { school: { passTDs: { season: [entry(27)], game: [entry(5)] } }, state: { passTDs: { season: [entry(40)] } } };

describe('records falling', () => {
  it('announces a season mark once, on the play that passes it', () => {
    const fell = recordFalls(book, 2031, [{ player: player(26), prev: stats(1), now: stats(2) }]);
    expect(fell.map((f) => [f.scope, f.span])).toEqual([['school', 'season']]);
    expect(fell[0].headline).toBe('Tillery: 28 passing TDs in 2031');
    expect(fell[0].detail).toBe('Passes Eli Santoro, 27 in 2028');
    expect(recordFalls(book, 2031, [{ player: player(26), prev: stats(2), now: stats(3) }])).toEqual([]);
  });

  it('counts a game mark from kickoff and names the widest level passed', () => {
    const fell = recordFalls(book, 2031, [{ player: player(35), now: stats(6) }]);
    expect(fell.map((f) => [f.scope, f.span])).toEqual([['state', 'season'], ['school', 'game']]);
  });

  it('is quiet with no record to pass', () => {
    expect(recordFalls({}, 2031, [{ player: player(50), now: stats(5) }])).toEqual([]);
  });
});
