import { describe, it, expect, vi } from 'vitest';

vi.mock('../../services/db', () => ({ persistSaveGame: vi.fn(async () => undefined) }));
import { useGameStore as store } from '../../store/gameStore';

const teams = () => [...store.getState().leagueTeams, ...store.getState().nationalLeagues.flatMap((l) => l.teams)];
const played = () => teams().reduce((s, t) => s + t.roster.reduce((a, p) => a + p.stats.gamesPlayed, 0), 0);

describe('stats of games played ahead', () => {
  it('counts them once, at Advance Week, even when the week is simulated again', () => {
    store.getState().newGame('MEDIUM', 'Georgia');
    for (let i = 0; i < 40 && store.getState().currentWeek < 8; i++) store.getState().advanceWeek();
    store.setState({ weekResults: null });
    const before = played();

    store.getState().runAhead();
    store.getState().setCoachingStaff(store.getState().coachingStaff); // drops the results
    const results = store.getState().runAhead();
    expect(played()).toBe(before);

    const lines = Object.values(results.games).reduce((s, g) => s + Object.values(g.lines ?? {}).reduce((a, l) => a + (l.gamesPlayed ?? 0), 0), 0);
    expect(lines).toBeGreaterThan(0);
    store.getState().advanceWeek();
    // Every line is added; only the coach's own game comes on top
    expect(played() - before).toBeGreaterThanOrEqual(lines);
    expect(played() - before).toBeLessThan(lines + 200);
  }, 120000);
});
