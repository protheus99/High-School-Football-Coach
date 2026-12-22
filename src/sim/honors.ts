import { Player, Position, Team } from '../types/game';
import type { AwardEntry, AwardLevel } from './almanac';
import type { PlayoffBracketState } from './playoffEngine';
import { playoffRecord } from './seasonRecord';
import { AWARD_WEIGHT, seasonImpact, statHeadline } from './awardsEngine';
import { teamStarterRating } from './macroSim';

// ---------------------------------------------------------------------------
// Awards at the banquet (Phase 4, slice A). On top of the state's existing honors (Mr. Football, the two Players of the
// Year, All-State, Coach of the Year) the season now names, for the coach's class and for the coach's district, a Player
// of the Year and a winner for each position award below, each on its own measure; and one National Player of the Year
// across every league. A player who leads several measures wins them all. Computed from the season's final totals, so
// the early credit of other teams' stats (run-ahead) does not matter here. Pure: it reads teams and returns entries.
// ---------------------------------------------------------------------------

export interface HonorDef {
  id: string;
  label: string;
  group: 'Top' | 'Quarterback' | 'Skill' | 'Line' | 'Defense' | 'Special teams' | 'Freshman' | 'Coaches';
  /** Why it differs from its neighbours, for the awards screen. */
  blurb: string;
}

/** Hang Time and Burner wait for punt and return stats (Phase 3 adds the return man); Peers Coach waits for every team's last record. */
export const HONOR_DEFS: HonorDef[] = [
  { id: 'NATIONAL_POY', label: 'National Player of the Year', group: 'Top', blurb: 'Best season anywhere in the country' },
  { id: 'CLASS_POY', label: 'Class Player of the Year', group: 'Top', blurb: 'Best season in the class' },
  { id: 'DISTRICT_MVP', label: 'District MVP', group: 'Top', blurb: 'Best season in the district' },
  { id: 'GUNSLINGER', label: 'Gunslinger Award', group: 'Quarterback', blurb: 'Most passing yards' },
  { id: 'SIGNAL_CALLER', label: 'Signal Caller Award', group: 'Quarterback', blurb: 'Best passer rating (120 throws)' },
  { id: 'FIELD_GENERAL', label: 'Field General Award', group: 'Quarterback', blurb: 'Best upperclass QB: wins, TDs and few interceptions' },
  { id: 'WORKHORSE', label: 'Workhorse Award', group: 'Skill', blurb: 'Most rushing yards' },
  { id: 'SURE_HANDS', label: 'Sure Hands Award', group: 'Skill', blurb: 'Most catches by a receiver' },
  { id: 'IRON_END', label: 'Iron End Award', group: 'Skill', blurb: 'Best tight end: yards and touchdowns' },
  { id: 'ANCHOR', label: 'Anchor Trophy', group: 'Line', blurb: 'Best lineman: rating and team wins' },
  { id: 'TRENCHES', label: 'Trenches Trophy', group: 'Line', blurb: 'Best interior lineman for a rushing team' },
  { id: 'SHIELD', label: 'Shield Award', group: 'Defense', blurb: 'Best all-round defender' },
  { id: 'HAMMER', label: 'Hammer Trophy', group: 'Defense', blurb: 'Most tackles' },
  { id: 'STONEWALL', label: 'Stonewall Award', group: 'Defense', blurb: 'Most tackles for loss' },
  { id: 'HAVOC', label: 'Havoc Award', group: 'Defense', blurb: 'Most sacks' },
  { id: 'BALLHAWK', label: 'Ballhawk Award', group: 'Defense', blurb: 'Most interceptions' },
  { id: 'IMPACT', label: 'Impact Trophy', group: 'Defense', blurb: 'Most drive-ending plays: sacks, tackles for loss, interceptions' },
  { id: 'THUMPER', label: 'Thumper Award', group: 'Defense', blurb: 'Best linebacker' },
  { id: 'GOLDEN_TOE', label: 'Golden Toe Award', group: 'Special teams', blurb: 'Most field goals (6 tries)' },
  { id: 'FRESHMAN', label: 'Freshman of the Year', group: 'Freshman', blurb: 'Best season by a freshman' },
  { id: 'SIDELINE', label: 'Sideline Award', group: 'Coaches', blurb: 'Best full season, playoffs included' },
  { id: 'ARCHITECT', label: 'Architect Award', group: 'Coaches', blurb: 'Most wins above what the roster predicted' },
  { id: 'PRESS', label: 'Press Coach of the Year', group: 'Coaches', blurb: 'Best regular-season record' }
];

/**
 * A district's winner of an award is stored as `D_<id>`, so a player who wins the same award in his class and in his
 * district shows both on his card (a card lists each stored award once).
 */
