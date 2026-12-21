import type { Player, PlayerStats, Position } from '../types/game';
import type { LightLeague } from './nationalWorld';
import { createEmptyPlayerStats } from './playerStats';

/**
 * The save diet (Phase 1, T7). The other states' light teams keep about ten stat leaders each, and a full `Player` is
 * ~1.2 KB of JSON: they were 2.7 of a save's 5.8 MB. The macro sim never reads their blocking, kicking or personality
 * numbers, their academics or their parents, so a save keeps what the screens and rankings use (name, position, class,
 * rating, stars, speed, strength, agility, the season's stats) and the rest is filled with plain defaults on load.
 * Light teams that were given a full roster (the coach's out-of-state opponents) are kept whole.
 */

export type SlimPlayer = [id: string, first: string, last: string, pos: Position, cls: Player['classYear'], age: number, ovr: number, pot: Player['potential'], tier: Player['depthChartTier'], stars: Player['recruiting']['starRating'], speed: number, strength: number, agility: number, stats: Partial<PlayerStats>, extra?: Partial<Player>];

export type SlimLightLeague = Omit<LightLeague, 'teams'> & { teams: (Omit<LightLeague['teams'][number], 'roster'> & { roster: SlimPlayer[] | Player[]; slim?: true })[] };

const isSlim = (roster: unknown[]): roster is SlimPlayer[] => roster.length > 0 && Array.isArray(roster[0]);

/** A save's light leagues, light players in their short form. Does not change the game's leagues. */
export function slimLightLeagues(leagues: LightLeague[]): SlimLightLeague[] {
  return leagues.map((l) => ({
    ...l,
    teams: l.teams.map((t) => {
      if (t.lightRating === undefined) return t;
      const roster: SlimPlayer[] = t.roster.map((p) => {
        const stats: Partial<PlayerStats> = {};
        (Object.keys(p.stats) as (keyof PlayerStats)[]).forEach((k) => p.stats[k] && (stats[k] = p.stats[k]));
        // Fields a light player normally lacks but may have gained (a number from an older build, a second position) ride along
        const extra: Partial<Player> = {};
        if (p.secondaryPosition) extra.secondaryPosition = p.secondaryPosition;
        if (p.depthOrder !== undefined) extra.depthOrder = p.depthOrder;
        if (p.joinedYear !== undefined) extra.joinedYear = p.joinedYear;
        // A light player now has a career: the seasons behind him ride along (empty totals are left out)
        if (p.careerStats && Object.values(p.careerStats).some((v) => v)) extra.careerStats = Object.fromEntries(Object.entries(p.careerStats).filter(([, v]) => v)) as unknown as Player['careerStats'];
        return [p.id, p.firstName, p.lastName, p.position, p.classYear, p.age, p.overallRating, p.potential, p.depthChartTier, p.recruiting.starRating, p.attributes.speed, p.attributes.strength, p.attributes.agility, stats, ...(Object.keys(extra).length ? [extra] : [])] as SlimPlayer;
      });
      return { ...t, roster, slim: true as const };
    })
  }));
}

const ATTRIBUTE_DEFAULT = 50;

/** A short player back to a whole one: the numbers nothing reads are plain defaults. */
function fat(s: SlimPlayer): Player {
  const [id, firstName, lastName, position, classYear, age, overallRating, potential, depthChartTier, starRating, speed, strength, agility, stats, extra] = s;
  return {
    id,
    firstName,
    lastName,
    position,
    classYear,
    age,
    overallRating,
    potential,
    depthChartTier,
    attributes: {
      speed, strength, agility,
      stamina: ATTRIBUTE_DEFAULT, passingAccuracy: ATTRIBUTE_DEFAULT, armStrength: ATTRIBUTE_DEFAULT, carrying: ATTRIBUTE_DEFAULT, vision: ATTRIBUTE_DEFAULT,
      routeRunning: ATTRIBUTE_DEFAULT, catching: ATTRIBUTE_DEFAULT, runBlocking: ATTRIBUTE_DEFAULT, passBlocking: ATTRIBUTE_DEFAULT, passRush: ATTRIBUTE_DEFAULT,
      tackling: ATTRIBUTE_DEFAULT, coverage: ATTRIBUTE_DEFAULT, kickingPower: ATTRIBUTE_DEFAULT, kickingAccuracy: ATTRIBUTE_DEFAULT, footballIQ: ATTRIBUTE_DEFAULT,
      discipline: ATTRIBUTE_DEFAULT, ego: ATTRIBUTE_DEFAULT, leadership: ATTRIBUTE_DEFAULT, clutch: ATTRIBUTE_DEFAULT
    },
    condition: { inGameStamina: 100, seasonWear: 0, injuryStatus: 'HEALTHY', injuryWeeksRemaining: 0, isHot: false, isCold: false },
    academics: { gpa: 3, isEligible: true, consecutiveFailingWeeks: 0 },
    stats: { ...createEmptyPlayerStats(), ...stats },
    recruiting: { starRating, offers: [], isNationalLetterOfIntentSigned: false },
    parent: { sentiment: 75, isBoosterDonor: false, archetype: 'SUPPORTIVE', activeComplaint: null },
    ...extra,
    ...(extra?.careerStats && { careerStats: { ...createEmptyPlayerStats(), ...extra.careerStats } })
  };
}

/** The leagues a save holds, light players whole again (a save from before the diet passes through unchanged). */
export function fatLightLeagues(saved: (LightLeague | SlimLightLeague)[]): LightLeague[] {
  return saved.map((l) => ({
    ...l,
    teams: l.teams.map((t) => {
      const rest = { ...t } as typeof t & { slim?: true };
      delete rest.slim;
      return (isSlim(rest.roster as unknown[]) ? { ...rest, roster: (rest.roster as SlimPlayer[]).map(fat) } : rest) as LightLeague['teams'][number];
    })
  }));
}
