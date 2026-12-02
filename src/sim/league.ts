import { Team } from '../types/game';
import { generateDistrictTeams, NEIGHBOR_DISTRICT_SCHOOLS, PLAYOFF_REGION_DISTRICT_SCHOOLS } from '../generators/rosterGenerator';
import { OFF_SEASON_WEEKS, STATE_FINAL_WEEK } from './scheduleEngine';
import { buildTopClassWorld, estimatedClassRounds, leagueClassRules } from './classLeague';

export interface LeagueDistrict {
  id: string;
  name: string;
  area?: string;
  teamIds: string[];
  synthetic?: boolean; // the data has no district for these schools: they were grouped in list order (the name is a placeholder)
}

export interface LeagueRegion {
  name: string;
  area?: string;
  districts: LeagueDistrict[];
}

/** The game world: one class of one state, as regions of districts. */
export interface LeagueStructure {
  name: string;
  state: string;
  className?: string; // the team data's class (played by classSeason.ts); unset only in saves from before (adoptClassLeague)
  playoffRounds?: number; // a class league's playoff rounds, from a dry run of its playoff selection when it was built
  splitDivisions: boolean;
  regions: LeagueRegion[];
}

export const DEFAULT_USER_SCHOOL = 'Austin Westlake';

export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';

/** New Game: the school's prestige range for each difficulty (stronger programs are easier). */
export const DIFFICULTY_PRESTIGE: Record<Difficulty, { min: number; max: number }> = {
  EASY: { min: 90, max: 100 },
  MEDIUM: { min: 80, max: 89 },
  HARD: { min: 60, max: 79 }
};

/** A school in a class, as the New Game search lists it. */
export interface StateSchoolEntry {
  id?: string; // a school from the team data: its stable id (names repeat within some classes)
  name: string;
  mascot: string;
  city?: string;
  district: string; // '' when the data has none
  prestige: number;
  primaryColor: string;
  colorsConfirmed?: boolean;
  offenseScheme: string;
  defenseScheme: string;
}

/** The New Game difficulty a school's prestige corresponds to (for a career at a school the coach picked). */
export function difficultyForPrestige(prestige: number): Difficulty {
  return prestige >= DIFFICULTY_PRESTIGE.EASY.min ? 'EASY' : prestige >= DIFFICULTY_PRESTIGE.MEDIUM.min ? 'MEDIUM' : 'HARD';
}

/** A built game world and the team the user coaches. */
export interface GameWorld {
  league: LeagueStructure;
  teams: Team[];
  userTeamId: string;
}

/** Texas 6A, the default world (tests, and a store started without one). */
export function buildTexasLeague(userSchool = DEFAULT_USER_SCHOOL): GameWorld {
  return buildTopClassWorld('Texas', userSchool);
}

/**
 * A smaller world around a saved district (saves from before whole leagues were saved): the district, a neighboring
 * district for non-district games, and two more districts for a 16-team bracket. adoptClassLeague then gives it a class.
 */
export function buildCustomLeague(imported: Team[], districtName = 'Custom District'): { league: LeagueStructure; teams: Team[] } {
  const neighbor = generateDistrictTeams('tx_6a_d25', NEIGHBOR_DISTRICT_SCHOOLS);
  const [regionC, regionD] = PLAYOFF_REGION_DISTRICT_SCHOOLS.map((schools, i) => generateDistrictTeams(`tx_6a_d${27 + i}`, schools));
  const district = (id: string, name: string, teams: Team[]): LeagueDistrict => ({ id, name, teamIds: teams.map((t) => t.id) });
  return {
    league: {
      name: districtName,
      state: imported[0]?.state ?? 'Texas',
      splitDivisions: false,
      regions: [
        { name: 'Region 1', districts: [district(imported[0]?.districtId ?? 'custom', districtName, imported), district('tx_6a_d25', 'District 25-6A', neighbor)] },
        { name: 'Region 2', districts: [district('tx_6a_d27', 'District 27-6A', regionC), district('tx_6a_d28', 'District 28-6A', regionD)] }
      ]
    },
    teams: [...imported, ...neighbor, ...regionC, ...regionD]
  };
}

/** Region -> district -> team objects, in league order. */
export function leagueRegionTeams(league: LeagueStructure, teams: Team[]): Team[][][] {
  const byId = new Map(teams.map((t) => [t.id, t]));
  return league.regions.map((region) =>
    region.districts.map((district) => district.teamIds.map((id) => byId.get(id)).filter((t): t is Team => t !== undefined))
  );
}

export function findDistrict(league: LeagueStructure, teamId: string): LeagueDistrict | undefined {
  for (const region of league.regions) {
    const district = region.districts.find((d) => d.teamIds.includes(teamId));
    if (district) return district;
  }
  return undefined;
}

/** The name of the team's district, or undefined when the data has none (a grouped district's name is only a placeholder). */
export function districtNameOf(league: LeagueStructure, teamId: string): string | undefined {
  const d = findDistrict(league, teamId);
  return d && !d.synthetic && d.name ? d.name : undefined;
}

export function findRegion(league: LeagueStructure, teamId: string): LeagueRegion | undefined {
  return league.regions.find((region) => region.districts.some((d) => d.teamIds.includes(teamId)));
}

/** The league's playoff rounds: set when its playoffs are seeded; until then, the dry run's (older saves: the data's estimate). */
export function playoffRoundCount(league: LeagueStructure): number {
  const classRules = leagueClassRules(league);
  return league.playoffRounds ?? (classRules ? estimatedClassRounds(classRules) : 5);
}

/** Pre season, camp and regular season + playoff rounds + the banquet week + the off season. */
export function seasonLength(league: LeagueStructure): number {
  void league; // the same for every state: the title games share week 23
  return STATE_FINAL_WEEK + 1 + OFF_SEASON_WEEKS;
}
