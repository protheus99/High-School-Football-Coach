import { describe, it, expect, vi } from 'vitest';

vi.mock('../../services/db', () => ({ persistSaveGame: vi.fn(async () => undefined) }));
import { useGameStore } from '../../store/gameStore';
import { buildPreview } from '../seasonPreview';

const store = useGameStore;
const playUntil = (done: () => boolean) => {
  let guard = 0;
  while (!done() && guard++ < 120) {
    const s = store.getState();
    if (s.activeDilemma) s.resolveDilemma(s.activeDilemma.choices[0]);
    if (store.getState().isBanquetActive) store.getState().finishBanquet();
    else store.getState().advanceWeek();
  }
};

describe('Season preview', () => {
  it('is "meet your team" in the first season, then compares with last season', () => {
    store.getState().newGame('MEDIUM', 'Georgia');
    playUntil(() => store.getState().currentWeek >= 3);
    let s = store.getState();
    let team = s.leagueTeams.find((t) => t.id === s.userTeamId)!;
    const first = buildPreview(team, s.preseasonPrior, s.polls?.teamRanks?.[s.userTeamId], s.currentYear);
    expect(s.preseasonPrior).toBeNull();
    expect(first.firstSeason).toBe(true);
    expect(first.unitChange).toBeNull();
    expect(first.topPlayers).toHaveLength(5);
    expect(first.softest && first.strongest).toBeTruthy();

    const year = s.currentYear;
    playUntil(() => store.getState().currentYear === year + 1 && store.getState().currentWeek >= 3);
    s = store.getState();
    team = s.leagueTeams.find((t) => t.id === s.userTeamId)!;
    expect(s.preseasonPrior?.year).toBe(year);
    const v = buildPreview(team, s.preseasonPrior, s.polls?.teamRanks?.[s.userTeamId], s.currentYear);
    expect(v.firstSeason).toBe(false);
    expect(v.lastSeason?.record).toMatch(/^\d+-\d+$/);
    expect(v.unitChange).not.toBeNull();
    expect(v.graduated.length).toBeGreaterThan(5);
    expect(v.graduated.every((p) => p.cls === 'Senior')).toBe(true);
    expect(v.newFaces.every((p) => !s.preseasonPrior!.players.some((q) => q.id === p.id))).toBe(true);
    expect(v.returning + v.newcomers).toBe(team.roster.length);
    expect(v.returningStarters).toBeLessThanOrEqual(v.starters);
  });
});
