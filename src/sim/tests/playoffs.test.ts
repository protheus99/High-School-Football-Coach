import { describe, it, expect, vi } from 'vitest';
import { LAST_REGULAR_SEASON_WEEK } from '../scheduleEngine';
import { buildCustomLeague, buildTexasLeague, GameWorld, LeagueStructure } from '../league';
import { adoptClassLeague, classDistrictsOf, classPlayoffs, classSchedule } from '../classLeague';
import { playClassSchedule } from '../classSeason';
import { advancePlayoffRound, PlayoffBracketState } from '../playoffEngine';
import { generateDistrictTeams } from '../../generators/rosterGenerator';
import { Team } from '../../types/game';

vi.mock('../../services/db', () => ({ persistSaveGame: vi.fn(async () => undefined) }));
import { useGameStore } from '../../store/gameStore';

/** A league with its regular season played on the class engine. */
function playedWorld(world: Pick<GameWorld, 'league' | 'teams'>) {
  const { league, teams } = world;
  const schedule = classSchedule(league, teams, 2026);
  playClassSchedule(teams, schedule);
  return { league, teams, schedule };
}

const playOut = (bracket: PlayoffBracketState) => {
  let state = bracket;
  for (let i = 0; i < 8 && state.isPlayoffsActive; i++) state = advancePlayoffRound(state);
  return state;
};

describe('A saved district from before whole leagues were saved', () => {
  it("plays its state's top-class playoffs to a champion", () => {
    const custom = buildCustomLeague(generateDistrictTeams('custom', undefined), 'Custom') as { league: LeagueStructure; teams: Team[] };
    adoptClassLeague(custom.league, custom.teams);
    expect(custom.league.className).toBe('6A');
    const { league, teams, schedule } = playedWorld(custom);
    const state = playOut(classPlayoffs(league, teams, schedule));
    expect(state.isPlayoffsActive).toBe(false);
    state.divisions.forEach((d) => expect(teams.some((t) => t.id === d.championTeamId)).toBe(true));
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

describe('Teams kept out of the playoffs', () => {
  it('a postseason ban leaves a district short: its places go unfilled or to byes, and every division crowns a champion', () => {
    const { league, teams, schedule } = playedWorld(buildTexasLeague());
    // State bans leave one district with only three eligible teams
    const district = classDistrictsOf(league, teams)[1];
    const banned = district.teams.slice(3).map((t) => t.id);
    const bracket = classPlayoffs(league, teams, schedule, banned);
    const entered = bracket.divisions.flatMap((d) => d.rounds[0]).flatMap((n) => [n.team1.id, n.team2.id]);
    banned.forEach((id) => expect(entered).not.toContain(id));
    const state = playOut(bracket);
    state.divisions.forEach((d) => {
      expect(d.championTeamId).toBeTruthy();
      expect(banned).not.toContain(d.championTeamId);
    });
  });
});
