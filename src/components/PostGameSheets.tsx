import React, { useState } from 'react';
import { Player } from '../types/game';
import { Sheet } from './ui/Sheet';
import { GAME_BALL_EXPOSURE_CAP, GameBallCandidate, attributeLabel, gameBallSkill } from '../sim/postGame';
import { OUTLET_NAMES, OUTLET_STYLE, PRESS_TONES, PressAnswer, PressQuestion, PressReaction, pressHeadline, pressReaction } from '../sim/pressConference';
import { playerMention } from '../utils/playerFormat';
import { PlayerRow } from './ui/PlayerRow';
import { playerRowProps } from './ui/playerRowProps';
import { PostGameSteps } from './PostGameSteps';

/**
 * Post-game step 1: the Player of the Game, win or lose. The three best performances are offered first; anyone else who
 * played is a tap away. The card shows what the game ball gives: +1 to a key skill and college exposure.
 */
export const GameBallSheet: React.FC<{
  candidates: GameBallCandidate[];
  headline: string; // "FINAL · DeMatha 35, Hoke County 34 (OT)"
  year: number;
  onAward: (candidate: GameBallCandidate) => void;
}> = ({ candidates, headline, year, onAward }) => {
  const [showAll, setShowAll] = useState(false);
  const [picked, setPicked] = useState<GameBallCandidate | undefined>(candidates[0]);
  const shown = showAll ? candidates : candidates.slice(0, 3);
  const exposureLeft = (p: Player) => (p.gameBallYear === year ? p.gameBallsThisSeason ?? 0 : 0) < GAME_BALL_EXPOSURE_CAP;
  return (
    <Sheet
      title="Player of the Game"
      subtitle={headline}
      dismissible={false}
      footer={
        <button className="ui-btn ui-btn-primary ui-btn-block" style={{ minHeight: '50px' }} disabled={!picked} onClick={() => picked && onAward(picked)}>
          Award the game ball
        </button>
      }
    >
      <PostGameSteps step={1} />
      <h2 style={{ fontSize: '22px', lineHeight: 1.2, margin: '0 0 10px', fontWeight: 900 }}>Who earned the game ball?</h2>
      <div className="pl-list">
        {shown.map((c) => (
          <PlayerRow
            key={c.player.id}
            {...playerRowProps(c.player, { noString: true, noPotential: true, extra: [<b style={{ color: '#0F172A' }}>{c.line}</b>] })}
            trouble={null}
            onClick={() => setPicked(c)}
            pressed={picked?.player.id === c.player.id}
            tone={picked?.player.id === c.player.id ? 'selected' : undefined}
          />
        ))}
      </div>
      {!showAll && candidates.length > 3 && (
        <button onClick={() => setShowAll(true)} style={{ minHeight: '40px', background: 'none', border: 'none', color: '#1D4ED8', fontWeight: 700, fontSize: '14px', cursor: 'pointer', padding: '0 2px' }}>
          Pick another player ›
        </button>
      )}
      {picked && (
        <div style={{ background: '#F8FAFC', borderRadius: '8px', padding: '8px 10px', marginTop: '8px', fontSize: '13px' }}>
          Game ball for <span className="pl-mention">{playerMention(picked.player)}</span>:
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '4px' }}>
            <span style={gain}>{attributeLabel(gameBallSkill(picked.player))} +1</span>
            {exposureLeft(picked.player) && <span style={gain}>College exposure +1</span>}
            <span style={gain}>In the news</span>
          </div>
        </div>
      )}
    </Sheet>
  );
};

/**
 * Post-game step 2: the press conference. One question that fits the game; each answer shows its tone and who reacts,
 * in things the coach sees (next game, Rating, Coach Points). Pick one, then Answer; tomorrow's headline shows what
 * was said and who liked it. "Leave without questions" goes straight to the headline.
 */
