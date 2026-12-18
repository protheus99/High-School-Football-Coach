import React, { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { RECORD_STATS, recordOf } from '../sim/recordBook';
import { teamRecords } from '../sim/teamRecords';
import { PlayerHistorySheet, PlayerLink } from './PlayerHistoryCard';
import { historyCard, historyMuted, historyRow, historyTitle } from './historyStyles';

const GROUPS = ['Rushing', 'Passing', 'Receiving', 'Defense', 'Kicking'] as const;
const SPANS = [
  { span: 'game', label: 'game' },
  { span: 'season', label: 'season' },
  { span: 'career', label: 'career' }
] as const;

/** Team › Records: the current school's team records, then every player record with who holds it (the name opens his card). */
export const RecordsView: React.FC = () => {
  const almanac = useGameStore((s) => s.almanac);
  const team = useGameStore((s) => s.leagueTeams.find((t) => t.id === s.userTeamId));
  const [card, setCard] = useState<string | null>(null);
  const groups = teamRecords(almanac);
  const book = almanac.records;
  const empty = groups.length === 0;
  return (
    <div className="ui-screen" style={{ maxWidth: '640px' }}>
      <div style={{ ...historyTitle, fontSize: '18px', marginBottom: '8px' }}>{team?.name ?? 'School'} Records</div>
      {empty && <div style={historyCard}>No records yet: they are written at the banquet, after the first season.</div>}
      {groups.map((g) => (
        <div key={g.title} style={historyCard}>
          <div style={historyTitle}>{g.title}</div>
          {g.rows.map((r, i) => (
            <div key={r.label} style={{ ...historyRow, ...(i === 0 ? { borderTop: 'none' } : {}) }}>
              <span>{r.label}</span>
              <span>
                <strong>{r.value}</strong> <span style={historyMuted}>· {r.detail}</span>
              </span>
            </div>
          ))}
        </div>
      ))}
      {!empty &&
        GROUPS.map((group) => (
          <div key={group} style={historyCard}>
            <div style={historyTitle}>{group}</div>
            {RECORD_STATS.filter((s) => s.group === group).flatMap(({ key, label }) =>
              SPANS.map(({ span, label: spanLabel }) => ({ key, label: `${label}, ${spanLabel}`, best: recordOf(book, 'school', key, span)[0] }))
            )
              .filter((r) => r.best)
              .map((r, i) => (
                <div key={r.label} style={{ ...historyRow, ...(i === 0 ? { borderTop: 'none' } : {}) }}>
                  <span style={{ minWidth: 0 }}>{r.label}</span>
                  <span style={{ whiteSpace: 'nowrap' }}>
                    <strong>{r.best.v.toLocaleString()}</strong> ·{' '}
                    <PlayerLink id={r.best.pid} name={r.best.name} onOpen={setCard} /> <span style={historyMuted}>&apos;{String(r.best.y).slice(-2)}</span>
                  </span>
                </div>
              ))}
          </div>
        ))}
      {!empty && <div style={historyMuted}>Tap a name for the player card. State and national records show on a player&apos;s card when he holds one.</div>}
      {card && <PlayerHistorySheet id={card} onClose={() => setCard(null)} />}
    </div>
  );
};
