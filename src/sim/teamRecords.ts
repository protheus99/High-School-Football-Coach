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
  // Streaks over games in order; playoff and winning-season runs over seasons in order
  const ordered = [...almanac.seasons]
    .sort((a, b) => a.y - b.y)
    .flatMap((s) => [...s.results].sort((a, b) => a[0] - b[0]).map((r) => ({ y: s.y, home: r[3], us: r[4], them: r[5], kind: r[6], rivalry: r[7] === 1 })));
  const winRun = (list: typeof ordered) => longestRun(list.map((g) => ({ y: g.y, on: g.us > g.them })));
  const years = [...almanac.seasons].sort((a, b) => a.y - b.y);
  const seasonRun = (on: (s: (typeof years)[number]) => boolean) => longestRun(years.map((s) => ({ y: s.y, on: on(s) })));
  const runRow = (label: string, r: Run, full = false): TeamRecordRow[] =>
    r.n > 0 ? [{ label, value: String(r.n), detail: r.from === r.to ? (full ? String(r.to) : yr(r.to)) : full ? `${r.from}-${r.to}` : `${yr(r.from)}-${yr(r.to)}` }] : [];

  const streakRows: TeamRecordRow[] = [
    ...runRow('Home win streak', winRun(ordered.filter((g) => g.home))),
    ...runRow('District win streak', winRun(ordered.filter((g) => g.kind === 'D'))),
    ...runRow('Rivalry win streak', winRun(ordered.filter((g) => g.rivalry)))
  ];
  const playoffBest = bestSeason((s) => s.po.w);
  const playoffWins = years.reduce((n, s) => n + s.po.w, 0);
  const playoffRows: TeamRecordRow[] = [
    ...runRow('Seasons in a row in the playoffs', seasonRun((s) => s.po.w + s.po.l > 0), true),
    ...(playoffBest.po.w > 0 ? [{ label: 'Playoff wins, one season', value: String(playoffBest.po.w), detail: String(playoffBest.y) }] : []),
    ...(playoffWins > 0 ? [{ label: 'Playoff wins, all time', value: String(playoffWins), detail: '' }] : [])
  ];
  const seasonRows: TeamRecordRow[] = [
    ...runRow('Winning seasons in a row', seasonRun((s) => s.w + s.po.w > s.l + s.po.l), true),
    ...runRow('District titles in a row', seasonRun((s) => s.district.finish === 1 && s.district.w + s.district.l > 0), true)
  ];
  return [
    { title: 'Single Game', rows: single },
    { title: 'Season Records', rows: season },
    { title: 'Streaks', rows: streakRows },
    { title: 'Playoffs', rows: playoffRows },
    { title: 'Seasons', rows: seasonRows }
  ].filter((g) => g.rows.length > 0);
}

interface Run {
  n: number;
  from: number;
  to: number;
}

/** The longest unbroken run of `on`, with the years it began and ended. */
function longestRun(list: { y: number; on: boolean }[]): Run {
  let n = 0;
  let from = 0;
  let out: Run = { n: 0, from: 0, to: 0 };
  list.forEach((x) => {
    if (!x.on) {
      n = 0;
      return;
    }
    if (n === 0) from = x.y;
    n++;
    if (n > out.n) out = { n, from, to: x.y };
  });
  return out;
}
