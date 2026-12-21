import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Team } from '../types/game';
import type { Highlight } from '../sim/highlights';
import { finalGameState } from '../sim/finalGameState';
import { ReplayField } from '../replayTest/ReplayField';
import { loadReplayLibrary } from '../replayTest/replayLibrary';
import { DEFAULT_REPLAY_OPTIONS } from '../replayTest/matchOptions';

const PAUSE_MS = 900; // between one highlight's whistle and the next one

/**
 * The game's big plays on the game's own field, one after another. Tap the field to watch the current one again (which
 * holds the reel there); Next moves on. `loop` starts over after the last (the post-game steps); otherwise it stops there.
 * Without the play library (offline, or it failed to load) the plays are listed in words.
 */
export const HighlightReel: React.FC<{
  clips: Highlight[];
  home: Team;
  away: Team;
  height: number;
  loop?: boolean;
  shown?: Record<string, string>; // the live field's choices, for a play recorded after the reel was picked
}> = ({ clips, home, away, height, loop = false, shown }) => {
  const [index, setIndex] = useState(0);
  const [take, setTake] = useState(0);
  const [held, setHeld] = useState(false);
  const [library, setLibrary] = useState<'loading' | 'ready' | 'none'>('loading');
  const timer = useRef<number>();
  const heldRef = useRef(held);
  heldRef.current = held;

  useEffect(() => {
    let live = true;
    void loadReplayLibrary().then((plays) => live && setLibrary(plays.length ? 'ready' : 'none'));
    return () => {
      live = false;
      window.clearTimeout(timer.current);
    };
  }, []);

  const clip = clips[index];
  const board = useMemo(() => {
    const e = clip.event;
    return {
      ...finalGameState('highlights', home, away, clip.homeScore, clip.awayScore, {}),
      isGameOver: false,
      currentQuarter: e.snapQuarter ?? e.quarter,
      clockSecondsRemaining: e.clockTimeRemainingSeconds,
      possessionTeamId: e.snapTeamId ?? e.possessionTeamId,
      down: e.snapDown ?? e.down,
      distance: e.snapDistance ?? e.distance,
      yardLine: e.snapYardLine ?? e.yardLine
    };
  }, [clip, home, away]);

  const move = (next: number) => {
    window.clearTimeout(timer.current);
    setHeld(false);
    setIndex(next);
    setTake((n) => n + 1);
  };
  const whistled = () => {
    if (heldRef.current || (!loop && index === clips.length - 1)) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => move((index + 1) % clips.length), PAUSE_MS);
  };

  if (library === 'none')
    return (
      <div style={{ background: '#0F172A', color: '#fff', padding: '10px 12px', maxHeight: height, overflowY: 'auto', fontSize: '12.5px' }}>
        <div style={{ fontWeight: 800, color: '#FACC15', marginBottom: '4px' }}>🎬 Replays need a connection. The big plays:</div>
        {clips.map((c, i) => (
          <div key={c.event.playId} style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {i + 1}. {c.event.textCommentary}
          </div>
        ))}
      </div>
    );

  return (
    <div style={{ background: '#0F172A' }}>
      <div
        role="button"
        tabIndex={0}
        aria-label="Watch this play again"
        onClick={() => {
          window.clearTimeout(timer.current);
          setHeld(true);
          setTake((n) => n + 1);
        }}
        onKeyDown={(e) => e.key === 'Enter' && (setHeld(true), setTake((n) => n + 1))}
        style={{ position: 'relative', height, overflow: 'hidden', cursor: 'pointer' }}
      >
        {library === 'ready' && (
          <ReplayField
            key={`${clip.event.playId}-${take}`}
            event={clip.event}
            playAs={clip.clip ?? shown?.[clip.event.playId]}
            board={board}
            caption={null}
            bare
            fill
            look={DEFAULT_REPLAY_OPTIONS.look}
            showMode="every"
            onDone={whistled}
          />
        )}
        <span style={{ position: 'absolute', top: '6px', left: '6px', zIndex: 2, background: '#FACC15', color: '#0F172A', fontSize: '10.5px', fontWeight: 900, borderRadius: '5px', padding: '1px 7px' }}>
          🎬 HIGHLIGHT {index + 1} OF {clips.length}
        </span>
        {clips.length > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              move((index + 1) % clips.length);
            }}
            style={{ position: 'absolute', top: '4px', right: '6px', zIndex: 2, background: '#fffd', border: 'none', borderRadius: '6px', fontSize: '12px', fontWeight: 800, padding: '4px 10px', cursor: 'pointer' }}
          >
            Next ›
          </button>
        )}
      </div>
      <div style={{ display: 'flex', flexWrap: 'nowrap', justifyContent: 'space-between', gap: '8px', padding: '5px 9px', color: '#fff', fontSize: '12px' }}>
        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: 700, minWidth: 0 }}>{clip.event.textCommentary}</span>
        <span style={{ flex: 'none', color: '#FACC15', fontWeight: 800, fontSize: '11px' }}>{held ? '⏸ Tap to replay' : '↻ Tap to replay'}</span>
      </div>
    </div>
  );
};
