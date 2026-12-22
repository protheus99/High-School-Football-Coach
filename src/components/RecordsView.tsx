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

const SCOPES = [
  { id: 'school', label: 'School' },
  { id: 'class', label: 'Class' },
  { id: 'state', label: 'State' },
  { id: 'national', label: 'National' }
] as const;

/** Team › Records: the current school's team records, then player records by level (school, class, state, national) with who holds each. */
export const RecordsView: React.FC = () => {
  const almanac = useGameStore((s) => s.almanac);
  const team = useGameStore((s) => s.leagueTeams.find((t) => t.id === s.userTeamId));
  const [card, setCard] = useState<string | null>(null);
  const [scope, setScope] = useState<(typeof SCOPES)[number]['id']>('school');
  const school = scope === 'school';
  const groups = teamRecords(almanac, team?.id);
  const book = almanac.records;
  // the school's own seasons for its level; the state and national books exist from the first banquet anywhere
  const empty = school ? !almanac.seasons.some((s) => s.schoolId === team?.id) : almanac.seasons.length === 0;
  return (
    <div className="ui-screen" style={{ maxWidth: '640px' }}>
      <div style={{ ...historyTitle, fontSize: '18px', marginBottom: '8px' }}>{school ? `${team?.name ?? 'School'} Records` : `${SCOPES.find((sc) => sc.id === scope)!.label} records`}</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px', marginBottom: '10px' }} role="group" aria-label="Level">
        {SCOPES.map((sc) => (
          <button key={sc.id} className="ui-chip" aria-pressed={scope === sc.id} onClick={() => setScope(sc.id)}>
            {sc.label}
          </button>
        ))}
      </div>
      {empty && <div style={historyCard}>No records yet: they are written at the banquet, after the first season.</div>}
      {school && groups.map((g) => (
        <div key={g.title} style={historyCard}>
          <div style={historyTitle}>{g.title}</div>
          {g.rows.map((r, i) => (
            <div key={r.label} style={{ ...historyRow, ...(i === 0 ? { borderTop: 'none' } : {}) }}>
              <span>{r.label}</span>
              <span>
                <strong>{r.value}</strong> {r.detail && <span style={historyMuted}>· {r.detail}</span>}
              </span>
            </div>
          ))}
        </div>
      ))}
      {!empty && GROUPS.every((group) => RECORD_STATS.filter((s) => s.group === group).every(({ key }) => SPANS.every(({ span }) => !recordOf(book, scope, key, span)[0]))) && (
        <div style={historyCard}>No mark has cleared this level&apos;s minimum yet.</div>
      )}
      {!empty &&
        GROUPS.filter((group) => RECORD_STATS.filter((s) => s.group === group).some(({ key }) => SPANS.some(({ span }) => recordOf(book, scope, key, span)[0]))).map((group) => (
          <div key={group} style={historyCard}>
            <div style={historyTitle}>{group}</div>
            {RECORD_STATS.filter((s) => s.group === group).flatMap(({ key, label }) =>
              SPANS.map(({ span, label: spanLabel }) => ({ key, label: `${label}, ${spanLabel}`, best: recordOf(book, scope, key, span)[0] }))
            )
              .filter((r) => r.best)
              .map((r, i) => (
                <div key={r.label} style={{ ...historyRow, ...(i === 0 ? { borderTop: 'none' } : {}) }}>
                  <span style={{ minWidth: 0 }}>{r.label}</span>
                  <span style={{ textAlign: 'right' }}>
                    <strong>{r.best.v.toLocaleString()}</strong> ·{' '}
                    <PlayerLink id={r.best.pid} name={r.best.name} onOpen={setCard} /> <span style={historyMuted}>&apos;{String(r.best.y).slice(-2)}</span>
                    {!school && <span style={{ ...historyMuted, display: 'block' }}>{r.best.team}</span>}
                  </span>
                </div>
              ))}
          </div>
        ))}
      {!empty && <div style={historyMuted}>Tap an underlined name for the player card. A mark must clear a minimum to enter the book.</div>}
      {card && <PlayerHistorySheet id={card} onClose={() => setCard(null)} />}
    </div>
  );
};
