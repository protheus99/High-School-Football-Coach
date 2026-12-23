import { describe, it, expect, vi } from 'vitest';

vi.mock('../../services/db', () => ({ persistSaveGame: vi.fn(async () => undefined) }));
import { useGameStore, preseasonWorld } from '../../store/gameStore';
import { buildGoals } from '../preseason';
import { weeklyCpIncome, winBonus } from '../coachPoints';
import { pledgeWeeklyCp, sponsorWeeklyCp } from '../seasonGoals';
import { fieldSponsors, SPONSORS } from '../sponsors';

const store = useGameStore;
const clearDilemmas = () => {
  let guard = 0;
  while (store.getState().activeDilemma && guard++ < 5) store.getState().resolveDilemma(store.getState().activeDilemma!.choices[0]);
};

describe('Every Phase 5 payout reaches coach points in a real season', () => {
  it('pays the allowance, wins, pledge, sponsors on home games and game fees to the coach point, week by week', () => {
    store.getState().newGame('MEDIUM', 'Georgia');
    while (store.getState().currentWeek < 3) {
      clearDilemmas();
      store.getState().advanceWeek();
    }
    clearDilemmas();
    const s0 = store.getState();
    store.getState().setSeasonGoals(buildGoals(preseasonWorld(s0), s0.currentYear, 'solid', 'ineligible', { lastYearWins: null, lastYearGpa: null }));
    store.getState().setSponsors(['granite', 'granite']); // the same sponsor in both spots

    const paid = { pledge: 0, sponsors: 0, fees: 0 };
    let checked = 0;
    for (let guard = 0; guard < 25 && !store.getState().isBanquetActive; guard++) {
      clearDilemmas();
      const before = store.getState();
      const week = before.currentWeek;
      if (week > 17) break;
      const cp = before.coachPoints;
      store.getState().advanceWeek();
      const after = store.getState();
      const team = after.leagueTeams.find((t) => t.id === after.userTeamId)!;
      const game = [...after.seasonSchedule, ...after.interstateGames].find((g) => g.week === week && (g.homeTeamId === after.userTeamId || g.awayTeamId === after.userTeamId));
      const played = !!game && game.homeScore !== undefined;
      const won = played && (game!.homeTeamId === after.userTeamId ? game!.homeScore! > game!.awayScore! : game!.awayScore! > game!.homeScore!);
      const home = !!game && game.homeTeamId === after.userTeamId;
      const pledge = pledgeWeeklyCp(after.seasonGoals!.pledge, week + 1);
      const sponsors = played ? sponsorWeeklyCp(2, week, home) : 0;
      const fee = played && !game!.isDistrictGame ? (after.preseason?.fees?.[game!.gameId] ?? 0) : 0;
      const expected = weeklyCpIncome(week + 1, after.coachTalents, team.programMeters.schoolBoardTrust, { win: won ? 'regular' : undefined }) + pledge + sponsors + fee;
      expect(after.coachPoints - cp, `week ${week} → ${week + 1}`).toBe(expected);
      paid.pledge += pledge;
      paid.sponsors += sponsors;
      paid.fees += fee;
      checked++;
    }
    expect(checked).toBeGreaterThan(12);
    // Arriving at weeks 4 to 18 on the Solid pledge, ₡10 each, and ₡20 on every home game from week 8
    expect(paid.pledge).toBe(10 * 15);
    expect(paid.sponsors).toBeGreaterThanOrEqual(20 * 3);
    expect(paid.sponsors % 20).toBe(0);
    expect(store.getState().preseason?.sponsors).toEqual(['granite', 'granite']);
  });

  it('shows the coach sponsors on a home field and the host town’s own on the road', () => {
    expect(fieldSponsors('me', 'me', ['maple', null])).toEqual([SPONSORS.find((s) => s.id === 'maple'), null]);
    const road = fieldSponsors('them', 'me', ['maple', 'owl']);
    expect(road[0]).not.toBeNull();
    expect(road).toEqual(fieldSponsors('them', 'me', undefined));
    expect(road[0]).not.toBe(road[1]);
    expect(winBonus(false, [])).toBe(10);
  });
});
