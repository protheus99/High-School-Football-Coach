import { DefensiveScheme, OffensiveScheme, ScheduledGame, Team } from '../types/game';
import { teamsFor, type StateTeamData, type TeamDistrict, type TeamSchool } from '../data/teamData';
import { topClassName } from '../data/topClasses';
import { generateDistrictTeams } from '../generators/rosterGenerator';
import { nameProfileForCity } from '../generators/names';
import { classRulesFor, ClassRules } from './classRules';
import { buildClassPlayoffs, ClassDistrict, generateClassSchedule } from './classSeason';
import type { GameWorld, LeagueDistrict, LeagueRegion, LeagueStructure, StateSchoolEntry } from './league';
import type { PlayoffBracketState } from './playoffEngine';
import { rulesForState } from './stateRules';

// ---------------------------------------------------------------------------
// Leagues built from the team data (src/data/teams): every state's every class, played on the generalized engine in
// classSeason.ts with its rules from src/data/stateClassRules.ts.
// ---------------------------------------------------------------------------

/**
 * The class a team plays in, for the screens: its class in the team data (a save from before classes: its state's top
 * class). The stored `classification` isn't trusted: saves before the expansion hold '6A' for every team.
 */
export const teamClassLabel = (team: Pick<Team, 'className' | 'state'>): string =>
  team.className ?? topClassName(team.state ?? 'Texas') ?? rulesForState(team.state).classification;

/** Schools per group when a class has no district data (the size of a typical district). */
const GROUP_SIZE = 8;

/**
 * Real districts where the data has them. A class with none is grouped in list order (the lists run in district and
 * geographic order): into as many districts as its playoff field implies (a district-finish class) or groups of about
 * eight. Schools with no district join the smallest named district. Grouped districts are marked synthetic, so the
 * screens never show a district name the data doesn't have.
 */
export function groupUnnamedDistricts(districts: TeamDistrict[], rules?: ClassRules): { name: string; schools: TeamSchool[]; synthetic: boolean }[] {
  const named = districts.filter((d) => d.name).map((d) => ({ name: d.name, schools: [...d.schools], synthetic: false }));
  const blank = districts.filter((d) => !d.name).flatMap((d) => d.schools);
  if (blank.length === 0) return named;
  if (named.length > 0) {
    blank.forEach((s) => named.reduce((a, b) => (b.schools.length < a.schools.length ? b : a)).schools.push(s));
    return named;
  }
  const p = rules?.playoffs;
  const byField = p?.format === 'DISTRICT_FINISH' && p.fieldSize && p.qualifiersPerDistrict ? Math.ceil(p.fieldSize / p.qualifiersPerDistrict) : Math.round(blank.length / GROUP_SIZE);
  const count = Math.max(1, Math.min(byField, Math.floor(blank.length / 3)));
  const label = rules?.districtLabel ?? 'District';
  return Array.from({ length: count }, (_, i) => ({
    name: `${label} ${i + 1}`,
    schools: blank.slice(Math.round((i * blank.length) / count), Math.round(((i + 1) * blank.length) / count)),
    synthetic: true
  }));
}

/** The league's districts as the season engine reads them. */
export function classDistrictsOf(league: LeagueStructure, teams: Team[]): ClassDistrict[] {
  const byId = new Map(teams.map((t) => [t.id, t]));
  return league.regions.flatMap((r) =>
    r.districts.map((d) => ({ name: d.name, synthetic: d.synthetic, teams: d.teamIds.map((id) => byId.get(id)).filter((t): t is Team => t !== undefined) }))
  );
}

/** A rough count of a class's playoff rounds from its data (its listed rounds, else enough for its field; the calendar has six).
 *  Leagues carry the real count (classPlayoffRounds); this stands in for one saved without it. */
export const estimatedClassRounds = (rules: ClassRules): number =>
  Math.max(1, Math.min(6, rules.playoffs.rounds.length || Math.ceil(Math.log2(rules.playoffs.fieldSize ?? 16))));

/** A class's rules for the league (undefined for a save's league before adoptClassLeague). */
export const leagueClassRules = (league?: LeagueStructure): ClassRules | undefined => (league?.className && league.state ? classRulesFor(league.state, league.className) : undefined);

export interface ClassWorldOptions {
  light?: boolean; // light teams (another class played in the background)
  userPrestige?: (dataPrestige: number) => number; // a scenario sets the coach's program's starting prestige
  skip?: (school: TeamSchool) => boolean; // schools left out (the background world: those already in the coach's league)
}

