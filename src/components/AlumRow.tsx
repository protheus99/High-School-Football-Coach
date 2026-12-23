import React from 'react';
import { Alum, AlumSeason } from '../sim/alumni';
import { LabelTone, lastSeasonOf, rowLabel, rowSubline } from '../sim/alumniView';

const TONES: Record<LabelTone, { bg: string; fg: string }> = {
  green: { bg: '#DCFCE7', fg: '#166534' },
  blue: { bg: '#DBEAFE', fg: '#1E40AF' },
  amber: { bg: '#FEF3C7', fg: '#92400E' },
  red: { bg: '#FEE2E2', fg: '#991B1B' },
  gray: { bg: '#F1F5F9', fg: '#475569' }
};

/**
 * One alum, the same on every screen: a square position box, two lines (name and class, then college and a short
 * result) and one fixed-width label. Long text is cropped, never wrapped.
 */
export const AlumRow: React.FC<{ alum: Alum; season?: AlumSeason; now?: boolean; onOpen: (a: Alum) => void }> = ({ alum, season, now, onOpen }) => {
  const s = season ?? lastSeasonOf(alum);
  const label = rowLabel(alum, s, now);
  const tone = TONES[label.tone];
  return (
    <button
      type="button"
      onClick={() => onOpen(alum)}
      style={{ display: 'grid', gridTemplateColumns: '34px minmax(0, 1fr) 78px', gap: 10, alignItems: 'center', width: '100%', minHeight: 48, padding: '6px 0', background: 'none', border: 'none', borderTop: '1px solid #F1F5F9', textAlign: 'left', font: 'inherit', color: 'inherit', cursor: 'pointer' }}
    >
      <span style={{ width: 34, height: 30, borderRadius: 8, background: '#334155', color: '#fff', fontWeight: 900, fontSize: 12, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>{alum.pos}</span>
      <span style={{ minWidth: 0 }}>
        <span style={{ display: 'block', fontWeight: 800, fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {alum.f} {alum.l} · {alum.cy}
          {alum.fol ? ' ☆' : ''}
        </span>
        <span style={{ display: 'block', fontSize: 12.5, color: '#64748B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{rowSubline(alum, s)}</span>
      </span>
      <span style={{ background: tone.bg, color: tone.fg, borderRadius: 6, padding: '3px 0', textAlign: 'center', fontSize: 11, fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label.text}</span>
    </button>
  );
};
