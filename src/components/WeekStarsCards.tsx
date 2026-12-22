import React from 'react';
import { useGameStore } from '../store/gameStore';
import { historyCard, historyMuted } from './historyStyles';

/** The Hub after a week: its Players of the Week in the district, the next grouping and the state. */
export const WeekStarsCards: React.FC = () => {
  const stars = useGameStore((s) => s.weekStars);
  const year = useGameStore((s) => s.currentYear);
  const week = useGameStore((s) => s.currentWeek);
  const userTeamId = useGameStore((s) => s.userTeamId);
  const openPlayerCard = useGameStore((s) => s.openPlayerCard);
  if (!stars || stars.year !== year || stars.week !== week - 1 || !stars.groups.length) return null;
  return (
    <section aria-label="Players of the Week">
      <h2 style={{ margin: '12px 0 8px', fontSize: '16px', fontWeight: 900 }}>⭐ Players of the Week</h2>
      {stars.groups.map((group) => (
        <div key={group.id} style={{ ...historyCard, padding: 0, overflow: 'hidden' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', padding: '8px 12px', background: '#F1F5F9', fontWeight: 900, fontSize: '14px' }}>
            <span style={oneLine}>{group.title}</span>
            <span style={{ ...historyMuted, fontSize: '11.5px', whiteSpace: 'nowrap' }}>week {stars.week}</span>
          </div>
          {group.rows.map((row, i) => (
            <div key={row.id} onClick={() => openPlayerCard(row.id)} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '7px 12px', borderTop: '1px solid #E2E8F0', background: row.teamId === userTeamId ? '#FFFBEB' : '#fff', cursor: 'pointer' }}>
              <span style={{ flex: '0 0 18px', fontWeight: 900, textAlign: 'center' }}>{i + 1}</span>
              <span style={{ minWidth: 0, flex: 1 }}>
                <span style={{ ...oneLine, fontWeight: 800, fontSize: '13.5px' }}>{row.name}</span>
                <span style={{ ...oneLine, ...historyMuted, fontSize: '11.5px' }}>
                  {row.team} · {row.pos} · {row.line}
                </span>
              </span>
            </div>
          ))}
        </div>
      ))}
    </section>
  );
};

const oneLine: React.CSSProperties = { display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 };
