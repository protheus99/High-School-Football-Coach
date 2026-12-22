import React, { useEffect, useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { CollegeRecruitingView } from './CollegeRecruitingView';
import { FormerPlayersView } from './FormerPlayersView';

/** Team › College: today's recruiting for the current class, with a two-way switch to the Former players list. */
export const CollegeSection: React.FC<{ focusPlayerId?: string | null }> = ({ focusPlayerId }) => {
  const count = useGameStore((s) => s.alumni.length);
  const [view, setView] = useState<'CURRENT' | 'FORMER'>(() => (useGameStore.getState().formerPlayersOpen ? 'FORMER' : 'CURRENT'));
  useEffect(() => {
    if (useGameStore.getState().formerPlayersOpen) useGameStore.getState().setFormerPlayersOpen(false);
  }, []);
  const showing = focusPlayerId ? 'CURRENT' : view;
  const tab = (id: 'CURRENT' | 'FORMER', label: string) => (
    <button key={id} type="button" role="tab" aria-selected={showing === id} onClick={() => setView(id)} style={{ flex: 1, minHeight: 40, border: 'none', background: showing === id ? '#0F172A' : '#fff', color: showing === id ? '#fff' : '#334155', fontWeight: 800, fontSize: 13, cursor: 'pointer' }}>
      {label}
    </button>
  );
  return (
    <>
      <div className="ui-screen" style={{ paddingBottom: 0 }}>
        <div role="tablist" aria-label="College" style={{ display: 'flex', border: '1px solid #CBD5E1', borderRadius: 10, overflow: 'hidden' }}>
          {tab('CURRENT', 'Current class')}
          {tab('FORMER', `Former players${count ? ` (${count})` : ''}`)}
        </div>
      </div>
      {showing === 'CURRENT' ? (
        <CollegeRecruitingView focusPlayerId={focusPlayerId} />
      ) : (
        <div className="ui-screen" style={{ maxWidth: 900 }}>
          <FormerPlayersView />
        </div>
      )}
    </>
  );
};