export const DISTRICT_PREFIX = 'D_';
const stored = (id: string, level: AwardLevel) => (level === 'district' && id !== 'DISTRICT_MVP' ? DISTRICT_PREFIX + id : id);

export const honorLabel = (key: string): string | undefined => {
  if (key.startsWith(DISTRICT_PREFIX)) {
    const label = HONOR_DEFS.find((d) => d.id === key.slice(DISTRICT_PREFIX.length))?.label;
    return label && `District ${label}`;
  }
  return HONOR_DEFS.find((d) => d.id === key)?.label;
};

/** Games a player needs for a season award. */
export const MIN_GAMES = 7;
const MIN_THROWS = 120;
const MIN_KICKS = 6;
/** Class awards go out only in a class with at least this many schools (owner default, 2026-12-21). */
export const MIN_CLASS_SCHOOLS = 8;

const OFFENSE = new Set<Position>(['QB', 'RB', 'WR', 'TE']);
const DEFENSE = new Set<Position>(['DE', 'DT', 'LB', 'CB', 'S']);
export const TOP_CARD = new Set<Position>([...OFFENSE, ...DEFENSE]);

export interface Cand {
  share?: number; // in season: how much of the throw and kick minimums applies so far
  p: Player;
  team: Team;
  wins: number; // the full season, playoffs included
  games: number;
}

const passerRating = (s: Player['stats']) => {
  const a = s.passAttempts;
  if (!a) return 0;
  const c = (v: number) => Math.max(0, Math.min(2.375, v));
  return ((c((s.passCompletions / a - 0.3) * 5) + c((s.passYards / a - 3) * 0.25) + c((s.passTDs / a) * 20) + c(2.375 - (s.interceptionsThrown / a) * 25)) / 6) * 100;
};

/** The overall season score the big awards use (same scale across positions; see awardsEngine). */
export const topScore = (c: Cand) => seasonImpact(c.p, c.wins) * (AWARD_WEIGHT[c.p.position] ?? 1) * (1 + c.wins / 40);

interface Rule {
  id: string;
  eligible: (c: Cand) => boolean;
  /** Higher wins; undefined or 0 means nobody earned it. */
  measure: (c: Cand, teamRush: number) => number;
  /** Breaks ties before rating and id. */
  tie?: (c: Cand) => number;
  /** A short line on the card. */
  line: (c: Cand) => string;
}

const pos = (...p: Position[]) => (c: Cand) => p.includes(c.p.position);
const n = (v: number) => v.toLocaleString('en-US');

