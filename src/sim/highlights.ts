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

// Which to keep when more than six qualify: picks, then sacks, then touchdowns, then the longest plays
const rank = (h: Highlight) => (h.kind === 'INTERCEPTION' ? 0 : h.kind === 'SACK' ? 1 : h.event.scoreType === 'TOUCHDOWN' ? 2 : 3);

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
  return found
    .sort((a, b) => rank(a) - rank(b) || b.event.yardsGained - a.event.yardsGained || a.at - b.at)
    .slice(0, HIGHLIGHT_CAP)
    .sort((a, b) => a.at - b.at)
    .map(({ event, kind, homeScore, awayScore }) => ({ event, kind, homeScore, awayScore, ...(shown[event.playId] && { clip: shown[event.playId] }) }));
}