export const PressConferenceSheet: React.FC<{ question: PressQuestion; onAnswer: (answer: PressAnswer | null) => void }> = ({ question, onAnswer }) => {
  const [picked, setPicked] = useState<PressAnswer | null>(null);
  const [said, setSaid] = useState<{ answer: PressAnswer | null } | null>(null);
  const outlet = OUTLET_STYLE[question.outlet];

  if (said) {
    const paper = pressHeadline(question, said.answer);
    const fx = pressReaction(said.answer);
    return (
      <Sheet
        title="Press Conference"
        subtitle={`Tomorrow in ${OUTLET_NAMES[question.outlet]}`}
        dismissible={false}
        footer={
          <button className="ui-btn ui-btn-primary ui-btn-block" style={{ minHeight: '50px' }} onClick={() => onAnswer(said.answer)}>
            Continue
          </button>
        }
      >
        <div style={{ borderRadius: '12px', border: '1px solid #E7E5E4', background: '#FFFDF7', padding: '12px 14px', boxShadow: '0 2px 6px rgba(15,23,42,.08)' }}>
          <div style={{ fontSize: '11px', fontWeight: 800, letterSpacing: '.04em', color: '#78716C', borderBottom: '2px solid #1C1917', paddingBottom: '4px', marginBottom: '8px' }}>
            {OUTLET_NAMES[question.outlet].toUpperCase()} · SATURDAY
          </div>
          <div style={{ fontFamily: 'Georgia, "Times New Roman", serif', fontSize: '19px', fontWeight: 700, lineHeight: 1.2, color: '#1C1917' }}>{paper.headline}</div>
          <div style={{ fontSize: '13px', color: '#44403C', lineHeight: 1.4, marginTop: '6px' }}>{paper.body}</div>
        </div>
        <ReactionRows fx={fx} />
      </Sheet>
    );
  }

  return (
    <Sheet
      title="Press Conference"
      subtitle={question.scene}
      dismissible={false}
      footer={
        <button
          className={`ui-btn ui-btn-block ${picked ? 'ui-btn-primary' : ''}`}
          style={{ minHeight: '50px', ...(picked ? {} : { background: '#E2E8F0', color: '#94A3B8', border: 'none' }) }}
          aria-disabled={!picked}
          onClick={() => picked && setSaid({ answer: picked })}
        >
          {picked ? 'Answer' : 'Pick an answer'}
        </button>
      }
    >
      <PostGameSteps step={2} />
      <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
        <span aria-hidden style={{ flex: 'none', width: '34px', height: '34px', borderRadius: '10px', display: 'grid', placeItems: 'center', fontSize: '18px', background: outlet.color, boxShadow: '0 2px 0 rgba(0,0,0,.15)' }}>
          {outlet.icon}
        </span>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '12px', fontWeight: 800, color: outlet.color }}>{OUTLET_NAMES[question.outlet]}</div>
          <div style={{ fontSize: '16px', fontWeight: 800, lineHeight: 1.35 }}>"{question.question}"</div>
        </div>
      </div>
      <div role="radiogroup" aria-label="Your answer" style={{ display: 'grid', gap: '8px', marginTop: '10px' }}>
        {question.answers.map((a) => {
          const tone = PRESS_TONES[a.tone];
          const on = picked?.id === a.id;
          return (
            <button
              key={a.id}
              role="radio"
              aria-checked={on}
              onClick={() => setPicked(a)}
              style={{
                ...answerBtn,
                borderStyle: 'solid',
                borderWidth: on ? '2px 2px 2px 5px' : '1px 1px 1px 5px',
                borderColor: on ? tone.color : `#CBD5E1 #CBD5E1 #CBD5E1 ${tone.color}`,
                ...(on ? { background: tone.tint, padding: '7px 10px 8px' } : {})
              }}
            >
              <span style={{ display: 'inline-flex', gap: '4px', fontSize: '11px', fontWeight: 800, color: tone.color, background: tone.tint, borderRadius: '999px', padding: '1px 8px', marginBottom: '3px' }}>
                {tone.icon} {tone.name}
              </span>
              <div style={{ fontWeight: 800, fontStyle: 'italic', fontSize: '14px', lineHeight: 1.3 }}>“{a.text}”</div>
              <Chips fx={pressReaction(a)} />
            </button>
          );
        })}
      </div>
      <button onClick={() => setSaid({ answer: null })} style={{ ...answerBtn, minHeight: '44px', marginTop: '10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', background: '#F8FAFC', border: '1px dashed #CBD5E1' }}>
        <span>
          <b style={{ fontSize: '13.5px' }}>Leave without questions</b>
          <span style={{ display: 'block', fontSize: '12px', color: '#475569' }}>"No comment."</span>
        </span>
        <Chips fx={pressReaction(null)} />
      </button>
    </Sheet>
  );
};

const CHIP: Record<'up' | 'down' | 'next', React.CSSProperties> = {
  up: { background: '#DCFCE7', color: '#166534' },
  down: { background: '#FEE2E2', color: '#991B1B' },
  next: { background: '#FEF3C7', color: '#92400E' }
};
const Chips: React.FC<{ fx: PressReaction }> = ({ fx }) => (
  <span style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginTop: '5px' }}>
    {fx.chips.map((c) => (
      <span key={c.text} style={{ fontSize: '12px', fontWeight: 800, borderRadius: '8px', padding: '2px 8px', ...CHIP[c.kind] }}>
        {c.text}
      </span>
    ))}
  </span>
);
const ReactionRows: React.FC<{ fx: PressReaction }> = ({ fx }) => (
  <div style={{ display: 'grid', gap: '6px', marginTop: '12px' }}>
    {fx.rows.map((r) => (
      <div key={r.title} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 10px', borderRadius: '10px', background: '#F8FAFC', border: '1px solid #E2E8F0' }}>
        <span aria-hidden style={{ fontSize: '18px', width: '24px', textAlign: 'center' }}>{r.icon}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <b style={{ display: 'block', fontSize: '13.5px' }}>{r.title}</b>
          {r.detail && <span style={{ fontSize: '12px', color: '#475569' }}>{r.detail}</span>}
        </div>
        <span style={{ fontWeight: 900, fontSize: '13px', whiteSpace: 'nowrap', color: r.kind === 'up' ? '#15803D' : r.kind === 'down' ? '#B91C1C' : '#B45309' }}>{r.mark}</span>
      </div>
    ))}
  </div>
);

const answerBtn: React.CSSProperties = {
  display: 'block',
  width: '100%',
  textAlign: 'left',
  minHeight: '52px',
  padding: '8px 11px 9px',
  borderRadius: '12px',
  background: '#fff',
  color: '#0F172A',
  font: 'inherit',
  cursor: 'pointer',
  boxShadow: '0 1px 2px rgba(15,23,42,.06)'
};
const gain: React.CSSProperties = { fontSize: '12px', fontWeight: 700, borderRadius: '999px', padding: '2px 8px', background: '#DCFCE7', color: '#166534' };