export const RULES: Rule[] = [
  { id: 'GUNSLINGER', eligible: pos('QB'), measure: (c) => c.p.stats.passYards, line: (c) => `${n(c.p.stats.passYards)} pass yds` },
  { id: 'SIGNAL_CALLER', eligible: (c) => c.p.position === 'QB' && c.p.stats.passAttempts >= MIN_THROWS * (c.share ?? 1), measure: (c) => passerRating(c.p.stats), line: (c) => `${passerRating(c.p.stats).toFixed(1)} rating` },
  {
    id: 'FIELD_GENERAL',
    eligible: (c) => c.p.position === 'QB' && (c.p.classYear === 'Junior' || c.p.classYear === 'Senior'),
    measure: (c) => Math.max(0, c.wins * 3 + c.p.stats.passTDs - 2 * c.p.stats.interceptionsThrown),
    line: (c) => `${c.wins} wins, ${c.p.stats.passTDs} TD, ${c.p.stats.interceptionsThrown} INT`
  },
  { id: 'WORKHORSE', eligible: pos('RB'), measure: (c) => c.p.stats.rushYards, line: (c) => `${n(c.p.stats.rushYards)} rush yds` },
  { id: 'SURE_HANDS', eligible: pos('WR'), measure: (c) => c.p.stats.receptions, tie: (c) => c.p.stats.receivingYards, line: (c) => `${c.p.stats.receptions} catches` },
  { id: 'IRON_END', eligible: pos('TE'), measure: (c) => c.p.stats.receivingYards + 6 * c.p.stats.receivingTDs, line: (c) => `${n(c.p.stats.receivingYards)} yds, ${c.p.stats.receivingTDs} TD` },
  { id: 'ANCHOR', eligible: pos('OT', 'OG', 'C'), measure: (c) => c.p.overallRating + c.wins * 0.5, line: (c) => `${c.p.overallRating} OVR` },
  { id: 'TRENCHES', eligible: pos('OG', 'C'), measure: (c, rush) => c.p.overallRating + rush / Math.max(1, c.games) / 10, line: (c) => `${c.p.overallRating} OVR` },
  { id: 'SHIELD', eligible: (c) => DEFENSE.has(c.p.position), measure: topScore, line: (c) => statHeadline(c.p) },
  { id: 'HAMMER', eligible: (c) => DEFENSE.has(c.p.position), measure: (c) => c.p.stats.tackles, tie: (c) => c.p.stats.tacklesForLoss, line: (c) => `${c.p.stats.tackles} tackles` },
  { id: 'STONEWALL', eligible: pos('DE', 'DT', 'LB'), measure: (c) => c.p.stats.tacklesForLoss, tie: (c) => c.p.stats.tackles, line: (c) => `${c.p.stats.tacklesForLoss} tackles for loss` },
  { id: 'HAVOC', eligible: (c) => DEFENSE.has(c.p.position), measure: (c) => c.p.stats.sacks, tie: (c) => c.p.stats.tacklesForLoss, line: (c) => `${c.p.stats.sacks} sacks` },
  { id: 'BALLHAWK', eligible: pos('CB', 'S', 'LB'), measure: (c) => c.p.stats.interceptionsCaught, tie: (c) => c.p.stats.tackles, line: (c) => `${c.p.stats.interceptionsCaught} INT` },
  { id: 'IMPACT', eligible: (c) => DEFENSE.has(c.p.position), measure: (c) => c.p.stats.sacks + c.p.stats.tacklesForLoss + 2 * c.p.stats.interceptionsCaught, tie: (c) => c.p.stats.tackles, line: (c) => `${c.p.stats.sacks} sacks, ${c.p.stats.tacklesForLoss} TFL, ${c.p.stats.interceptionsCaught} INT` },
  { id: 'THUMPER', eligible: pos('LB'), measure: (c) => c.p.stats.tackles + 2 * c.p.stats.tacklesForLoss + 4 * c.p.stats.sacks + 6 * c.p.stats.interceptionsCaught, line: (c) => statHeadline(c.p) },
  {
    id: 'GOLDEN_TOE',
    eligible: (c) => c.p.position === 'K' && c.p.stats.fieldGoalsAttempted >= MIN_KICKS * (c.share ?? 1),
    measure: (c) => c.p.stats.fieldGoalsMade,
    tie: (c) => c.p.stats.fieldGoalsMade / Math.max(1, c.p.stats.fieldGoalsAttempted),
    line: (c) => `${c.p.stats.fieldGoalsMade}/${c.p.stats.fieldGoalsAttempted} FG`
  },
  { id: 'FRESHMAN', eligible: (c) => c.p.classYear === 'Freshman' && TOP_CARD.has(c.p.position), measure: topScore, line: (c) => statHeadline(c.p) }
];

const winsOf = (t: Team, bracket?: PlayoffBracketState | null) => t.record.wins + playoffRecord(t.id, bracket).wins;
const gamesOf = (t: Team) => t.record.wins + t.record.losses;

const entry = (id: string, level: AwardLevel, scope: string, c: Cand, line: string): AwardEntry => ({
  award: stored(id, level),
  level,
  scope,
  playerId: c.p.id,
  name: `${c.p.firstName} ${c.p.lastName}`,
  pos: c.p.position,
  teamId: c.team.id,
  teamName: c.team.name,
  line
});

/** `cands` by measure (then tie-break, rating, id), those who earned nothing left out: a stable, repeatable order. */
export function ranked(cands: Cand[], measure: (c: Cand) => number, tie?: (c: Cand) => number): Cand[] {
  const scored = cands.map((c) => ({ c, v: measure(c) })).filter((s) => s.v > 0);
  scored.sort((a, b) => b.v - a.v || (tie ? tie(b.c) - tie(a.c) : 0) || b.c.p.overallRating - a.c.p.overallRating || (a.c.p.id < b.c.p.id ? -1 : 1));
  return scored.map((s) => s.c);
}

const top = (cands: Cand[], measure: (c: Cand) => number, tie?: (c: Cand) => number): Cand | undefined => ranked(cands, measure, tie)[0];

export const candidates = (teams: Team[], bracket?: PlayoffBracketState | null): Cand[] =>
  teams.flatMap((team) => team.roster.map((p) => ({ p, team, wins: winsOf(team, bracket), games: gamesOf(team) })));

