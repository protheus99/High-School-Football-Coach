import React from 'react';
import { Team } from '../types/game';
import { playersOut } from '../sim/previewData';

const MAX_LINES = 3; // the rest are counted: the game card stays short

/** Under Play and Sim on the Hub: the starters who are out, one line each (who replaces them is in the match preview). */
export const HubOutList: React.FC<{ team: Team; onDepthChart: () => void }> = ({ team, onDepthChart }) => {
  const out = playersOut(team);
  if (out.length === 0) return null;
  return (
    <div style={{ marginTop: '8px', border: '1px solid #FECACA', background: '#FFF7F7', borderRadius: '10px', padding: '5px 9px' }} data-testid="hub-out">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
        <b style={{ fontSize: '12px', color: '#991B1B', whiteSpace: 'nowrap' }}>🩹 Out: {out.length}</b>
        <button type="button" onClick={onDepthChart} style={{ flex: 'none', background: 'none', border: 'none', padding: '2px 0', color: '#1D4ED8', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>
          Depth chart ›
        </button>
      </div>
      {out.slice(0, MAX_LINES).map(({ player, pill, reason }) => (
        <div key={player.id} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '3px 0', borderTop: '1px solid #FEE2E2', fontSize: '12.5px', whiteSpace: 'nowrap' }}>
          <b style={{ flex: 'none', width: '24px', fontSize: '11px', color: '#64748B' }}>{player.position}</b>
          <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: 700 }}>{player.name}</span>
          <span style={{ flex: 'none', borderRadius: '999px', padding: '1px 7px', fontSize: '11px', fontWeight: 800, ...(reason === 'INJURY' || reason === 'SEASON' ? { background: '#FEE2E2', color: '#B91C1C' } : { background: '#FEF3C7', color: '#92400E' }) }}>{pill}</span>
        </div>
      ))}
      {out.length > MAX_LINES && <div style={{ fontSize: '12px', color: '#64748B', fontWeight: 700, borderTop: '1px solid #FEE2E2', padding: '2px 0' }}>+{out.length - MAX_LINES} more</div>}
    </div>
  );
};
