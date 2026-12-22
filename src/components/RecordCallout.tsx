import React, { useEffect } from 'react';
import { RecordFall, SCOPE_TAG } from '../sim/recordFalls';

const SHOW_MS = 3500;

/** The strip that says a record just fell: over the foot of the field, gone by itself or on a tap. */
export const RecordCallout: React.FC<{ falls: RecordFall[]; onDone: () => void }> = ({ falls, onDone }) => {
  useEffect(() => {
    const t = setTimeout(onDone, SHOW_MS + (Math.min(falls.length, 3) - 1) * 1500);
    return () => clearTimeout(t);
  }, [falls, onDone]);
  return (
    <button type="button" onClick={onDone} aria-live="polite" style={{ position: 'absolute', left: 8, right: 8, bottom: 8, zIndex: 6, display: 'block', textAlign: 'left', background: '#0F172A', color: '#fff', border: '3px solid #FACC15', borderRadius: '12px', padding: '6px 10px', cursor: 'pointer', font: 'inherit' }}>
      <RecordLines falls={falls} dark />
    </button>
  );
};

/** One line a record (three at most, then a count): used by the call-out and the game recap. */
export const RecordLines: React.FC<{ falls: RecordFall[]; dark?: boolean }> = ({ falls, dark }) => (
  <>
    {falls.slice(0, 3).map((f) => (
      <span key={f.key} style={{ display: 'flex', gap: '8px', alignItems: 'center', padding: '2px 0' }}>
        <span style={{ flex: '0 0 64px', textAlign: 'center', background: '#FACC15', color: '#422006', borderRadius: '6px', fontSize: '10px', fontWeight: 900, lineHeight: 1.2, padding: '3px 0', textTransform: 'uppercase' }}>{SCOPE_TAG[f.scope]}</span>
        <span style={{ minWidth: 0 }}>
          <span style={{ display: 'block', fontSize: '13.5px', fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{f.headline}</span>
          <span style={{ display: 'block', fontSize: '11.5px', color: dark ? '#CBD5E1' : '#64748B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{f.detail}</span>
        </span>
      </span>
    ))}
    {falls.length > 3 && <span style={{ display: 'block', fontSize: '11.5px', fontWeight: 800 }}>+{falls.length - 3} more</span>}
  </>
);
