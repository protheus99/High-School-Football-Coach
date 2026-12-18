import { describe, it, expect, vi } from 'vitest';

vi.mock('../../services/db', () => ({ persistSaveGame: vi.fn(async () => undefined) }));
import { useGameStore } from '../../store/gameStore';

const store = useGameStore;

describe('box scores for every game the coach plays', () => {
  it('a season of simmed weeks leaves a box score for each regular-season and playoff game', () => {
    store.getState().newGame('MEDIUM', 'Georgia');
    for (let guard = 0; guard < 80 && !store.getState().isBanquetActive; guard++) {
      const user = store.getState().leagueTeams.find((t) => t.id === store.getState().userTeamId)!;
      user.programMeters.schoolBoardTrust = 90;
      store.getState().advanceWeek();
    }
    const s = store.getState();
    const season = s.almanac.seasons[0];
    const boxWeeks = s.almanac.games.map((g) => g.w).sort((a, b) => a - b);
    const playedWeeks = season.results.map((r) => r[0]);
    const playoffGames = season.bracket!.divisions.flatMap((d) =>
      d.rounds.flat().filter((n) => !n.isBye && n.winnerTeamId && (n.team1.id === s.userTeamId || n.team2.id === s.userTeamId))
    );
    const playoffBoxes = s.almanac.games.filter((g) => g.kind === 'P');
    playedWeeks.forEach((w) => expect(boxWeeks, `week ${w}`).toContain(w));
    expect(playoffBoxes.length).toBe(playoffGames.length);
  }, 300_000);
});