/** Border towns lean Hispanic in the generated names (nameProfileForCity): a district where most schools are in one. */
const districtNameProfile = (schools: TeamSchool[], state: string) => {
  const border = schools.filter((s) => nameProfileForCity(s.city, state) === 'BORDER').length;
  return border * 2 > schools.length ? 'BORDER' : 'DEFAULT';
};

/** The state-agnostic part of a team built from a school's data. */
function applySchool(team: Team, s: TeamSchool, className: string) {
  team.id = s.id;
  team.className = className;
  team.classification = className;
  if (s.shortName) team.shortName = s.shortName;
  if (s.city) team.city = s.city;
  if (s.colorsConfirmed === false) team.colorsConfirmed = false;
}

/**
 * One class of one state as a game world: its districts (or grouped districts) of schools, with the user at the school
 * whose id (or, failing that, name) is given. `userSchool` defaults to the class's strongest program.
 */
export function buildClassWorld(data: StateTeamData, className: string, userSchool?: string, options: ClassWorldOptions = {}): GameWorld {
  const cls = data.classes.find((c) => c.className === className);
  if (!cls) throw new Error(`${data.state} has no class ${className}`);
  const rules = classRulesFor(data.state, className);
  const teams: Team[] = [];
  const skip = options.skip && ((s: TeamSchool) => s.id !== userSchool && s.name !== userSchool && options.skip!(s));
  const source = skip ? cls.districts.map((d) => ({ ...d, schools: d.schools.filter((s) => !skip(s)) })).filter((d) => d.schools.length > 0) : cls.districts;
  const districts = groupUnnamedDistricts(source, rules).map((d, i) => {
    const districtId = `${data.state}_${className}_d${i + 1}`.toLowerCase().replace(/[^a-z0-9_]+/g, '_');
    const built = generateDistrictTeams(
      districtId,
      d.schools.map((s) => ({
        name: s.name,
        mascot: s.mascot ?? '',
        primary: s.primaryColor,
        secondary: s.secondaryColor,
        prestige: options.userPrestige && (s.id === userSchool || s.name === userSchool) ? options.userPrestige(s.prestige) : s.prestige,
        offenseScheme: s.offenseScheme as OffensiveScheme,
        defenseScheme: s.defenseScheme as DefensiveScheme
      })),
      { talentFromPrestige: true, state: data.state, light: options.light, nameProfile: districtNameProfile(d.schools, data.state) }
    );
    built.forEach((t, k) => applySchool(t, d.schools[k], className));
    teams.push(...built);
    return { id: districtId, name: d.name, ...(d.synthetic && { synthetic: true }), teamIds: built.map((t) => t.id) };
  });
  const user =
    teams.find((t) => t.id === userSchool) ?? teams.find((t) => t.name === userSchool) ?? [...teams].sort((a, b) => b.prestige - a.prestige)[0];
  const body = rules?.governingBody ?? '';
  const league: LeagueStructure = {
    name: `${body} ${/^\d+A$/.test(className) ? 'Class ' : ''}${className}`.trim(),
    state: data.state,
    className,
    splitDivisions: false,
    regions: uilRegions(data.state, districts) ?? [{ name: className, districts }]
  };
  league.playoffRounds = classPlayoffRounds(league, teams);
  return { league, teams, userTeamId: user.id };
}

/**
 * Texas' UIL classes in their four regions (districts in number order, a quarter each: 6A's districts 1-8 are Region 1).
 * A region is where a Texas program recruits against its neighbors; the rest of the state's prospects are the State
 * list (widePool.ts). Other states' classes are one region.
 */
function uilRegions(state: string, districts: LeagueDistrict[]): LeagueRegion[] | undefined {
  const num = (d: LeagueDistrict) => Number(/^(\d+)-/.exec(d.name)?.[1]);
  if (state !== 'Texas' || districts.length < 8 || districts.some((d) => !num(d))) return undefined;
  const per = Math.ceil(Math.max(...districts.map(num)) / 4);
  const sorted = [...districts].sort((a, b) => num(a) - num(b));
  return [1, 2, 3, 4].map((r) => ({ name: `Region ${r}`, districts: sorted.filter((d) => Math.ceil(num(d) / per) === r) })).filter((r) => r.districts.length > 0);
}

