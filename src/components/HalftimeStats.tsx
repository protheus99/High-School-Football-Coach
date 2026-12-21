import React from 'react';
import type { BoxScore } from '../sim/almanac';
import { sideLeaders } from '../sim/recapLeaders';
import { shortName } from '../utils/shortName';

/**
 * The halftime stats, before the speech: who leads, the team numbers as split bars (away left, home right, as on the
 * box score), the coach's leaders and what stood out. Every number is one line.
 */
export const HalftimeStats: React.FC<{
  box: BoxScore;
  userSide: 'home' | 'away';
  colors: { away: string; home: string };
  facts: React.ReactNode[];
}> = ({ box, userSide, colors, facts }) => {
  const [home, away] = [box.totals[0], box.totals[1]];
  const ours = box.score[userSide === 'home' ? 0 : 1];
  const theirs = box.score[userSide === 'home' ? 1 : 0];
  const margin = ours - theirs;
  const rows: [string, number, number, boolean?][] = [
    ['Total yards', away.yds, home.yds],
    ['Passing', away.pass, home.pass],
    ['Rushing', away.rush, home.rush],
    ['Turnovers', away.to, home.to, true],
    ['Penalties', away.pen, home.pen, true]
  ];
  const leaders = sideLeaders(box, userSide).slice(0, 3);
  return (
    <>
      <div style={{ textAlign: 'center', fontWeight: 900, fontSize: '14.5px', borderRadius: '9px', padding: '4px', background: margin > 0 ? '#DCFCE7' : margin < 0 ? '#FEE2E2' : '#F1F5F9', color: margin > 0 ? '#14532D' : margin < 0 ? '#991B1B' : '#334155' }}>
        {margin > 0 ? `You lead by ${margin}` : margin < 0 ? `You trail by ${-margin}` : 'Tied at the half'}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
        {([['away', box.away], ['home', box.home]] as const).map(([side, t]) => (
          <span key={side} style={{ textAlign: 'center', fontWeight: 900, fontSize: '12px', color: '#fff', background: colors[side], borderRadius: '7px', padding: '3px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {shortName(t)} {box.score[side === 'home' ? 0 : 1]}
          </span>
        ))}
      </div>
      <div>
        {rows.map(([label, a, h, lowerIsBetter]) => {
          const total = a + h || 1;
          // (for turnovers and flags the bar is the other side's share: the longer one is the better one)
          const share = Math.round(((lowerIsBetter ? h : a) / total) * 100);
          const color = (n: number) => (lowerIsBetter && n > 0 ? '#B91C1C' : '#0F172A');
          return (
            <div key={label} style={{ display: 'grid', gridTemplateColumns: '34px 1fr 34px', gap: '8px', alignItems: 'center', padding: '3px 0', borderTop: '1px solid #E2E8F0' }}>
              <b style={{ fontSize: '15px', color: color(a), fontVariantNumeric: 'tabular-nums' }}>{a}</b>
              <div>
                <div style={{ textAlign: 'center', fontSize: '10.5px', fontWeight: 900, color: '#64748B', textTransform: 'uppercase', letterSpacing: '.05em' }}>{label}</div>
                <div style={{ display: 'flex', height: '6px', borderRadius: '4px', overflow: 'hidden', background: colors.home }}>
                  <span style={{ width: `${a + h === 0 ? 50 : share}%`, background: colors.away, borderRight: '2px solid #fff' }} />
                </div>
              </div>
              <b style={{ fontSize: '15px', color: color(h), textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{h}</b>
            </div>
          );
        })}
      </div>
      {leaders.length > 0 && (
        <div>
          <div style={{ fontSize: '12px', fontWeight: 900, color: '#334155', textTransform: 'uppercase', letterSpacing: '.05em' }}>Your leaders</div>
          {leaders.map((l) => (
            <div key={l.playerId} style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', padding: '3px 0', borderTop: '1px solid #E2E8F0', fontSize: '12.5px', whiteSpace: 'nowrap' }}>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>
                <b>{l.position}</b> {l.name}
              </span>
              <span style={{ flex: 'none' }}>{l.line}</span>
            </div>
          ))}
        </div>
      )}
      {facts.length > 0 && <div className="mp-fh">{facts}</div>}
    </>
  );
};
