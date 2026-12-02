import { describe, it, expect, vi } from 'vitest';
import { generateDistrictTeams } from '../../generators/rosterGenerator';
import { applyGameResult, getTeamGameForWeek, roundRobinRounds, FIRST_NON_DISTRICT_WEEK, LAST_REGULAR_SEASON_WEEK } from '../scheduleEngine';
import { buildTexasLeague, findDistrict } from '../league';
import { classSchedule } from '../classLeague';
import { INTERSTATE_WEEK } from '../interstate';

// Keep the store's weekly auto-save away from IndexedDB in tests
vi.mock('../../services/db', () => ({ persistSaveGame: vi.fn(async () => undefined) }));
import { useGameStore } from '../../store/gameStore';

describe('Texas 6A league', () => {
  const { league, teams, userTeamId } = buildTexasLeague();

  it('has 4 regions, 32 districts and every program from the database', () => {
    expect(league.regions).toHaveLength(4);
    expect(league.regions.flatMap((r) => r.districts)).toHaveLength(32);
    expect(teams.length).toBeGreaterThanOrEqual(249); // UIL 2026-28 6A
    expect(new Set(teams.map((t) => t.id)).size).toBe(teams.length);
    expect(teams.find((t) => t.id === userTeamId)?.name).toBe('Austin Westlake');
    expect(findDistrict(league, userTeamId)?.name).toBe('25-6A');
  });

  it('gives powerhouse programs stronger rosters than low-prestige programs', () => {
    const avg = (list: typeof teams) =>
      list.flatMap((t) => t.roster.filter((p) => p.depthChartTier === 1)).reduce((s, p, _, a) => s + p.overallRating / a.length, 0);
    const elite = teams.filter((t) => t.prestige >= 90);
    const weak = teams.filter((t) => t.prestige <= 60);
    expect(avg(elite)).toBeGreaterThan(avg(weak) + 5);
  });
});

describe('League season schedule (Texas 6A on the class engine)', () => {
  const { league, teams } = buildTexasLeague();
  const schedule = classSchedule(league, teams, 2026, [INTERSTATE_WEEK]);
  const gamesFor = (teamId: string) => schedule.filter((g) => g.homeTeamId === teamId || g.awayTeamId === teamId);

  it('never books a team twice in the same week, uses only the regular-season weeks and leaves the out-of-state week open', () => {
    for (let week = 1; week <= 20; week++) {
      const ids = schedule.filter((g) => g.week === week).flatMap((g) => [g.homeTeamId, g.awayTeamId]);
      expect(new Set(ids).size).toBe(ids.length);
    }
    expect(schedule.every((g) => g.week >= FIRST_NON_DISTRICT_WEEK && g.week <= LAST_REGULAR_SEASON_WEEK)).toBe(true);
    expect(schedule.some((g) => g.week === INTERSTATE_WEEK)).toBe(false);
  });

  it('plays district opponents in district games and everyone else outside them, never twice, with a full district slate', () => {
    for (const team of teams) {
      const district = findDistrict(league, team.id)!;
      for (const game of gamesFor(team.id)) {
        const opponent = game.homeTeamId === team.id ? game.awayTeamId : game.homeTeamId;
        if (game.isDistrictGame) expect(district.teamIds).toContain(opponent);
        else expect(district.teamIds).not.toContain(opponent);
      }
      const opponents = gamesFor(team.id).map((g) => (g.homeTeamId === team.id ? g.awayTeamId : g.homeTeamId));
      expect(new Set(opponents).size).toBe(opponents.length);
      const districtGames = gamesFor(team.id).filter((g) => g.isDistrictGame).length;
      expect(districtGames).toBeGreaterThanOrEqual(Math.min(district.teamIds.length - 1, 7) - 1);
      expect(gamesFor(team.id).length).toBeGreaterThanOrEqual(7);
    }
    // Nearly everyone plays all nine in-state weeks (the out-of-state game is the tenth)
    expect(teams.filter((t) => gamesFor(t.id).length === 9).length / teams.length).toBeGreaterThan(0.9);
  });

  it('handles an odd number of teams with byes', () => {
    const rounds = roundRobinRounds(['a', 'b', 'c', 'd', 'e']);
    expect(rounds).toHaveLength(5);
    expect(rounds.flat()).toHaveLength(10); // every pair once
  });
});

describe('Recording results', () => {
  it('updates district standings fields and head-to-head only for district games', () => {
    const [a, b, c] = generateDistrictTeams();
    applyGameResult(a, b, 28, 7, true);
    expect(a.record.districtWins).toBe(1);
    expect(b.record.districtLosses).toBe(1);
    expect(a.record.districtPointDifferential).toBe(17); // capped at +17
    expect(a.record.headToHeadHistory[b.id].won).toBe(true);
    expect(b.record.headToHeadHistory[a.id].won).toBe(false);

    applyGameResult(c, a, 10, 3, false);
    expect(c.record.wins).toBe(1);
    expect(c.record.districtWins).toBe(0);
    expect(a.record.losses).toBe(1);
    expect(a.record.districtLosses).toBe(0);
  });
});

describe('Playing a season through the store', () => {
  it('faces a different opponent each game week and records every game in the league', () => {
    useGameStore.getState().startNewSeason();
    const { userTeamId } = useGameStore.getState();

    const opponents: string[] = [];
    while (useGameStore.getState().currentWeek <= LAST_REGULAR_SEASON_WEEK) {
      const { seasonSchedule, currentWeek } = useGameStore.getState();
      const game = getTeamGameForWeek(seasonSchedule, currentWeek, userTeamId);
      if (game) opponents.push(game.homeTeamId === userTeamId ? game.awayTeamId : game.homeTeamId);
      useGameStore.getState().advanceWeek();
    }

    const { leagueTeams, league, seasonSchedule, playoffBracket } = useGameStore.getState();
    expect(opponents.length).toBeGreaterThanOrEqual(9);
    expect(new Set(opponents).size).toBe(opponents.length);
    expect(seasonSchedule.every((g) => g.homeScore !== undefined)).toBe(true);

    for (const district of league!.regions.flatMap((r) => r.districts)) {
      const teams = leagueTeams.filter((t) => district.teamIds.includes(t.id));
      const wins = teams.reduce((s, t) => s + t.record.districtWins, 0);
      const losses = teams.reduce((s, t) => s + t.record.districtLosses, 0);
      expect(wins).toBe(losses);
    }
    expect(playoffBracket?.divisions).toHaveLength(2);
  }, 120000);
});
