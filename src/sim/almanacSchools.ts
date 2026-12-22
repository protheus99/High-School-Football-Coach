import { schoolKeyOf, schoolOfPlayer, teamIdOfKey, type Almanac, type RetiredJersey } from './almanac';
import { buildSchoolBook } from './recordBook';

type Former = NonNullable<Almanac['former']>;

/**
 * The almanac after the coach takes a job at another school. The school he leaves keeps its own record book and retired
 * jerseys, frozen under `former`; the new school starts a fresh book and list (or gets its own back, if he returns).
 * State, national and class records and the players, seasons and box scores are not split: every season and box score
 * names its school already, and a player's school is told from his seasons. A coach who never moves never gets `former`.
 */
export function switchSchool(almanac: Almanac, newKey: string): Almanac {
  if (newKey === almanac.schoolKey) return almanac;
  const former: Former = { ...(almanac.former ?? {}) };
  former[almanac.schoolKey] = { records: almanac.records.school ?? {}, retired: almanac.retired };
  const back = former[newKey];
  delete former[newKey];
  const records = { ...almanac.records };
  if (back && Object.keys(back.records).length) records.school = back.records;
  else delete records.school;
  return { ...almanac, schoolKey: newKey, former, records, retired: back?.retired ?? [] };
}

/**
 * A save in which the coach changed schools before the books were split by school: its schoolKey still names the first
 * school. Rebuilds each school's record book from the almanac's seasons, players and box scores, and shares the retired
 * jerseys out by the player's school. A save that was never split-affected (the key matches) comes back unchanged.
 */
export function repairAfterMove(almanac: Almanac, currentKey: string): Almanac {
  if (!almanac.schoolKey || almanac.schoolKey === currentKey || almanac.former?.[almanac.schoolKey]) return almanac;
  const currentId = teamIdOfKey(currentKey);
  const schools = new Map<string, string>(); // team id -> school key, for every other school in the seasons
  almanac.seasons.forEach((s) => {
    if (s.schoolId !== currentId) schools.set(s.schoolId, schoolKeyOf(s.state, s.schoolId));
  });
  schools.set(teamIdOfKey(almanac.schoolKey), almanac.schoolKey); // the key the save carried: the first school
  const oldest = teamIdOfKey(almanac.schoolKey);
  const retiredBy = (id: string) =>
    almanac.retired.filter((r: RetiredJersey) => {
      const owner = r.pid && almanac.players[r.pid] ? schoolOfPlayer(almanac, almanac.players[r.pid]) : undefined;
      return (owner ?? oldest) === id;
    });
  const former: Former = { ...(almanac.former ?? {}) };
  schools.forEach((key, id) => {
    former[key] = { records: buildSchoolBook(almanac, id) ?? {}, retired: retiredBy(id) };
  });
  const records = { ...almanac.records };
  const now = buildSchoolBook(almanac, currentId);
  if (now && Object.keys(now).length) records.school = now;
  else delete records.school;
  return { ...almanac, schoolKey: currentKey, former, records, retired: retiredBy(currentId) };
}
