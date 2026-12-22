import type { Almanac } from './almanac';

export interface TeamRecordRow {
  label: string;
  value: string;
  detail: string; // when and against whom ("vs Archer '27")
}

export interface TeamRecordGroup {
  title: string;
  rows: TeamRecordRow[];
}

const yr = (y: number) => `'${String(y).slice(-2)}`;

interface Game {
  y: number;
  w: number;
  opp: string;
  us: number;
  them: number;
}

/**
 * The school's team records, worked out from the seasons and box scores the almanac keeps (nothing extra is stored):
 * single-game points, yards and shutouts, season points, wins and streaks.
 */
export function teamRecords(almanac: Almanac, schoolId?: string): TeamRecordGroup[] {
  // One school's records: after a job change the almanac holds the former school's seasons too
  const seasons = schoolId ? almanac.seasons.filter((s) => s.schoolId === schoolId) : almanac.seasons;
  const games: Game[] = seasons.flatMap((s) => s.results.map((r) => ({ y: s.y, w: r[0], opp: r[2], us: r[4], them: r[5] })));
  if (games.length === 0) return [];
  const label = (g: Game) => `vs ${g.opp} ${yr(g.y)}`;
  const best = <T,>(list: T[], key: (t: T) => number, max = true): T => list.reduce((a, b) => ((max ? key(b) > key(a) : key(b) < key(a)) ? b : a));

  const mostPoints = best(games, (g) => g.us);
  const fewestAllowed = best(games, (g) => g.them, false);
  const shutouts = games.filter((g) => g.them === 0).length;
  const biggest = best(games, (g) => g.us - g.them);

  // Yards: only games with a box score, the school's side of each
  const sides = almanac.games
    .filter((g) => !schoolId || g.home.id === schoolId || g.away.id === schoolId)
    .map((g) => {
    const id = schoolId ?? almanac.seasons.find((s) => s.y === g.y)?.schoolId;
    const home = g.home.id === id;
    return { g, yds: g.totals[home ? 0 : 1].yds, opp: (home ? g.away : g.home).name, to: g.totals[home ? 0 : 1].to };
  });
  const mostYards = sides.length ? best(sides, (x) => x.yds) : undefined;

  const single: TeamRecordRow[] = [
    { label: 'Most points', value: String(mostPoints.us), detail: label(mostPoints) },
    ...(mostYards ? [{ label: 'Most yards', value: String(mostYards.yds), detail: `vs ${mostYards.opp} ${yr(mostYards.g.y)}` }] : []),
    { label: 'Fewest points allowed', value: String(fewestAllowed.them), detail: shutouts > 1 ? `${shutouts} shutouts` : label(fewestAllowed) },
    { label: 'Biggest win', value: `${biggest.us}-${biggest.them}`, detail: label(biggest) }
  ];

  const bestSeason = (key: (s: (typeof seasons)[number]) => number, max = true) => best(seasons, key, max);
  const points = bestSeason((s) => s.pf);
  const wins = bestSeason((s) => s.w + s.po.w);
  const stingy = bestSeason((s) => s.pa, false);
  const shutoutSeason = bestSeason((s) => s.results.filter((r) => r[5] === 0).length);

  // The longest streak of wins, across seasons in order
  let run = 0;
  let longest = 0;
  let longestEnd: Game | undefined;
  let longestStart: Game | undefined;
  let start: Game | undefined;
  [...games]
    .sort((a, b) => a.y - b.y || a.w - b.w)
    .forEach((g) => {
      if (g.us > g.them) {
        if (run === 0) start = g;
        run++;
        if (run > longest) {
          longest = run;
          longestEnd = g;
          longestStart = start;
        }
      } else run = 0;
    });
  const streakYears = longestStart && longestEnd ? (longestStart.y === longestEnd.y ? yr(longestEnd.y) : `${yr(longestStart.y)}-${yr(longestEnd.y)}`) : '';

  const season: TeamRecordRow[] = [
    { label: 'Most points', value: String(points.pf), detail: String(points.y) },
    { label: 'Most wins', value: String(wins.w + wins.po.w), detail: String(wins.y) },
    { label: 'Fewest points allowed', value: String(stingy.pa), detail: String(stingy.y) },
    { label: 'Shutouts', value: String(shutoutSeason.results.filter((r) => r[5] === 0).length), detail: String(shutoutSeason.y) },
    { label: 'Longest win streak', value: String(longest), detail: streakYears }
  ];
  return [
    { title: 'Single Game', rows: single },
    { title: 'Season Records', rows: season }
  ];
}
