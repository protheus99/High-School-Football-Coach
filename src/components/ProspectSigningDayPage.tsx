import React, { useState } from 'react';
import { Player, Team } from '../types/game';
import { useGameStore } from '../store/gameStore';
import { PlayerDetailModal } from './PlayerDetailModal';
import { ProspectSigningDayStep } from './ProspectSigningDayStep';

/**
 * Prospect Signing Day as a full page, shown once when the coach moves on from pre season week 2 (the Hub card
 * "Prospect signing day" opens it again). One tap on Continue returns to the app; the full results board stays in
 * Prospects › Students.
 */
export const ProspectSigningDayPage: React.FC<{ team: Team }> = ({ team }) => {
  const results = useGameStore((s) => s.lastFeederResults) ?? [];
  const year = useGameStore((s) => s.currentYear);
  const setOpen = useGameStore((s) => s.setSigningCardOpen);
  const [viewed, setViewed] = useState<Player | null>(null);
  return (
    <div style={{ background: '#0F172A', minHeight: '100vh', padding: '12px 12px 96px' }}>
      {viewed && <PlayerDetailModal player={viewed} isOwnPlayer team={team} onClose={() => setViewed(null)} />}
      <div style={{ maxWidth: '520px', margin: '0 auto' }}>
        <p style={{ color: '#94A3B8', textAlign: 'center', fontSize: '12px', margin: '8px 0 10px', letterSpacing: '0.04em' }}>PRE SEASON WEEK 2 · PROSPECT SIGNING DAY</p>
        <ProspectSigningDayStep team={team} year={year} results={results} onOpen={setViewed} />
        <p style={{ color: '#94A3B8', fontSize: '12px', textAlign: 'center', margin: '12px 4px 0' }}>Tap a row for the player card. The full board, with who chose a rival, is in Prospects › Students.</p>
      </div>
      <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, padding: '12px 16px', paddingBottom: 'calc(12px + env(safe-area-inset-bottom))', background: '#fff', borderTop: '1px solid #E2E8F0', zIndex: 50 }}>
        <button className="ui-btn ui-btn-block" style={{ background: '#047857', borderColor: '#047857', color: '#fff', minHeight: '50px', fontSize: '16px', maxWidth: '520px', margin: '0 auto', display: 'block' }} onClick={() => setOpen(false)}>
          Continue
        </button>
      </div>
    </div>
  );
};
