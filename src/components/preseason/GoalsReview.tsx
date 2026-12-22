import React from 'react';
import { useGameStore } from '../../store/gameStore';
import { formatCP } from '../../sim/coachPoints';
import { coachReputation } from '../../sim/jobMarket';
import { requestedBy } from '../../sim/sponsors';
import { PLEDGE_TIERS } from '../../sim/seasonGoals';
import { card, cardTitle, muted, pay } from './stepStyles';

const line = (label: string, met: boolean, cp: number, extra?: string) => (
  <div key={label} style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', padding: '8px 0', borderTop: '1px solid #E2E8F0' }}>
    <span style={{ minWidth: 0, flex: 1 }}>
      <b style={{ display: 'block', fontSize: '14px' }}>{label}</b>
      {extra && <span style={muted}>{extra}</span>}
    </span>
    <span style={{ textAlign: 'right', whiteSpace: 'nowrap', flex: '0 0 auto' }}>
      <b style={{ color: met ? '#15803D' : '#B91C1C', display: 'block', fontSize: '13px' }}>{met ? 'Met' : 'Missed'}</b>
      <span style={met ? pay : muted}>{met ? `+${formatCP(cp)}` : formatCP(0)}</span>
    </span>
  </div>
);

/** The banquet's season goals: each goal met or missed, the Coach Points paid, and what it did to the school and the boosters. */
export const GoalsReview: React.FC = () => {
  const { seasonGoals, currentYear, career } = useGameStore();
  const r = seasonGoals?.settled && seasonGoals.year === currentYear ? seasonGoals.result : undefined;
  if (!seasonGoals || !r) return null;
  const wins = r.history.wins;
  const verdict = wins > r.history.expectedWins + 0.5 ? 'You beat expectations' : wins < r.history.expectedWins - 0.5 ? 'A season short of expectations' : 'About what was expected';
  const rep = career?.seasons.length ? { now: coachReputation(career), before: coachReputation({ ...career, seasons: career.seasons.map((s, i) => (i === career.seasons.length - 1 ? { ...s, expectedWins: undefined } : s)) }) } : null;
  const admin = r.admin;
  const tier = PLEDGE_TIERS[seasonGoals.pledge.tier];
  return (
    <div style={card}>
      <h3 style={{ ...cardTitle, fontSize: '16px' }}>🎯 {currentYear} season goals</h3>
      <div style={{ textAlign: 'center', background: '#0F172A', color: '#fff', borderRadius: '12px', padding: '12px', marginBottom: '8px' }}>
        <b style={{ display: 'block', fontSize: '20px', color: '#FACC15' }}>{verdict}</b>
        <span style={{ fontSize: '13px' }}>
          {wins} wins · {r.history.expectedWins.toFixed(1)} expected
        </span>
      </div>
      <div style={{ ...muted, fontWeight: 800 }}>School administration</div>
      {admin.map((g) => line(g.label, g.met, g.cp))}
      {r.wishes.length > 0 && <div style={{ ...muted, fontWeight: 800, marginTop: '8px' }}>Booster club</div>}
      {r.wishes.map((g, i) => line(g.label, g.met, g.cp, `Request from ${requestedBy(seasonGoals.pledge.wishes[i]?.id ?? g.label, seasonGoals.pledge.wishes.map((w) => w.id))}`))}
      <div role="status" style={{ marginTop: '10px', padding: '8px 10px', borderRadius: '10px', background: r.cp > 0 ? '#DCFCE7' : '#F1F5F9', color: r.cp > 0 ? '#166534' : '#475569', fontWeight: 800, fontSize: '14px' }}>
        {r.cp > 0 ? `✓ ${formatCP(r.cp)} was added to your Coach Points` : 'No goal payout this season'}
      </div>
      <div style={{ ...muted, fontWeight: 800, marginTop: '10px' }}>What it changes</div>
      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderTop: '1px solid #E2E8F0' }}>
        <span>Coach points paid now</span>
        <b style={pay}>+{formatCP(r.cp)}</b>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderTop: '1px solid #E2E8F0' }}>
        <span>School board support</span>
        <b>{r.boardSupport > 0 ? `+${r.boardSupport}` : r.boardSupport < 0 ? `−${-r.boardSupport}` : 'Steady'}</b>
      </div>
      {tier.rewards.length > 0 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderTop: '1px solid #E2E8F0' }}>
          <span>Boosters</span>
          <b>{r.boosterApproval > 0 ? `Approval +${r.boosterApproval}` : r.boosterApproval < 0 ? `Approval −${-r.boosterApproval}` : 'No change'}</b>
        </div>
      )}
      {r.lockBigYearNextSeason && <div style={{ ...muted, color: '#B91C1C', padding: '6px 0', borderTop: '1px solid #E2E8F0' }}>The boosters will not offer a Big year next season.</div>}
      {rep && (
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderTop: '1px solid #E2E8F0' }}>
          <span>
            Your reputation <span style={muted}>(beating expectations counts)</span>
          </span>
          <b>{rep.before === rep.now ? rep.now : `${rep.before} → ${rep.now}`}</b>
        </div>
      )}
    </div>
  );
};
