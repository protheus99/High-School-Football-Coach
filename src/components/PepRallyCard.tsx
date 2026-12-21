import React, { useState } from 'react';
import { RALLIES, RallyChoice, rallyById } from '../sim/pepRally';
import { Sheet } from './ui/Sheet';

/** The Hub's rivalry-week card: hold the rally (three positive choices) or skip it. */
export const PepRallyCard: React.FC<{
  rivalryName: string;
  done: RallyChoice | 'SKIP' | undefined;
  coachPoints: number;
  onHold: (choice: RallyChoice | 'SKIP') => void;
}> = ({ rivalryName, done, coachPoints, onHold }) => {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<RallyChoice | null>(null);
  const held = done && done !== 'SKIP' ? rallyById(done) : undefined;

  if (done === 'SKIP') return null;
  return (
    <div style={{ background: '#fff', borderRadius: '12px', borderLeft: `5px solid ${held ? '#16A34A' : '#7C3AED'}`, padding: '10px 12px', marginBottom: '8px', boxShadow: '0 1px 2px rgba(15,23,42,.08), 0 2px 8px rgba(15,23,42,.06)' }}>
      <div style={{ fontSize: '10.5px', fontWeight: 800, letterSpacing: '.03em', color: held ? '#15803D' : '#B45309', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {held ? 'PEP RALLY · DONE' : `RIVALRY WEEK · ${rivalryName.toUpperCase()}`}
      </div>
      <div style={{ fontWeight: 800, fontSize: '14.5px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>📣 {held ? held.line : 'Hold the pep rally'}</div>
      <div style={{ fontSize: '12.5px', color: '#64748B' }}>{held ? held.gains.join(' · ') : 'One of three, for this game only.'}</div>
      {!held && (
        <div style={{ display: 'flex', gap: '6px', marginTop: '8px' }}>
          <button className="ui-btn ui-btn-primary" style={{ minHeight: '40px' }} onClick={() => setOpen(true)}>
            Plan the rally
          </button>
          <button className="ui-btn" style={{ minHeight: '40px' }} onClick={() => onHold('SKIP')}>
            Skip
          </button>
        </div>
      )}
      {open && (
        <Sheet
          title="📣 Pep rally"
          subtitle={`${rivalryName} · this game only`}
          onClose={() => setOpen(false)}
          footer={
            <button
              className="ui-btn ui-btn-primary ui-btn-block"
              style={{ minHeight: '50px' }}
              disabled={!picked}
              onClick={() => {
                if (!picked) return;
                onHold(picked);
                setOpen(false);
              }}
            >
              Hold the rally
            </button>
          }
        >
          {RALLIES.map((r) => {
            const short = r.cost > coachPoints;
            return (
              <button
                key={r.id}
                type="button"
                disabled={short}
                aria-pressed={picked === r.id}
                onClick={() => setPicked(r.id)}
                style={{ display: 'block', width: '100%', textAlign: 'left', borderRadius: '12px', border: picked === r.id ? '2px solid #2563EB' : '1px solid #CBD5E1', borderLeft: '5px solid #B91C1C', background: picked === r.id ? '#EFF6FF' : '#fff', padding: '8px 11px', marginBottom: '8px', opacity: short ? 0.55 : 1, color: '#0F172A' }}
              >
                <b style={{ display: 'block', fontSize: '14px', fontStyle: 'italic' }}>“{r.line}”</b>
                <span style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '4px' }}>
                  {r.gains.map((g) => (
                    <i key={g} style={{ fontStyle: 'normal', fontSize: '11.5px', fontWeight: 800, borderRadius: '999px', padding: '1px 7px', background: '#DCFCE7', color: '#166534' }}>
                      {g}
                    </i>
                  ))}
                  {r.cost > 0 && (
                    <i style={{ fontStyle: 'normal', fontSize: '11.5px', fontWeight: 800, borderRadius: '999px', padding: '1px 7px', background: '#FEF3C7', color: '#92400E' }}>costs ₡{r.cost}</i>
                  )}
                </span>
              </button>
            );
          })}
        </Sheet>
      )}
    </div>
  );
};