/** A state's top class as a game world (Texas 6A, Ohio D1): from its team data, or the bundled top class. */
export function buildTopClassWorld(state: string, userSchool?: string, options: ClassWorldOptions = {}): GameWorld {
  const data = teamsFor(state);
  const className = topClassName(state);
  if (!data || !className) throw new Error(`${state} teams are not loaded`);
  return buildClassWorld(data, className, userSchool, options);
}

/**
 * A save from before every class came from the team data: its league is its state's top class, played since on the
 * state's own hand-written rules. It plays on as that class (same teams, districts and ids), on the class engine.
 */
export function adoptClassLeague(league: LeagueStructure, teams: Team[]): void {
  if (league.className) return;
  const className = topClassName(league.state) ?? topClassName('Texas')!;
  league.className = className;
  teams.forEach((t) => {
    t.className ??= className;
    t.classification = t.className;
  });
  league.playoffRounds = classPlayoffRounds(league, teams);
}

/**
 * The playoff rounds a class league will play, before its season: its playoff selection run on the league as it is (the
 * field's size depends on its districts and rules, not on results). The schedule shows this many playoff weeks.
 */
export const classPlayoffRounds = (league: LeagueStructure, teams: Team[]): number => (leagueClassRules(league) ? classPlayoffs(league, teams, []).roundNames.length : 0);

/** A class league's regular season. */
export function classSchedule(league: LeagueStructure, teams: Team[], year: number, reservedWeeks: number[] = []): ScheduledGame[] {
  const rules = leagueClassRules(league);
  if (!rules) throw new Error(`no class rules for ${league.state} ${league.className}`);
  return generateClassSchedule(classDistrictsOf(league, teams), rules, year, { reservedWeeks });
}

/**
 * A class league's playoffs. Illinois' post-season classing needs every class's teams at once: a single class is
 * played by the win line (3 wins, then points) among its own teams.
 */
export function classPlayoffs(league: LeagueStructure, teams: Team[], schedule: ScheduledGame[], excludeTeamIds: string[] = []): PlayoffBracketState {
  const rules = leagueClassRules(league);
  if (!rules) throw new Error(`no class rules for ${league.state} ${league.className}`);
  return buildClassPlayoffs(classDistrictsOf(league, teams), rules, schedule, { excludeTeamIds }).bracket;
}

/** A school picked in a class built from the team data (the id is stable; names repeat within some classes). */
export interface ClassTarget {
  className: string;
  schoolId: string;
}

export function classSchoolPrestige(data: StateTeamData, target: ClassTarget): number | undefined {
  for (const d of data.classes.find((c) => c.className === target.className)?.districts ?? []) {
    const s = d.schools.find((x) => x.id === target.schoolId);
    if (s) return s.prestige;
  }
  return undefined;
}

/** A class's schools. */
const playingSchools = (data: StateTeamData, className: string): TeamSchool[] =>
  data.classes.find((c) => c.className === className)?.districts.flatMap((d) => d.schools) ?? [];

/** New Game's random school for a difficulty (its prestige band), or the closest programs when the class has none in it. */
export function pickClassSchool(data: StateTeamData, className: string, difficulty: 'EASY' | 'MEDIUM' | 'HARD'): TeamSchool {
  const band = { EASY: [90, 100], MEDIUM: [80, 89], HARD: [60, 79] }[difficulty];
  const all = playingSchools(data, className);
  const fits = all.filter((s) => s.prestige >= band[0] && s.prestige <= band[1]);
  const mid = (band[0] + band[1]) / 2;
  const pool = fits.length > 0 ? fits : [...all].sort((a, b) => Math.abs(a.prestige - mid) - Math.abs(b.prestige - mid)).slice(0, 3);
  return pool[Math.floor(Math.random() * pool.length)];
}

/** A class's schools as the New Game search lists them. */
export function classSchools(data: StateTeamData, className: string): StateSchoolEntry[] {
  return (data.classes.find((c) => c.className === className)?.districts ?? []).flatMap((d) =>
    d.schools.map((s) => ({
      id: s.id,
      name: s.name,
      mascot: s.mascot ?? '',
      ...(s.city && { city: s.city }),
      district: d.name,
      prestige: s.prestige,
      primaryColor: s.primaryColor,
      ...(s.colorsConfirmed === false && { colorsConfirmed: false }),
      offenseScheme: s.offenseScheme,
      defenseScheme: s.defenseScheme
    }))
  );
}
