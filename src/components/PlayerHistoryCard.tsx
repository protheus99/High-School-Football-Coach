import React from 'react';
import { useGameStore } from '../store/gameStore';
import { careerFromRows } from '../sim/almanacWriter';
import { formatHeight } from '../sim/playerBio';
import { awardLabel, historyCard, historyMuted, historyRow, historyTitle, lineText, recordsHeldBy } from './historyStyles';

/** One player's card from the almanac: bio, a row for each season, awards and the records he holds. Works for players who have graduated. */
export const PlayerHistoryCard: React.FC<{ id: string }> = ({ id }) => {
  const almanac = useGameStore((s) => s.almanac);
  const p = almanac.players[id];
  if (!p) return <div style={historyCard}>This player isn&apos;t in the history book.</div>;
  const last = p.rows[p.rows.length - 1];
  const career = careerFromRows(p.rows);
  const held = recordsHeldBy(almanac, id);
  const awards = almanac.seasons.flatMap((s) => s.awards.filter((a) => a.playerId === id).map((a) => ({ y: s.y, award: a.award })));
  return (
    <div>
      <div style={historyCard}>
        <div style={{ ...historyTitle, fontSize: '20px' }}>
          #{p.num} {p.f} {p.l} <span style={historyMuted}>{p.pos}</span>
        </div>
        <div style={historyMuted}>
          {p.rows[0].y}-{last.y} · {last.h ? formatHeight(last.h) : ''} {last.w ? `${last.w} lb` : ''} · rating {p.rows[0].ovr} to {last.ovr}
          {p.grad ? ` · class of ${p.grad}` : ''}
        </div>
        {p.college && <div style={historyMuted}>College: {p.college}</div>}
        {(held.named.length > 0 || held.school > 0) && (
          <div style={{ marginTop: '8px', fontSize: '12.5px', fontWeight: 700, background: '#FEF3C7', color: '#92400E', borderRadius: '8px', padding: '6px 8px' }}>
            {held.named.map((n) => (
              <div key={n}>🏅 {n}</div>
            ))}
            {held.school > 0 && <div>🏅 {held.school} school {held.school === 1 ? 'record' : 'records'}</div>}
          </div>
        )}
      </div>
      <div style={historyCard}>
        <div style={historyTitle}>Seasons</div>
        {[...p.rows].reverse().map((r, i) => (
          <div key={r.y} style={{ ...historyRow, ...(i === 0 ? { borderTop: 'none' } : {}) }}>
            <span>
              {r.y} {r.cls} · {r.ovr0}→{r.ovr}
            </span>
            <span style={historyMuted}>{lineText({ ...r.s })}</span>
          </div>
        ))}
        {p.rows.length > 1 && (
          <div style={{ ...historyRow, fontWeight: 800 }}>
            <span>Career</span>
            <span style={historyMuted}>{lineText(career)}</span>
          </div>
        )}
      </div>
      {awards.length > 0 && (
        <div style={historyCard}>
          <div style={historyTitle}>Awards</div>
          {awards.map((a, i) => (
            <div key={`${a.y}-${a.award}`} style={{ ...historyRow, ...(i === 0 ? { borderTop: 'none' } : {}) }}>
              <span>{awardLabel(a.award)}</span>
              <span style={historyMuted}>{a.y}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/** The player card in a sheet over the page, with a button back. */
export const PlayerHistorySheet: React.FC<{ id: string; onClose: () => void }> = ({ id, onClose }) => (
  <div role="dialog" aria-label="Player card" style={{ position: 'fixed', inset: 0, zIndex: 1400, background: '#F1F5F9', overflowY: 'auto' }}>
    <div style={{ position: 'sticky', top: 0, background: '#0B1220', color: '#fff', padding: '10px 12px', display: 'flex', alignItems: 'center', gap: '10px' }}>
      <button type="button" onClick={onClose} style={{ background: '#1E293B', color: '#fff', border: 0, borderRadius: '8px', padding: '8px 12px', fontWeight: 800, cursor: 'pointer' }}>
        ‹ Back
      </button>
      <strong>Player card</strong>
    </div>
    <div style={{ maxWidth: '640px', margin: '0 auto', padding: '12px' }}>
      <PlayerHistoryCard id={id} />
    </div>
  </div>
);

/** A player's name as a link to his card, when the book has him; plain text when it does not. */
export const PlayerLink: React.FC<{ id?: string; name: string; onOpen: (id: string) => void }> = ({ id, name, onOpen }) => {
  const known = useGameStore((s) => (id ? !!s.almanac.players[id] : false));
  if (!id || !known) return <>{name}</>;
  return (
    <button type="button" onClick={() => onOpen(id)} style={{ all: 'unset', cursor: 'pointer', color: '#1D4ED8', fontWeight: 700, textDecoration: 'underline' }}>
      {name}
    </button>
  );
};
