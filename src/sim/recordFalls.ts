import type { Player, PlayerStats } from '../types/game';
import type { RecordBook, RecordScope } from './almanac';
import { RECORD_STATS, recordOf } from './recordBook';

/**
 * Phase 4, wave 1: a record falling during or after a game. The book is written at the banquet, so a mark is compared
 * with what stood before this season: it is announced once, on the play (or sim) that carries a player past it.
 */

export interface RecordFall {
  key: string;
  scope: RecordScope;
  span: 'game' | 'season' | 'career';
  pid: string;
  headline: string; // "Tillery: 28 passing TDs in 2031"
  detail: string; // "Passes Eli Santoro, 27 in 2028"
}

export const SCOPE_TAG: Record<RecordScope, string> = { school: 'School record', class: 'Class record', state: 'State record', national: 'National record' };
const SCOPE_ORDER: RecordScope[] = ['national', 'state', 'class', 'school'];
const SPANS = ['career', 'season', 'game'] as const;

export interface FallInput {
  player: Player; // his season and career lines, without this game
  prev?: Partial<PlayerStats>; // his game line before this play or sim (unset: kickoff)
  now?: Partial<PlayerStats>; // his game line so far
}

/** The records passed between `prev` and now: the widest level only, for each player, stat and span. */
export function recordFalls(book: RecordBook, year: number, players: FallInput[]): RecordFall[] {
  const out: RecordFall[] = [];
  players.forEach(({ player, prev, now }) => {
    if (!now) return;
    RECORD_STATS.forEach(({ key, label }) => {
      SPANS.forEach((span) => {
        const value = (game?: Partial<PlayerStats>) => ((game?.[key] as number) ?? 0) + (span === 'game' ? 0 : ((player.stats[key] as number) ?? 0)) + (span === 'career' ? ((player.careerStats?.[key] as number) ?? 0) : 0);
        const [was, is] = [value(prev), value(now)];
        if (is <= was) return;
        for (const scope of SCOPE_ORDER) {
          const top = recordOf(book, scope, key, span)[0];
          if (!top || !(was <= top.v && top.v < is)) continue;
          // His own career mark growing is not news
          if (span === 'career' && top.pid === player.id) continue;
          const when = span === 'game' ? 'in a game' : span === 'season' ? `in ${year}` : 'in his career';
          out.push({
            key: `${player.id}_${key}_${span}`,
            scope,
            span,
            pid: player.id,
            headline: `${player.lastName}: ${is.toLocaleString()} ${label.toLowerCase().replace('tds', 'TDs')} ${when}`,
            detail: `Passes ${top.name}, ${top.v.toLocaleString()} in ${top.y}`
          });
          return;
        }
      });
    });
  });
  return out.sort((a, b) => SCOPE_ORDER.indexOf(a.scope) - SCOPE_ORDER.indexOf(b.scope) || SPANS.indexOf(a.span) - SPANS.indexOf(b.span));
}
