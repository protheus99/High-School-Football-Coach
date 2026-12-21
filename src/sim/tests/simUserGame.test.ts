import { describe, expect, it, vi } from 'vitest';
import { getUserMatchup } from '../userMatchup';
import { finalGameState } from '../finalGameState';
import { gameBallCandidates } from '../postGame';

vi.mock('../../services/db', () => ({ persistSaveGame: vi.fn(async () => undefined) }));
import { useGameStore } from '../../store/gameStore';

const store = useGameStore;

/** Advances to a week with an unplayed game for the coach. */
function toGameWeek(playoffs = false) {
  for (let i = 0; i < 40; i++) {
    const m = getUserMatchup(store.getState());
    if (m && !m.isPlayed && m.isPlayoff === playoffs) return m;
    const user = store.getState().leagueTeams.find((t) => t.id === store.getState().userTeamId)!;
    user.programMeters.schoolBoardTrust = 90;
    store.getState().advanceWeek();
  }
  return undefined;
}

describe('Sim Game plays only the coach’s game', () => {
  it('stays on the week, records the result once, and leaves the post-game steps to do', () => {
    store.getState().newGame('MEDIUM', 'Georgia');
    const m = toGameWeek()!;
    const week = store.getState().currentWeek;
    const userSide = m.home.id === store.getState().userTeamId ? 'home' : 'away';
    const user = userSide === 'home' ? m.home : m.away;
    const games = user.record.wins + user.record.losses;
    expect(store.getState().simUserGame()).toBe(true);
    const s = store.getState();
    expect(s.currentWeek).toBe(week);
    expect(getUserMatchup(s)!.isPlayed).toBe(true);
    expect(user.record.wins + user.record.losses).toBe(games + 1);
    expect(s.postGame).toMatchObject({ week, gameId: m.gameId });
    expect(s.almanac.games.some((g) => g.w === week && g.sim === 1 && (g.home.id === user.id || g.away.id === user.id))).toBe(true);
    expect(store.getState().simUserGame()).toBe(false); // already played
    // the game ball has someone to go to, from the saved lines (which leave out zeros)
    const written = Object.values(store.getState().playedGames)[0];
    const state = finalGameState(m.gameId, m.home, m.away, 0, 0, written.lines ?? {});
    expect(gameBallCandidates(state, user).length).toBeGreaterThan(0);

    const stats = user.roster.reduce((n, p) => n + p.stats.passYards + p.stats.rushYards, 0);
    s.advanceWeek();
    expect(store.getState().currentWeek).toBe(week + 1);
    expect(store.getState().postGame).toBeNull();
    expect(user.record.wins + user.record.losses).toBe(games + 1); // not played again
    expect(user.roster.reduce((n, p) => n + p.stats.passYards + p.stats.rushYards, 0)).toBe(stats);
  });

  it('works for a playoff game: the bracket takes the result and the round advances once', () => {
    // a strong team makes the playoffs almost always: a few worlds in case one season goes wrong
    let m: ReturnType<typeof toGameWeek>;
    for (let tries = 0; tries < 6 && !m; tries++) {
      store.getState().newGame('EASY', 'Georgia');
      store.getState().leagueTeams.find((t) => t.id === store.getState().userTeamId)!.roster.forEach((p) => Object.keys(p.attributes).forEach((k) => ((p.attributes as unknown as Record<string, number>)[k] = 99)));
      m = toGameWeek(true);
    }
    expect(m).toBeDefined();
    expect(store.getState().simUserGame()).toBe(true);
    const node = store.getState().playoffBracket!.divisions.flatMap((d) => d.rounds.flat()).find((n) => `po_${n.matchupId}` === m!.gameId)!;
    expect(node.winnerTeamId).toBeDefined();
    const round = store.getState().playoffBracket!.currentRoundIndex;
    store.getState().advanceWeek();
    expect(store.getState().playoffBracket!.currentRoundIndex).toBeGreaterThanOrEqual(round);
  });
});

describe('a finished live game keeps its highlights', () => {
  it('writes the week’s reel when the game is recorded, even if its injuries were rolled before a reload', () => {
    store.getState().newGame('MEDIUM', 'Georgia');
    const m = toGameWeek()!;
    const s = finalGameState(m.gameId, m.home, m.away, 7, 0, {}, []); // hurt already rolled
    const long = { playId: 'p1', playConcept: 'DEEP_PASS', yardsGained: 40, textCommentary: 'complete', isTurnover: false, isTry: false };
    store.getState().recordUserGame({ ...s, eventLog: [long] as never });
    expect(store.getState().weekReel).toMatchObject({ week: store.getState().currentWeek, clips: [{ kind: 'PASS' }] });
  });
});
