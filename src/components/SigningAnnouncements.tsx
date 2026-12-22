import React, { useState } from 'react';
import { FeederOutcome } from '../types/game';

/** Signing day for top recruits: one screen each, Next or Skip. The kid decides: it only says where he signed. */
export const SigningAnnouncements: React.FC<{ outcomes: FeederOutcome[]; userSchool: string; onClose: () => void }> = ({ outcomes, userSchool, onClose }) => {
  const [i, setI] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const o = outcomes[i];
  if (!o) return null;
  const school = o.outcome === 'JOINED' ? userSchool : (o.destinationName ?? 'another school');
  const last = i === outcomes.length - 1;
  return (
    <div role="dialog" aria-modal="true" aria-label="Signing day" style={{ position: 'fixed', inset: 0, zIndex: 300, background: '#0F172A', color: '#fff', display: 'grid', placeItems: 'center', padding: '20px' }}>
      <div style={{ maxWidth: '420px', width: '100%', display: 'grid', gap: '12px', textAlign: 'center' }}>
        <div style={{ fontSize: '12px', letterSpacing: '0.08em', color: '#FBBF24', fontWeight: 800 }}>
          SIGNING DAY · {i + 1} OF {outcomes.length}
        </div>
        <div style={{ fontSize: '26px', fontWeight: 900 }}>{o.prospectName}</div>
        <div style={{ color: '#CBD5E1' }}>
          {o.position} · {o.potential} potential
        </div>
        {!revealed ? (
          <button className="ui-btn ui-btn-block" onClick={() => setRevealed(true)}>
            Tap to hear where he signed
          </button>
        ) : (
          <div style={{ fontSize: '20px', fontWeight: 900, color: o.outcome === 'JOINED' ? '#4ADE80' : '#FCA5A5' }}>
            {o.outcome === 'JOINED' ? `Signed with ${school}. Welcome to the team.` : `Signed with ${school}.`}
          </div>
        )}
        <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
          <button
            className="ui-btn"
            onClick={() => {
              if (last) onClose();
              else {
                setI(i + 1);
                setRevealed(false);
              }
            }}
          >
            {last ? 'Done' : 'Next'}
          </button>
          {!last && (
            <button className="ui-btn" onClick={onClose}>
              Skip
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
