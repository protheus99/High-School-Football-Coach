import React from 'react';
import { FeederProspect, PitchTopic } from '../types/game';
import { CONTACT_ACTIONS, ContactAction } from '../sim/feederEngine';
import { CaseStrength, PITCH_LABELS, PITCH_TOPICS, PitchReaction } from '../sim/recruitingPitch';
import { OUTCOME_TONE, pitchText } from '../sim/pitchLines';

const overlay: React.CSSProperties = { position: 'fixed', inset: 0, background: 'rgba(15,23,42,.55)', zIndex: 200, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' };
const sheet: React.CSSProperties = { background: '#fff', width: '100%', maxWidth: '520px', borderRadius: '16px 16px 0 0', padding: '14px 14px 18px', display: 'grid', gap: '8px', maxHeight: '85vh', overflowY: 'auto' };

const CASE_STYLE: Record<CaseStrength, { label: string; color: string; background: string }> = {
  STRONG: { label: 'Strong case', color: '#166534', background: '#DCFCE7' },
  FAIR: { label: 'Fair case', color: '#92400E', background: '#FEF3C7' },
  WEAK: { label: 'Weak case', color: '#991B1B', background: '#FEE2E2' }
};

const LEARNED_WORDS = { TOP: 'Top want', SECOND: 'A want', NONE: 'Not a big want' } as const;
const LEARNED_STYLE = { TOP: { color: '#166534', background: '#DCFCE7' }, SECOND: { color: '#1E40AF', background: '#DBEAFE' }, NONE: { color: '#475569', background: '#F1F5F9' } } as const;

/** What matters to him: four chips, unknown until a pitch teaches it. */
export const WhatMatters: React.FC<{ prospect: FeederProspect }> = ({ prospect }) => {
  const learned = prospect.pitch?.learned ?? {};
  const known = PITCH_TOPICS.filter((t) => learned[t]).length;
  return (
    <div style={{ display: 'grid', gap: '4px' }}>
      <div style={{ fontSize: '12px', color: '#64748B' }}>What matters to him · {known} of 4 known</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
        {PITCH_TOPICS.map((t) => {
          const l = learned[t];
          const style = l ? LEARNED_STYLE[l] : { color: '#64748B', background: '#F1F5F9' };
          return (
            <span key={t} style={{ fontSize: '11.5px', fontWeight: 700, borderRadius: '999px', padding: '2px 9px', ...style }}>
              {PITCH_LABELS[t]}: {l ? LEARNED_WORDS[l] : '?'}
            </span>
          );
        })}
      </div>
    </div>
  );
};

/** Step 2 of a contact: what to say. */
export const PitchSheet: React.FC<{
  prospect: FeederProspect;
  action: ContactAction;
  cases: Record<PitchTopic, CaseStrength>;
  onPick: (topic: PitchTopic | undefined) => void;
  onClose: () => void;
}> = ({ prospect, action, cases, onPick, onClose }) => {
  const { label, cost } = CONTACT_ACTIONS[action];
  return (
    <div style={overlay} role="dialog" aria-modal="true" aria-label="Choose your pitch" onClick={onClose}>
      <div style={sheet} onClick={(e) => e.stopPropagation()}>
        <div style={{ fontWeight: 900, fontSize: '16px' }}>
          {label} {prospect.name.split(' ')[0]} · ₡{cost}
        </div>
        <div style={{ fontSize: '12.5px', color: '#64748B' }}>What do you want to talk about? Your case describes your school only. What matters to him you find out from his reaction.</div>
        <WhatMatters prospect={prospect} />
        {PITCH_TOPICS.map((t) => (
          <button key={t} onClick={() => onPick(t)} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', minHeight: '46px', padding: '8px 12px', border: '1px solid #CBD5E1', borderRadius: '10px', background: '#fff', font: 'inherit', fontWeight: 800, cursor: 'pointer' }}>
            {PITCH_LABELS[t]}
            <span style={{ fontSize: '11.5px', borderRadius: '999px', padding: '2px 9px', color: CASE_STYLE[cases[t]].color, background: CASE_STYLE[cases[t]].background }}>{CASE_STYLE[cases[t]].label}</span>
          </button>
        ))}
        <button onClick={() => onPick(undefined)} style={{ minHeight: '44px', border: 'none', borderRadius: '10px', background: '#E2E8F0', font: 'inherit', fontWeight: 800, cursor: 'pointer' }}>
          Just check in
        </button>
        <button onClick={onClose} style={{ minHeight: '40px', border: 'none', background: 'none', color: '#64748B', font: 'inherit', cursor: 'pointer' }}>
          Cancel
        </button>
      </div>
    </div>
  );
};

/** Step 3: how he took it. Words only, no numbers. */
export const ReactionSheet: React.FC<{ prospect: FeederProspect; action: ContactAction; reaction: PitchReaction; week: number; committed?: boolean; onClose: () => void }> = ({ prospect, action, reaction, week, committed, onClose }) => {
  const text = pitchText(prospect.id, week, reaction.topic, reaction.outcome, action, reaction.repeat);
  const tone = OUTCOME_TONE[reaction.outcome];
  const color = tone === 'good' ? '#166534' : tone === 'poor' ? '#991B1B' : '#92400E';
  const learnedWord = reaction.rank === 'TOP' ? 'is his top want' : reaction.rank === 'SECOND' ? 'matters to him' : 'is not a big want for him';
  return (
    <div style={overlay} role="dialog" aria-modal="true" aria-label="His reaction" onClick={onClose}>
      <div style={sheet} onClick={(e) => e.stopPropagation()}>
        <div style={{ fontSize: '12px', color: '#64748B' }}>
          {CONTACT_ACTIONS[action].label} · {PITCH_LABELS[reaction.topic]}
        </div>
        <div style={{ fontWeight: 900, fontSize: '19px', color }}>{text.headline}</div>
        <div style={{ fontSize: '13px', color: '#475569' }}>{text.scene}</div>
        <div style={{ fontStyle: 'italic', fontSize: '14px', background: '#F8FAFC', borderLeft: `4px solid ${color}`, padding: '8px 10px', borderRadius: '6px' }}>{text.quote}</div>
        {text.hint && <div style={{ fontSize: '12.5px', color: '#64748B' }}>{text.hint}</div>}
        {committed && (
          <div style={{ background: '#DCFCE7', color: '#166534', fontWeight: 800, borderRadius: '8px', padding: '8px 10px' }}>
            ✅ Verbal commitment! {prospect.name} told you he is coming. Keep in touch until signing day.
          </div>
        )}
        <div style={{ fontSize: '13px' }}>
          <b>Learned:</b> {PITCH_LABELS[reaction.topic]} {learnedWord}.
        </div>
        <div style={{ fontSize: '13px', color: '#475569' }}>{reaction.pitchGain > 0 ? 'The pitch helped.' : reaction.pitchGain < 0 ? 'The pitch hurt a little.' : 'The pitch did not change much.'}</div>
        <button className="ui-btn ui-btn-block" onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  );
};
