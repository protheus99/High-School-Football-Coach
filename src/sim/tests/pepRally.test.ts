import { describe, expect, it, vi } from 'vitest';
import { RALLIES } from '../pepRally';
import { generateDistrictTeams } from '../../generators/rosterGenerator';

vi.mock('../../services/db', () => ({ persistSaveGame: vi.fn(async () => undefined) }));
import { useGameStore } from '../../store/gameStore';

const store = useGameStore;
const me = () => store.getState().leagueTeams.find((t) => t.id === store.getState().userTeamId)!;

describe('Pep rally', () => {
  it('has three choices, all good, only the breakfast costs', () => {
    expect(RALLIES).toHaveLength(3);
    RALLIES.forEach((r) => expect(r.edge).toBeGreaterThan(0));
    expect(RALLIES.filter((r) => r.cost > 0).map((r) => [r.id, r.cost])).toEqual([['BOOSTERS', 15]]);
    expect(Math.max(...RALLIES.map((r) => r.edge))).toBeLessThanOrEqual(0.5);
  });
  it('sets a one-week edge, charges the breakfast, and clears at Advance Week', () => {
    generateDistrictTeams();
    store.getState().newGame('MEDIUM', 'Georgia');
    const cp = store.getState().coachPoints;
    const rating = me().programMeters.boosterApproval;
    store.getState().holdPepRally('BOOSTERS');
    expect(me().rallyEdge).toBe(0.25);
    expect(store.getState().coachPoints).toBe(cp - 15);
    expect(me().programMeters.boosterApproval).toBe(Math.min(100, rating + 4));
    expect(store.getState().pepRally).toMatchObject({ choice: 'BOOSTERS', week: store.getState().currentWeek });
    store.getState().advanceWeek();
    expect(me().rallyEdge).toBeUndefined();
  });
  it('the seniors’ talk earns the senior starters a little college exposure', () => {
    store.getState().newGame('MEDIUM', 'Georgia');
    const seniors = () => me().roster.filter((p) => p.classYear === 'Senior' && p.depthChartTier === 1);
    const before = seniors().map((p) => p.recruiting.exposure ?? 0);
    expect(before.length).toBeGreaterThan(0);
    store.getState().holdPepRally('SENIORS');
    seniors().forEach((p, i) => expect(p.recruiting.exposure).toBe(before[i] + 1));
  });
  it('a skip changes nothing but remembers the answer', () => {
    store.getState().newGame('MEDIUM', 'Georgia');
    const cp = store.getState().coachPoints;
    store.getState().holdPepRally('SKIP');
    expect(me().rallyEdge).toBeUndefined();
    expect(store.getState().coachPoints).toBe(cp);
    expect(store.getState().pepRally?.choice).toBe('SKIP');
  });
});
