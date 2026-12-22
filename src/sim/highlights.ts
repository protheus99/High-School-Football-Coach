import type { PlayEvent } from '../types/game';
import { isSack } from '../replayTest/replayLibrary';

/** The owner's rules: passes of 25+, runs of 20+, interceptions (pick-sixes too) and sacks, up to six, both teams. */
export const HIGHLIGHT_CAP = 6;
export const PASS_HIGHLIGHT_YARDS = 25;
export const RUN_HIGHLIGHT_YARDS = 20;

export type HighlightKind = 'INTERCEPTION' | 'SACK' | 'PASS' | 'RUN';

export interface Highlight {
  event: PlayEvent;
  kind: HighlightKind;
  homeScore: number; // before the snap
  awayScore: number;
  clip?: string; // the library play the live field showed for it (absent: never shown live, matched when replayed)
}

/** The coach's reel for this week's game, saved until the next one. */
export interface WeekReel {
  year: number;
  week: number;
  clips: Highlight[];
}

export function highlightKind(e: PlayEvent): HighlightKind | null {
  if (e.penalty || e.isTry) return null;
  if (e.turnoverType === 'INTERCEPTION') return 'INTERCEPTION';
  if (isSack(e)) return 'SACK';
  if (e.isTurnover) return null;
  if ((e.playConcept === 'SHORT_PASS' || e.playConcept === 'DEEP_PASS') && e.yardsGained >= PASS_HIGHLIGHT_YARDS) return 'PASS';
  if ((e.playConcept === 'INSIDE_RUN' || e.playConcept === 'OUTSIDE_RUN') && e.yardsGained >= RUN_HIGHLIGHT_YARDS) return 'RUN';
  return null;
}

// Which to keep when more than six qualify: one of each sort in turn, so a reel is never all picks. Touchdown passes and
// runs first, then picks, runs, passes and sacks; within a sort, touchdowns and then the longest come first.
const sortOf = (h: Highlight) =>
  h.kind === 'INTERCEPTION' ? 1 : h.kind === 'SACK' ? 4 : h.event.scoreType === 'TOUCHDOWN' ? 0 : h.kind === 'RUN' ? 2 : 3;
const isTd = (h: Highlight) => (h.event.scoreType === 'TOUCHDOWN' ? 1 : 0);

function mixed<T extends Highlight & { at: number }>(found: T[]): T[] {
  const sorts: T[][] = [[], [], [], [], []];
  for (const h of found) sorts[sortOf(h)].push(h);
  for (const list of sorts) list.sort((a, b) => isTd(b) - isTd(a) || b.event.yardsGained - a.event.yardsGained || a.at - b.at);
  const kept: T[] = [];
  for (let turn = 0; kept.length < Math.min(HIGHLIGHT_CAP, found.length); turn++) {
    for (const list of sorts) if (list[turn] && kept.length < HIGHLIGHT_CAP) kept.push(list[turn]);
  }
  return kept;
}

export function pickHighlights(events: PlayEvent[], shown: Record<string, string> = {}): Highlight[] {
  let homeScore = 0;
  let awayScore = 0;
  const found: (Highlight & { at: number })[] = [];
  events.forEach((event, at) => {
    const kind = highlightKind(event);
    if (kind) found.push({ event, kind, homeScore, awayScore, at });
    homeScore = event.homeScoreAfter ?? homeScore;
    awayScore = event.awayScoreAfter ?? awayScore;
  });
  return mixed(found)
    .sort((a, b) => a.at - b.at)
    .map(({ event, kind, homeScore, awayScore }) => ({ event, kind, homeScore, awayScore, ...(shown[event.playId] && { clip: shown[event.playId] }) }));
}
