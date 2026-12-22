import React, { useEffect, useState } from 'react';
import { CARD_ROWS, CardColors } from '../sim/signingCard';

/** One row of the class card: whatever leads it (rating, position), the name and its small line, then the trailing label. */
export interface ClassCardRow {
  key: string;
  lead: React.ReactNode;
  name: string;
  sub: React.ReactNode;
  trail: React.ReactNode;
  onClick?: () => void;
}

export interface ClassCardProps {
  colors: CardColors;
  kicker: string;
  school: string;
  sub: string;
  tiles: { value: number; label: string }[];
  rows: ClassCardRow[];
  foot: React.ReactNode;
  /** Rows shown at first; the rest wait behind "+N more" (the picture for sharing is always the top rows). */
  limit?: number;
  /** Rows appear one at a time unless the phone asks for less motion or a tap shows them all. */
  reveal?: boolean;
}

const prefersLessMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Position box: the same 30 px square as the rating box. */
export const SquarePos: React.FC<{ pos: string }> = ({ pos }) => (
  <span style={{ flex: '0 0 30px', width: 30, height: 30, borderRadius: 8, background: '#334155', color: '#fff', fontWeight: 900, fontSize: 12, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>{pos}</span>
);

/** A 30 px square with a letter in it (rating colors come from the caller). */
export const SquareBox: React.FC<{ bg: string; children: React.ReactNode; label?: string }> = ({ bg, children, label }) => (
  <span aria-label={label} style={{ flex: '0 0 30px', width: 30, height: 30, borderRadius: 8, background: bg, color: '#fff', fontWeight: 900, fontSize: 13, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontVariantNumeric: 'tabular-nums' }}>{children}</span>
);

/**
 * The signing-day class card for both signing days: the school's colors, three tiles, up to eight rows and a footer.
 * It fits one phone screen with the button bar below it, so a screenshot is the share. Never shows the coach's name.
 */
export const SigningClassCard: React.FC<ClassCardProps> = ({ colors, kicker, school, sub, tiles, rows, foot, limit = CARD_ROWS, reveal = true }) => {
  const [expanded, setExpanded] = useState(false);
  const animate = reveal && !prefersLessMotion();
  const [shown, setShown] = useState(animate ? 0 : rows.length);
  useEffect(() => {
    if (!animate || shown >= rows.length) return;
    const id = window.setTimeout(() => setShown((n) => n + 1), Math.max(150, Math.min(400, 3000 / Math.max(1, Math.min(rows.length, limit)))));
    return () => window.clearTimeout(id);
  }, [animate, shown, rows.length, limit]);
  const visible = expanded ? rows : rows.slice(0, limit);
  const more = rows.length - limit;
  return (
    <div
      onClick={() => shown < rows.length && setShown(rows.length)}
      style={{ background: colors.main, color: colors.text, borderRadius: 16, overflow: 'hidden', boxShadow: '0 6px 24px rgba(0,0,0,.35)' }}
    >
      <div style={{ padding: '14px 14px 10px', textAlign: 'center', borderBottom: `4px solid ${colors.accent}` }}>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.12em', color: colors.accent, textTransform: 'uppercase' }}>{kicker}</div>
        <h1 style={{ fontSize: 24, fontWeight: 900, lineHeight: 1.1, margin: '4px 0 0', color: 'inherit' }}>{school}</h1>
        <div style={{ fontSize: 12, opacity: 0.85, marginTop: 2 }}>{sub}</div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${tiles.length}, minmax(0, 1fr))`, gap: 6, padding: '10px 12px 4px' }}>
        {tiles.map((t) => (
          <div key={t.label} style={{ background: 'rgba(255,255,255,.14)', borderRadius: 10, textAlign: 'center', padding: '6px 2px' }}>
            <b style={{ display: 'block', fontSize: 22, fontWeight: 900, lineHeight: 1.1 }}>{t.value}</b>
            <span style={{ fontSize: 9.5, fontWeight: 800, letterSpacing: '.05em', textTransform: 'uppercase', opacity: 0.85 }}>{t.label}</span>
          </div>
        ))}
      </div>
      <div style={{ margin: '8px 12px 0', background: '#fff', color: '#0F172A', borderRadius: 12, padding: '2px 10px' }}>
        {rows.length === 0 && <div style={{ padding: '14px 4px', fontSize: 13, color: '#64748B', textAlign: 'center' }}>Nobody on this list yet.</div>}
        {visible.slice(0, shown).map((r, i) => {
          const body = (
            <>
              {r.lead}
              <span style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                <span style={{ display: 'block', fontWeight: 800, fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.name}</span>
                <span style={{ display: 'block', fontWeight: 600, fontSize: 11.5, color: '#64748B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.sub}</span>
              </span>
              {r.trail}
            </>
          );
          const style: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', minHeight: 44, width: '100%', background: 'none', border: 'none', borderTop: i === 0 ? 'none' : '1px solid #F1F5F9', color: 'inherit', font: 'inherit', cursor: r.onClick ? 'pointer' : 'default' };
          return r.onClick ? (
            <button key={r.key} type="button" style={style} onClick={(e) => { e.stopPropagation(); r.onClick?.(); }}>
              {body}
            </button>
          ) : (
            <div key={r.key} style={style}>
              {body}
            </div>
          );
        })}
        {shown >= rows.length && more > 0 && (
          <button type="button" onClick={(e) => { e.stopPropagation(); setExpanded((x) => !x); }} style={{ display: 'block', width: '100%', textAlign: 'center', fontSize: 12, fontWeight: 800, padding: '8px 0', color: '#475569', background: 'none', border: 'none', borderTop: '1px solid #F1F5F9', cursor: 'pointer' }}>
            {expanded ? 'Show fewer ‹' : `+ ${more} more ›`}
          </button>
        )}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '8px 14px 10px', fontSize: 11, opacity: 0.9 }}>{foot}</div>
    </div>
  );
};

export const LevelChip: React.FC<{ label: string; color: string }> = ({ label, color }) => (
  <span style={{ flex: '0 0 auto', display: 'inline-block', borderRadius: 5, padding: '1px 6px', fontSize: 10.5, fontWeight: 900, color: '#fff', background: color }}>{label}</span>
);
