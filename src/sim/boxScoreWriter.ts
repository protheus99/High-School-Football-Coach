import type { PlayEvent, PlayerStats, Team, WeatherType } from '../types/game';
import { playerBio } from './playerBio';
import { createEmptyPlayerStats } from './playerStats';
import type { BoxScore, BoxTotals, TeamStub } from './almanac';
import { trimStats } from './almanacWriter';

/**
 * A box score for the almanac (Phase 1, T5): both teams' players with names and numbers, team totals and a line score.
 * Live games carry a real line score and flags from the play log; simmed games have no plays, so their quarters are an
 * even split of the final (flagged `sim: 1`) and their totals come from the players' lines.
 */

const stub = (t: Team): TeamStub => ({ id: t.id, name: t.name, short: t.shortName ?? t.name, color: t.primaryColor });

/** A team's totals from its players' lines. */
export function totalsFromLines(team: Team, lines: Record<string, Partial<PlayerStats>>): BoxTotals {
  let pass = 0;
  let rush = 0;
  let to = 0;
  team.roster.forEach((p) => {
    const l = lines[p.id];
    if (!l) return;
    pass += l.passYards ?? 0;
    rush += l.rushYards ?? 0;
    to += (l.interceptionsThrown ?? 0) + (l.fumblesLost ?? 0);
  });
  return { yds: pass + rush, pass, rush, to, pen: 0, penYds: 0 };
}

/** Points by quarter (overtime in the last box) from a play log's running score. */
export function quartersFromEvents(events: PlayEvent[], homeScore: number, awayScore: number): [number[], number[]] {
  const home: number[] = [0, 0, 0, 0];
  const away: number[] = [0, 0, 0, 0];
  let h = 0;
  let a = 0;
  events.forEach((e) => {
    if (e.homeScoreAfter === undefined || e.awayScoreAfter === undefined) return;
    const q = e.snapQuarter ?? e.quarter;
    const i = q === 'OT' ? 4 : q - 1;
    home[i] = (home[i] ?? 0) + (e.homeScoreAfter - h);
    away[i] = (away[i] ?? 0) + (e.awayScoreAfter - a);
    h = e.homeScoreAfter;
    a = e.awayScoreAfter;
  });
  // A log that doesn't reach the final (a game ended early) puts the rest in the last period
  if (h !== homeScore) home[home.length - 1] += homeScore - h;
  if (a !== awayScore) away[away.length - 1] += awayScore - a;
  return [home, away];
}

/** A final score split evenly over four periods (the remainder in the last): what a game with no plays can say. */
export function evenQuarters(score: number): number[] {
  const base = Math.floor(score / 4);
  return [base, base, base, score - base * 3];
}

export interface BoxScoreInput {
  year: number;
  week: number;
  kind: BoxScore['kind'];
  round?: string;
  home: Team;
  away: Team;
  homeScore: number;
  awayScore: number;
  lines: Record<string, Partial<PlayerStats>>; // by player id: only the players who recorded something
  events?: PlayEvent[]; // a live game's play log
  weather?: WeatherType;
  overtime?: number;
}

export function buildBoxScore(i: BoxScoreInput): BoxScore {
  const live = !!i.events && i.events.some((e) => e.homeScoreAfter !== undefined);
  const quarters: [number[], number[]] = live ? quartersFromEvents(i.events!, i.homeScore, i.awayScore) : [evenQuarters(i.homeScore), evenQuarters(i.awayScore)];
  const totals: [BoxTotals, BoxTotals] = [totalsFromLines(i.home, i.lines), totalsFromLines(i.away, i.lines)];
  if (i.events) {
    // Flags from the play log (flag counts and yards by team)
    i.events.forEach((e) => {
      if (!e.penalty) return;
      const t = e.penalty.teamId === i.home.id ? totals[0] : e.penalty.teamId === i.away.id ? totals[1] : null;
      if (t) {
        t.pen += 1;
        t.penYds += e.penalty.yards;
      }
    });
  }
  const lines: BoxScore['lines'] = [];
  (['home', 'away'] as const).forEach((side) => {
    (side === 'home' ? i.home : i.away).roster.forEach((p) => {
      const line = i.lines[p.id] && trimStats({ ...createEmptyPlayerStats(), ...i.lines[p.id] });
      if (!line || Object.keys(line).length === 0) return;
      lines.push([p.id, `${p.firstName} ${p.lastName}`, p.position, playerBio(p).num, side, line]);
    });
  });
  return {
    y: i.year,
    w: i.week,
    kind: i.kind,
    ...(i.round && { round: i.round }),
    home: stub(i.home),
    away: stub(i.away),
    score: [i.homeScore, i.awayScore],
    ...(i.overtime && { ot: i.overtime }),
    quarters,
    totals,
    lines,
    ...(!live && { sim: 1 as const }),
    ...(i.weather && { weather: i.weather })
  };
}

/** The almanac's games with this one added (replacing the same game if it was written before). */
export function withBoxScore(games: BoxScore[], box: BoxScore): BoxScore[] {
  return [...games.filter((g) => !(g.y === box.y && g.w === box.w && g.home.id === box.home.id && g.away.id === box.away.id)), box];
}
