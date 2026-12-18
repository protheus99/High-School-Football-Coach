import type { SeasonEntry } from './almanac';
import type { RivalryResult } from './rivalryEngine';

/** One kind of title with the years it was won ("Georgia 7A State champion", 2026, 2027, 2028). */
export interface TrophyLine {
  label: string;
  years: number[];
  state: string;
  region?: string; // the region's own name for a region title ("Region 11")
}

export interface Trophies {
  national: number[];
  state: TrophyLine[];
  region: TrophyLine[];
  rivalries: { name: string; opponent: string; wins: number }[];
}

/** Every title counts: a national title year is also a state title year, and the region came on the way. */
export function trophiesFor(seasons: SeasonEntry[], rivalryLog: RivalryResult[] = []): Trophies {
  const sorted = [...seasons].sort((a, b) => a.y - b.y);
  const state = new Map<string, number[]>();
  const region = new Map<string, number[]>();
  const meta = new Map<string, { state: string; region?: string }>();
  const national: number[] = [];
  const add = (map: Map<string, number[]>, label: string, year: number, info: { state: string; region?: string }) => {
    map.set(label, [...(map.get(label) ?? []), year]);
    meta.set(label, info);
  };
  sorted.forEach((s) => {
    const where = `${s.state} ${s.cls}`.trim();
    if (s.rank.national === 1) national.push(s.y);
    if (s.po.champion) add(state, `${where} State champion`, s.y, { state: s.state });
    const r = regionTitle(s);
    if (r) add(region, `${where} ${r} champion`, s.y, { state: s.state, region: r });
  });
  const lines = (m: Map<string, number[]>): TrophyLine[] => [...m.entries()].map(([label, years]) => ({ label, years, ...meta.get(label)! })).sort((a, b) => b.years.length - a.years.length || a.label.localeCompare(b.label));
  const rivals = new Map<string, { name: string; opponent: string; wins: number }>();
  rivalryLog
    .filter((g) => g.won)
    .forEach((g) => {
      const key = `${g.name}|${g.opponent}`;
      const cur = rivals.get(key) ?? { name: g.name, opponent: g.opponent, wins: 0 };
      rivals.set(key, { ...cur, wins: cur.wins + 1 });
    });
  return { national, state: lines(state), region: lines(region), rivalries: [...rivals.values()].sort((a, b) => b.wins - a.wins) };
}

/** The region the school won (its last win inside the region part of the bracket), or undefined when it did not win one or the state has no regions. */
export function regionTitle(s: SeasonEntry): string | undefined {
  const division = s.bracket?.divisions.find((d) => d.rounds.some((r) => r.some((n) => n.team1.id === s.schoolId || n.team2.id === s.schoolId)));
  if (!division) return undefined;
  let lastRegionRound = -1;
  division.rounds.forEach((round, i) => {
    if (round.some((n) => n.region)) lastRegionRound = i;
  });
  if (lastRegionRound < 0) return undefined;
  const won = division.rounds[lastRegionRound].find((n) => n.region && n.winnerTeamId === s.schoolId && !n.isBye);
  return won?.region;
}