/** The coach's side of a level: every position award and the top card, over `teams`. */
function playerAwards(teams: Team[], level: AwardLevel, scope: string, topId: string, bracket?: PlayoffBracketState | null): AwardEntry[] {
  const all = candidates(teams, bracket).filter((c) => c.p.stats.gamesPlayed >= MIN_GAMES);
  const rushOf = new Map(teams.map((t) => [t.id, t.roster.reduce((s, p) => s + p.stats.rushYards, 0)]));
  const out: AwardEntry[] = [];
  const poy = top(all.filter((c) => TOP_CARD.has(c.p.position)), topScore);
  if (poy) out.push(entry(topId, level, scope, poy, statHeadline(poy.p)));
  RULES.forEach((r) => {
    const w = top(all.filter(r.eligible), (c) => r.measure(c, rushOf.get(c.team.id) ?? 0), r.tie);
    if (w) out.push(entry(r.id, level, scope, w, r.line(w)));
  });
  return out;
}

/** The best season anywhere: every league's players at the positions every league keeps. */
function nationalPlayer(everyone: Team[], bracket?: PlayoffBracketState | null): AwardEntry[] {
  const all = candidates(everyone, bracket).filter((c) => TOP_CARD.has(c.p.position) && c.p.stats.gamesPlayed >= MIN_GAMES);
  const w = top(all, topScore);
  return w ? [entry('NATIONAL_POY', 'national', 'USA', w, statHeadline(w.p))] : [];
}

/** How each team's season scores on the three coach awards. */
function coachRows(teams: Team[], bracket?: PlayoffBracketState | null) {
  const avgRating = teams.reduce((s, t) => s + teamStarterRating(t), 0) / teams.length;
  const rows = teams.map((t) => {
    const po = playoffRecord(t.id, bracket);
    const games = gamesOf(t);
    const total = t.record.wins + po.wins;
    const played = games + po.wins + po.losses;
    const expectedPct = Math.max(0.1, Math.min(0.95, (t.prestige - 40) / 60));
    // A rating point is about 62% to win a game; the league average opponent is the yardstick
    const expectedWins = games / (1 + Math.exp(-0.49 * (teamStarterRating(t) - avgRating)));
    return {
      t,
      sideline: total + (po.champion ? 5 : 0) + ((played ? total / played : 0) - expectedPct) * 10,
      architect: t.record.wins - expectedWins,
      press: games ? t.record.wins / games : 0
    };
  });
  return rows;
}

type CoachAward = 'SIDELINE' | 'ARCHITECT' | 'PRESS';

/** The teams in a coach award's order. */
export function coachRanking(teams: Team[], id: CoachAward, bracket?: PlayoffBracketState | null): Team[] {
  const key = id.toLowerCase() as 'sideline' | 'architect' | 'press';
  return coachRows(teams, bracket)
    .sort((a, b) => b[key] - a[key] || b.t.record.wins - a.t.record.wins || (a.t.id < b.t.id ? -1 : 1))
    .map((r) => r.t);
}

function coachAwards(teams: Team[], level: AwardLevel, scope: string, bracket?: PlayoffBracketState | null): AwardEntry[] {
  if (teams.length < 2) return [];
  const pick = (id: CoachAward): AwardEntry | undefined => {
    const best = coachRanking(teams, id, bracket)[0];
    if (!best) return undefined;
    return {
      award: stored(id, level),
      level,
      scope,
      coach: true,
      playerId: `coach:${best.id}`,
      name: best.staff.headCoachName,
      pos: 'QB', // unused for a coach (no position)
      teamId: best.id,
      teamName: best.name,
      line: `${best.record.wins}-${best.record.losses}`
    };
  };
  return (['SIDELINE', 'ARCHITECT', 'PRESS'] as const).flatMap((id) => pick(id) ?? []);
}

export interface HonorsInput {
  /** The coach's class: its teams with full rosters. */
  classTeams: Team[];
  /** Every team in every league (the class's too). */
  everyone: Team[];
  userTeamId: string;
  className: string;
  bracket?: PlayoffBracketState | null;
}

/** The season's awards at the national, class and district levels, in a flat list (the banquet shows the coach's winners). */
export function computeHonors(input: HonorsInput): AwardEntry[] {
  const { classTeams, everyone, userTeamId, className, bracket } = input;
  const mine = classTeams.find((t) => t.id === userTeamId);
  const district = mine ? classTeams.filter((t) => t.districtId === mine.districtId) : [];
  return [
    ...nationalPlayer(everyone, bracket),
    // A class with fewer than MIN_CLASS_SCHOOLS gives no class awards (its district still does)
    ...(classTeams.length >= MIN_CLASS_SCHOOLS ? [...playerAwards(classTeams, 'class', className, 'CLASS_POY', bracket), ...coachAwards(classTeams, 'class', className, bracket)] : []),
    ...(district.length >= 3 ? [...playerAwards(district, 'district', mine!.districtId, 'DISTRICT_MVP', bracket), ...coachAwards(district, 'district', mine!.districtId, bracket)] : [])
  ];
}
