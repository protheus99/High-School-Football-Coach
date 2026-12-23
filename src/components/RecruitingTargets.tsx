import React from 'react';
import { FeederProspect } from '../types/game';
import { BATTLE_STATUS_LABELS, BATTLE_STATUS_TONE, TopTarget, originLabel, statusLine, wordAroundTown } from '../sim/recruitingBattle';
import { PosChip, PotentialGrade } from './ui/PlayerRow';
import { CLASS_SHORT } from '../utils/playerFormat';
import { isEvaluated } from '../sim/feederEngine';

const TONE: Record<'good' | 'fair' | 'poor', { color: string; background: string }> = {
  good: { color: '#166534', background: '#DCFCE7' },
  fair: { color: '#1E40AF', background: '#DBEAFE' },
  poor: { color: '#92400E', background: '#FEF3C7' }
};

const potentialOf = (p: FeederProspect) => (isEvaluated(p) ? p.truePotential : null);

/** The one row used on the Hub card and the Top targets list: position and potential left, cropped name and line, status right. */
export const TopTargetRow: React.FC<{ target: TopTarget; week: number; onOpen: () => void }> = ({ target, week, onOpen }) => {
  const { prospect: p, status } = target;
  const tone = TONE[BATTLE_STATUS_TONE[status]];
  const pot = potentialOf(p);
  return (
    <button
      onClick={onOpen}
      style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '100%', background: '#fff', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '6px 8px', font: 'inherit', textAlign: 'left', cursor: 'pointer', minHeight: '48px' }}
    >
      <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px', flex: '0 0 auto', width: '34px' }}>
        <PosChip pos={p.projectedPosition} />
        {pot && <PotentialGrade grade={pot} />}
      </span>
      <span style={{ flex: '1 1 auto', minWidth: 0 }}>
        <span style={{ display: 'block', fontWeight: 800, fontSize: '13.5px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</span>
        <span style={{ display: 'block', fontSize: '12px', color: '#475569', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{statusLine(p, status, week)}</span>
      </span>
      <span style={{ flex: '0 0 auto', fontSize: '11.5px', fontWeight: 800, borderRadius: '999px', padding: '2px 9px', whiteSpace: 'nowrap', ...tone }}>{BATTLE_STATUS_LABELS[status]}</span>
    </button>
  );
};

/** The Top targets list: the best prospects you are chasing, one row each. */
export const TopTargetsList: React.FC<{ targets: TopTarget[]; week: number; closesIn: number; onOpen: (p: FeederProspect) => void }> = ({ targets, week, closesIn, onOpen }) => (
  <div style={{ display: 'grid', gap: '6px' }}>
    <p className="ui-muted" style={{ margin: 0, fontSize: '13px' }}>
      The best prospects you are chasing. {closesIn === 0 ? 'Signing day is this week.' : `Signing day in ${closesIn} ${closesIn === 1 ? 'week' : 'weeks'}.`}
    </p>
    {targets.map((t) => (
      <TopTargetRow key={t.prospect.id} target={t} week={week} onOpen={() => onOpen(t.prospect)} />
    ))}
    {targets.length === 0 && <p className="ui-muted" style={{ fontSize: '13px' }}>No top targets yet. Contact a prospect or add one to your list and he shows up here.</p>}
  </div>
);

const Fold: React.FC<{ title: string; hint: string; children: React.ReactNode }> = ({ title, hint, children }) => (
  <details style={{ background: '#fff', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '8px 10px', fontSize: '13px' }}>
    <summary style={{ cursor: 'pointer', fontWeight: 800, display: 'flex', justifyContent: 'space-between', minHeight: '32px', alignItems: 'center' }}>
      {title}
      <span style={{ fontWeight: 600, color: '#64748B', fontSize: '12px' }}>{hint}</span>
    </summary>
    <div style={{ marginTop: '6px', display: 'grid', gap: '4px' }}>{children}</div>
  </details>
);

const ACTION_LABELS: Record<string, string> = { TEXT: 'Text', EMAIL: 'Email', CALL: 'Call', VISIT: 'Visit', INVITE: 'Invite', WINE_AND_DINE: 'Family dinner' };

/** A target's own page: who he is, how it is going, one action, and three folded sections. */
export const TargetPage: React.FC<{ target: TopTarget; closesIn: number; onBack: () => void; contact: React.ReactNode; backLabel?: string }> = ({ target, closesIn, onBack, contact, backLabel = 'Top targets' }) => {
  const { prospect: p, status } = target;
  const tone = TONE[BATTLE_STATUS_TONE[status]];
  const pot = potentialOf(p);
  const around = wordAroundTown(p);
  const mine = (p.battle?.log ?? []).filter((e) => e.k === 'YOU').reverse();
  const explain: Record<string, string> = {
    COMMITTED: 'He has told you he is coming. Keep in touch until signing day.',
    AT_RISK: 'He has told you he is coming, but another school is close. Do not go quiet.',
    LOST: 'He has committed to another school. Public verbal commitments name the school.',
    SLIPPING: 'Another school is ahead right now. A visit or a call could turn it around.',
    GOING_WELL: 'He likes what he sees. Keep showing up.',
    STILL_OPEN: 'It could go either way. Every contact counts.'
  };
  return (
    <div style={{ display: 'grid', gap: '10px' }}>
      <button className="ui-btn" style={{ justifySelf: 'start' }} onClick={onBack}>
        ‹ {backLabel}
      </button>
      <div style={{ background: '#fff', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '12px', display: 'grid', gap: '4px' }}>
        <div style={{ fontWeight: 900, fontSize: '18px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</div>
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center', fontSize: '12.5px', color: '#475569' }}>
          <PosChip pos={p.projectedPosition} />
          {pot && <PotentialGrade grade={pot} />}
          <span>
            {p.incomingClass !== 'Freshman' && `${CLASS_SHORT[p.incomingClass]} transfer · `}
            {originLabel(p)}
          </span>
        </div>
      </div>
      <div style={{ borderRadius: '12px', padding: '10px 12px', ...tone }}>
        <div style={{ fontWeight: 900 }}>
          {BATTLE_STATUS_LABELS[status]} <span style={{ fontWeight: 600, fontSize: '12.5px' }}>· Decides on signing day, {closesIn === 0 ? 'this week' : `in ${closesIn} ${closesIn === 1 ? 'week' : 'weeks'}`}</span>
        </div>
        <div style={{ fontSize: '13px', marginTop: '2px' }}>{explain[status]}</div>
      </div>
      <details open style={{ background: '#fff', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '8px 10px' }}>
        <summary style={{ cursor: 'pointer', fontWeight: 800, minHeight: '32px', display: 'flex', alignItems: 'center' }}>Contact him</summary>
        <div style={{ marginTop: '6px' }}>{contact}</div>
      </details>
      <Fold title="Word around town" hint={`${around.length} heard`}>
        {around.length === 0 && <span className="ui-muted">Nothing heard lately.</span>}
        {around.map((a, i) => (
          <div key={i}>
            {a.text} <span className="ui-muted">Week {a.week}</span>
          </div>
        ))}
        <span className="ui-muted" style={{ fontSize: '12px' }}>You hear where a school is from, not which one or what was said.</span>
      </Fold>
      <Fold title="Your history with him" hint={`${mine.length} contacts`}>
        {mine.length === 0 && <span className="ui-muted">No contact yet.</span>}
        {mine.map((e, i) => (
          <div key={i}>
            {ACTION_LABELS[e.a ?? ''] ?? e.a} <span className="ui-muted">Week {e.w}</span>
          </div>
        ))}
      </Fold>
    </div>
  );
};
