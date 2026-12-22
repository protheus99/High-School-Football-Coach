import React from 'react';
import { Sheet } from './ui/Sheet';
import { useGameStore } from '../store/gameStore';
import { formatCP, weeklyCpBreakdown } from '../sim/coachPoints';
import { staffBonuses } from '../sim/coachingStaff';
import { SPONSOR_FIRST_WEEK, SPONSOR_LAST_WEEK, SPONSOR_WEEKLY_PER_SPOT, pledgeWeeklyCp } from '../sim/seasonGoals';

const PLEDGE_NAMES = { stay: 'Stay the course', solid: 'Solid season', big: 'Big year' };

/** Where the Coach Points come from, for next week: tap the ₡ badge. */
export const IncomeSheet: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { currentWeek, currentYear, coachTalents, coachingStaff, districtTeams, userTeamId, seasonGoals, preseason } = useGameStore();
  const board = districtTeams.find((t) => t.id === userTeamId)?.programMeters.schoolBoardTrust ?? 70;
  const staff = staffBonuses(coachingStaff);
  const next = currentWeek + 1;
  const b = weeklyCpBreakdown(next, coachTalents, board, { staff });
  const goals = seasonGoals?.year === currentYear ? seasonGoals : null;
  const pledge = goals ? pledgeWeeklyCp(goals.pledge, next) : 0;
  const sponsorIds = preseason?.year === currentYear ? (preseason.sponsors ?? []).filter(Boolean) : [];
  const sponsorPay = sponsorIds.length * SPONSOR_WEEKLY_PER_SPOT;
  const sign = (n: number) => (n > 0 ? `+${formatCP(n)}` : n < 0 ? `−${formatCP(-n)}` : formatCP(0));
  const row = (label: string, detail: string | null, amount: string) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', padding: '9px 0', borderTop: '1px solid #E2E8F0' }}>
      <span style={{ minWidth: 0 }}>
        <b style={{ display: 'block', fontSize: '14px' }}>{label}</b>
        {detail && <span style={{ fontSize: '12px', color: '#64748B' }}>{detail}</span>}
      </span>
      <b style={{ whiteSpace: 'nowrap', fontSize: '14px' }}>{amount}</b>
    </div>
  );
  return (
    <Sheet title="Where your Coach Points come from" subtitle={`Next week (week ${next})`} onClose={onClose} footer={<button className="ui-btn ui-btn-primary ui-btn-block" onClick={onClose}>Done</button>}>
      {row('Weekly allowance', coachTalents.includes('BIGGER_BUDGET') ? 'Includes Bigger Budget' : null, formatCP(b.base))}
      {row('School board support', 'Wins build it, losses cost it', sign(b.board))}
      {goals && row('Booster pledge', `${PLEDGE_NAMES[goals.pledge.tier]}, weeks 4-23${goals.pledge.halved ? ' (halved)' : ''}`, sign(pledge))}
      {sponsorIds.length > 0 && row('Sponsors', `${sponsorIds.length} sponsor${sponsorIds.length === 1 ? '' : 's'}, ${formatCP(SPONSOR_WEEKLY_PER_SPOT)} each on home games, weeks ${SPONSOR_FIRST_WEEK}-${SPONSOR_LAST_WEEK}`, `${sign(sponsorPay)} a home game`)}
      {row(`Staff${coachingStaff.length ? ` (${coachingStaff.length} coach${coachingStaff.length === 1 ? '' : 'es'})` : ''}`, null, sign(b.staff))}
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', padding: '10px 12px', marginTop: '6px', borderRadius: '10px', background: '#0F172A', color: '#fff', fontSize: '13px' }}>
        <span>Next week, plus {formatCP(10 * (coachTalents.includes('DEEP_POCKETS') ? 2 : 1))} if you win</span>
        <b style={{ color: '#FACC15', fontSize: '16px' }}>{formatCP(b.total + pledge)}</b>
      </div>
      {goals && goals.pledge.tier !== 'stay' && (
        <div style={{ fontSize: '12px', color: '#64748B', marginTop: '8px' }}>
          Goals and booster requests pay at the banquet: up to {formatCP(goals.admin.length * 100 + goals.pledge.wishes.reduce((s, w) => s + w.reward, 0))} this season.
        </div>
      )}
    </Sheet>
  );
};
