import { describe, it, expect, vi } from 'vitest';
import { LAST_REGULAR_SEASON_WEEK, simulateRegularSeason } from '../scheduleEngine';
import { buildCustomLeague, buildTexasLeague, leagueRegionTeams, LeagueStructure } from '../league';
import { advancePlayoffRound, buildPlayoffBracket } from '../playoffEngine';
import { generateDistrictTeams } from '../../generators/rosterGenerator';
import { Team } from '../../types/game';

vi.mock('../../services/db', () => ({ persistSaveGame: vi.fn(async () => undefined) }));
import { useGameStore } from '../../store/gameStore';

function playedWorld(build: () => { league: LeagueStructure; teams: Team[] }) {
  const { league, teams } = build();
  const regions = leagueRegionTeams(league, teams);
  simulateRegularSeason(regions, 2026);
  return { league, teams, regions: league.regions.map((r, i) => ({ name: r.name, districts: regions[i] })) };
}

describe('Custom-world playoffs', () => {
  it('build a single 16-team bracket with four rounds', () => {
    const { league, regions } = playedWorld(() => buildCustomLeague(generateDistrictTeams('custom', undefined), 'Custom'));
    let state = buildPlayoffBracket(regions, { splitDivisions: league.splitDivisions });
    expect(state.divisions).toHaveLength(1);
    expect(state.roundNames).toEqual(['BI_DISTRICT', 'AREA', 'REGIONAL_FINAL', 'STATE_FINAL']);
    expect(new Set(state.divisions[0].rounds[0].flatMap((n) => [n.team1.id, n.team2.id])).size).toBe(16);
    for (let i = 0; i < 4; i++) state = advancePlayoffRound(state);
    expect(state.divisions[0].championTeamId).toBeTruthy();
  });
});

describe('Postseason through the store', () => {
  it('runs the Texas playoffs in weeks 18-23 and reaches the banquet in week 24', () => {
    useGameStore.getState().startNewSeason();
    while (!useGameStore.getState().isBanquetActive && useGameStore.getState().currentWeek < 40) {
      useGameStore.getState().advanceWeek();
    }
    const { playoffBracket, isBanquetActive, currentWeek } = useGameStore.getState();
    expect(isBanquetActive).toBe(true);
    expect(currentWeek).toBe(LAST_REGULAR_SEASON_WEEK + 6 + 1);
    expect(playoffBracket?.isPlayoffsActive).toBe(false);
    playoffBracket!.divisions.forEach((d) => expect(d.championTeamId).toBeTruthy());
  }, 120000);
});

describe('Byes when a district is short of qualifiers', () => {
  it('gives the paired team a bye and still crowns a champion in every division', () => {
    const { regions } = playedWorld(buildTexasLeague);
    // State bans leave one district with only three eligible teams
    const district = regions[0].districts[1];
    const banned = district.slice(3).map((t) => t.id);
    let state = buildPlayoffBracket(regions, { splitDivisions: true, excludeTeamIds: banned });
    state.divisions.forEach((d) => expect(d.rounds[0]).toHaveLength(32));
    const byes = state.divisions.flatMap((d) => d.rounds[0]).filter((n) => n.isBye);
    expect(byes.length).toBeGreaterThan(0);
    byes.forEach((n) => expect(n.winnerTeamId).toBe(n.team1.id));
    for (let round = 0; round < 6; round++) state = advancePlayoffRound(state);
    state.divisions.forEach((d) => expect(d.championTeamId).toBeTruthy());
  });
});
