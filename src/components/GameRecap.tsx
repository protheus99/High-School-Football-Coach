import React from 'react';
import type { BoxScore } from '../sim/almanac';
import type { HurtPlayer } from '../types/game';
import { sideLeaders } from '../sim/recapLeaders';
import { shortName } from '../utils/shortName';
import { Sheet } from './ui/Sheet';
import { PostGameSteps } from './PostGameSteps';
import { RecordLines } from './RecordCallout';
import type { RecordFall } from '../sim/recordFalls';

const NO_SIM_HIGHLIGHTS = 'No highlights available for simmed game, play the game in to see highlights.';

/** The recap after a game, played or simmed: the score by quarter, team totals, game leaders and the coach's injuries. */
export const GameRecap: React.FC<{
  box: BoxScore;
  userSide: 'home' | 'away';
  hurt: HurtPlayer[];
  steps: boolean; // the three post-game steps are still to do (a recap reopened from the Hub has none)
  nextLabel: string;
  onNext: () => void;
  onBoxScore?: () => void; // the full box score (a played game)
  highlights?: React.ReactNode;
  records?: RecordFall[]; // records the coach's players passed in this game
}> = ({ box, userSide, hurt, steps, nextLabel, onNext, onBoxScore, highlights, records = [] }) => {
  const sim = box.sim === 1;
  const [home, away] = [box.home, box.away];
  const overtime = box.quarters[0].length > 4 || box.ot !== undefined;
  const totals: [string, number, number, boolean?][] = [
    ['Total yards', box.totals[1].yds, box.totals[0].yds],
    ['Passing', box.totals[1].pass, box.totals[0].pass],
    ['Rushing', box.totals[1].rush, box.totals[0].rush],
    ['Turnovers', box.totals[1].to, box.totals[0].to, true],
    ...(sim ? [] : [['Penalties', box.totals[1].pen, box.totals[0].pen, true] as [string, number, number, boolean]])
  ];
  const mine = sideLeaders(box, userSide);
  const theirs = sideLeaders(box, userSide === 'home' ? 'away' : 'home').slice(0, 2);
  const theirName = shortName(userSide === 'home' ? away : home);

  return (
    <Sheet
      title="Game recap"
      subtitle={`Week ${box.w}${sim ? ' · simmed' : ''}`}
      dismissible={false}
      footer={
        <button className="ui-btn ui-btn-primary ui-btn-block" style={{ minHeight: '50px' }} onClick={onNext}>
          {nextLabel}
        </button>
      }
    >
      {highlights}
      {steps && <PostGameSteps step={0} />}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center', textAlign: 'center', marginBottom: '6px' }}>
        {[away, null, home].map((t, i) =>
          t ? (
            <div key={t.id} style={{ minWidth: 0 }}>
              <div style={{ fontSize: '12.5px', fontWeight: 800, color: '#475569', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{shortName(t)}</div>
              <div style={{ fontSize: '34px', fontWeight: 900, lineHeight: 1 }}>{box.score[i === 0 ? 1 : 0]}</div>
            </div>
          ) : (
            <div key="final" style={{ fontSize: '12px', fontWeight: 800, color: '#15803D', padding: '0 8px' }}>
              FINAL{overtime ? ' (OT)' : ''}
            </div>
          )
        )}
      </div>

      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>
        <thead>
          <tr style={{ color: '#64748B', fontSize: '11px' }}>
            <th style={{ textAlign: 'left' }}> </th>
            {box.quarters[0].map((_, i) => (
              <th key={i}>{i < 4 ? i + 1 : 'OT'}</th>
            ))}
            <th>T</th>
          </tr>
        </thead>
        <tbody>
          {([[away, 1], [home, 0]] as const).map(([t, k]) => (
            <tr key={t.id} style={{ borderTop: '1px solid #E2E8F0' }}>
              <td style={{ textAlign: 'left', whiteSpace: 'nowrap' }}>{shortName(t)}</td>
              {box.quarters[k].map((n, i) => (
                <td key={i}>{n}</td>
              ))}
              <td style={{ fontWeight: 900 }}>{box.score[k]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {sim && <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '2px' }}>Quarter scores are approximate for a simmed game.</div>}

      <div style={{ marginTop: '10px' }}>
        {totals.map(([label, a, h, lowerIsBetter]) => (
          <div key={label} style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: '8px', padding: '3px 0', borderTop: '1px solid #E2E8F0', fontSize: '13px', fontVariantNumeric: 'tabular-nums' }}>
            <span style={{ textAlign: 'right', color: lowerIsBetter && a > 0 ? '#B91C1C' : undefined }}>{a}</span>
            <span style={{ fontSize: '11.5px', color: '#64748B', alignSelf: 'center' }}>{label}</span>
            <span style={{ color: lowerIsBetter && h > 0 ? '#B91C1C' : undefined }}>{h}</span>
          </div>
        ))}
      </div>

      {records.length > 0 && (
        <div style={{ marginTop: '10px' }}>
          <div style={{ fontSize: '13px', fontWeight: 800, margin: '0 0 2px' }}>👑 Records broken</div>
          <RecordLines falls={records} />
        </div>
      )}

      <div style={{ fontSize: '13px', fontWeight: 800, margin: '10px 0 2px' }}>Game leaders</div>
      {[...mine.map((l) => ({ ...l, team: '' })), ...theirs.map((l) => ({ ...l, team: theirName }))].map((l) => (
        <div key={l.playerId} style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', padding: '4px 0', borderTop: '1px solid #E2E8F0', fontSize: '12.5px', color: l.team ? '#64748B' : '#0F172A', whiteSpace: 'nowrap' }}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>
            <b>{l.position}</b> {l.name}
            {l.team && ` (${l.team})`}
          </span>
          <span style={{ flex: 'none' }}>{l.line}</span>
        </div>
      ))}

      {hurt.length > 0 && (
        <div style={{ marginTop: '10px', padding: '6px 10px', borderRadius: '10px', background: '#FEF3C7', color: '#92400E', fontSize: '12.5px' }}>
          <b>🩹 {hurt.length} hurt</b>
          {hurt.map((p) => (
            <div key={`${p.position}-${p.name}`} style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {p.position} {p.name} · {p.severity === 'SEASON_ENDING' ? 'out for the season' : `${p.weeks} wk${p.weeks === 1 ? '' : 's'}`}
            </div>
          ))}
        </div>
      )}
      {sim && <p style={{ fontSize: '12.5px', color: '#475569', margin: '10px 0 0' }}>{NO_SIM_HIGHLIGHTS}</p>}
      {onBoxScore && (
        <button onClick={onBoxScore} style={{ minHeight: '40px', background: 'none', border: 'none', color: '#1D4ED8', fontWeight: 700, fontSize: '14px', cursor: 'pointer', padding: '0' }}>
          Full box score and around the state ›
        </button>
      )}
    </Sheet>
  );
};
