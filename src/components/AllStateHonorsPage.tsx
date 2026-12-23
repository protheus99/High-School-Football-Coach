import React, { useState } from 'react';
import { AwardWinner, SeasonAwardsRecord, TopPerformer } from '../sim/awardsEngine';
import { Team } from '../types/game';
import { useGameStore } from '../store/gameStore';
import { recordText } from '../sim/seasonRecord';
import { fullName, starsLabel } from '../utils/playerFormat';
import { PlayerRow, PosChip } from './ui/PlayerRow';
import { playerRowProps } from './ui/playerRowProps';
import { AllStateField } from './AllStateField';
import { sheetFromAwards, sidePicks } from './allStateSides';

const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;

/**
 * The end of the season, step 1 of 2: the state's All-State honors on a page of its own. The coach's team summary,
 * his top performers (with where they ranked at their position), the major awards, Coach of the Year and the
 * full All-State 1st Team. The coach's players are marked by a highlighted row or card, nothing more.
 */
export const AllStateHonorsPage: React.FC<{
  awards: SeasonAwardsRecord;
  userTeam: Team;
  stateName: string; // "Texas 6A"
  performers: TopPerformer[];
  onContinue: () => void;
}> = ({ awards, userTeam, stateName, performers, onContinue }) => {
  const playoffBracket = useGameStore((s) => s.playoffBracket);
  const [side, setSide] = useState<'OFFENSE' | 'DEFENSE'>('OFFENSE');
  const mine = (w: { teamId: string }) => w.teamId === userTeam.id;
  const majors = [awards.mrFootballStateMVP, awards.offensivePlayerOfTheYear, awards.defensivePlayerOfTheYear];
  const allStateCount = new Set(awards.allStateFirstTeam.filter(mine).map((w) => w.player.id)).size;
  const myMajors = majors.filter(mine).map((w) => w.awardTitle);
  const coachIsMine = awards.coachOfTheYear.teamId === userTeam.id;
  const americans = new Set((awards.allAmerican ?? []).filter(mine).map((w) => w.player.id)).size;
  const extras = [...(americans ? [`${americans} All-American${americans === 1 ? '' : 's'}`] : []), ...myMajors.map((t) => `the ${t}`), ...(coachIsMine ? ['Coach of the Year'] : [])];
  const record = recordText(userTeam, playoffBracket);
  const honored = allStateCount > 0 || extras.length > 0;
  const returning = performers.filter((p) => p.player.classYear !== 'Senior').length;

  return (
    <div className="ui-screen" style={{ maxWidth: '800px', paddingBottom: '96px' }}>
      <div style={hero}>
        <div style={{ fontSize: '34px' }} aria-hidden="true">
          🏅
        </div>
        <h1 className="ui-page-title" style={{ color: '#F59E0B' }}>
          {awards.year} All-State Honors
        </h1>
        <div style={{ color: '#94A3B8', fontSize: '13px', marginTop: '2px' }}>{stateName} · the season&apos;s best</div>
        <Steps step={1} />
      </div>

      {/* The coach's team, first */}
      {honored ? (
        <div style={{ ...card, background: '#0F172A', color: '#fff', borderLeft: '5px solid #F59E0B' }}>
          🎉{' '}
          <b>
            {userTeam.name}: {allStateCount} All-State player{allStateCount === 1 ? '' : 's'}
          </b>
          {extras.length > 0 && <div style={{ fontSize: '13px', color: '#CBD5E1', marginTop: '2px' }}>plus {joinList(extras)}</div>}
        </div>
      ) : (
        <div style={{ ...card, borderLeft: '5px solid #94A3B8' }}>
          <b>
            {userTeam.name} ({record}): no All-State selections
          </b>
          <div style={{ fontSize: '13px', color: '#475569', marginTop: '2px' }}>A tough year. Here&apos;s where your best players finished across {stateName}.</div>
        </div>
      )}

      {performers.length > 0 && (
        <>
          <h2 style={section}>Your top performers</h2>
          <div className="pl-list">
            {performers.map((p) => (
              <PlayerRow
                key={p.player.id}
                {...playerRowProps(p.player, {
                  noString: true,
                  noPotential: true,
                  extra: [
                    <>
                      <b style={{ color: '#0F172A' }}>{p.statHeadline}</b>
                      <span style={{ display: 'block', marginTop: '3px' }}>
                        <span style={rankPill}>
                          {ordinal(p.positionRank)} of {p.player.position}s
                        </span>
                      </span>
                    </>
                  ]
                })}
                trouble={null}
              />
            ))}
          </div>
          <div style={{ fontSize: '12px', color: '#64748B', margin: '6px 0 0' }}>
            {returning === 0 ? 'All of them are seniors.' : returning === performers.length ? 'All of them return next season.' : `${returning === 1 ? 'One' : returning === 2 ? 'Two' : returning} of them return${returning === 1 ? 's' : ''} next season.`}
          </div>
        </>
      )}

      <h2 style={section}>Major awards</h2>
      <AwardCard icon="👑" label="MR. FOOTBALL · STATE MVP" w={awards.mrFootballStateMVP} mine={mine(awards.mrFootballStateMVP)} />
      <AwardCard icon="⚡" label="OFFENSIVE PLAYER OF THE YEAR" w={awards.offensivePlayerOfTheYear} mine={mine(awards.offensivePlayerOfTheYear)} />
      <AwardCard icon="🛡️" label="DEFENSIVE PLAYER OF THE YEAR" w={awards.defensivePlayerOfTheYear} mine={mine(awards.defensivePlayerOfTheYear)} />
      <div style={{ ...award, borderLeftColor: '#2563EB', ...(coachIsMine && highlight) }}>
        <span aria-hidden="true" style={{ ...awardIcon, background: '#DBEAFE' }}>
          🏆
        </span>
        <span style={{ minWidth: 0 }}>
          <div style={{ fontSize: '11.5px', color: '#1E40AF', fontWeight: 800 }}>STATE COACH OF THE YEAR</div>
          <div style={{ fontWeight: 800 }}>{awards.coachOfTheYear.coachName}</div>
          <SchoolLine school={awards.coachOfTheYear.teamName} record={awards.coachOfTheYear.record} />
          {awards.coachOfTheYear.note && <div style={statLine}>{awards.coachOfTheYear.note}</div>}
        </span>
      </div>

      <h2 style={section}>All-State 1st Team</h2>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginBottom: '8px' }} role="tablist" aria-label="All-State 1st Team">
        <button role="tab" aria-selected={side === 'OFFENSE'} onClick={() => setSide('OFFENSE')} style={tab(side === 'OFFENSE')}>
          Offense ({sidePicks(sheetFromAwards(awards).picks, 'OFFENSE').length})
        </button>
        <button role="tab" aria-selected={side === 'DEFENSE'} onClick={() => setSide('DEFENSE')} style={tab(side === 'DEFENSE')}>
          Defense &amp; specialists ({sidePicks(sheetFromAwards(awards).picks, 'DEFENSE').length})
        </button>
      </div>
      <AllStateField key={side} sheet={sheetFromAwards(awards)} side={side} userTeamId={userTeam.id} />

      <div style={pinned}>
        <button className="ui-btn ui-btn-block" style={{ background: '#047857', borderColor: '#047857', color: '#fff', minHeight: '50px', fontSize: '16px', maxWidth: '800px', margin: '0 auto', display: 'block' }} onClick={onContinue}>
          🎓 Continue to team banquet
        </button>
      </div>
    </div>
  );
};

const AwardCard: React.FC<{ icon: string; label: string; w: AwardWinner; mine: boolean }> = ({ icon, label, w, mine }) => (
  <div style={{ ...award, ...(mine && highlight) }}>
    <span aria-hidden="true" style={awardIcon}>
      {icon}
    </span>
    <span style={{ minWidth: 0 }}>
      <div style={{ fontSize: '11.5px', color: '#B45309', fontWeight: 800 }}>{label}</div>
      <div className="pl-line1">
        <PosChip pos={w.player.position} />
        <span className="pl-name">{fullName(w.player)}</span>
        {w.player.recruiting.starRating > 0 && <span className="pl-stars">{starsLabel(w.player.recruiting.starRating)}</span>}
      </div>
      <SchoolLine school={w.teamName} record={w.teamRecord} />
      <div style={statLine}>{w.statHeadline}</div>
    </span>
  </div>
);

/** "Poly (Sun Valley) · 10-1" on one line: a very long school name is cut, never the record. */
const SchoolLine: React.FC<{ school: string; record: string }> = ({ school, record }) => (
  <div style={{ display: 'flex', whiteSpace: 'pre', fontSize: '12px', color: '#64748B' }}>
    <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{school}</span>
    <span style={{ flex: 'none' }}> · {record}</span>
  </div>
);

/** The season wrap-up's two steps: the honors, then the banquet. */
export const Steps: React.FC<{ step: 1 | 2 | 3 }> = ({ step }) => (
  <>
    <div style={{ display: 'flex', justifyContent: 'center', gap: '6px', marginTop: '10px' }} aria-hidden="true">
      {[1, 2, 3].map((s) => (
        <span key={s} style={{ width: '26px', height: '4px', borderRadius: '2px', background: s === step ? '#F59E0B' : '#334155' }} />
      ))}
    </div>
    <div style={{ fontSize: '11px', color: '#64748B', marginTop: '4px', letterSpacing: '0.06em' }}>SEASON WRAP-UP · {step} OF 3</div>
  </>
);

const joinList = (items: string[]) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);

const hero: React.CSSProperties = { background: '#0F172A', color: '#fff', padding: '20px 16px', borderRadius: '14px', textAlign: 'center', marginBottom: '12px' };
const card: React.CSSProperties = { background: '#fff', borderRadius: '12px', boxShadow: '0 1px 2px rgba(15,23,42,.08), 0 2px 8px rgba(15,23,42,.06)', padding: '12px', marginBottom: '10px' };
const section: React.CSSProperties = { fontSize: '16px', fontWeight: 900, margin: '16px 2px 8px' };
const statLine: React.CSSProperties = { fontSize: '12px', color: '#2563EB' };
const award: React.CSSProperties = { display: 'flex', gap: '10px', alignItems: 'center', background: '#fff', borderRadius: '12px', padding: '10px 12px', marginBottom: '8px', boxShadow: '0 1px 2px rgba(15,23,42,.08), 0 2px 8px rgba(15,23,42,.06)', borderLeft: '5px solid #F59E0B' };
const awardIcon: React.CSSProperties = { flex: '0 0 40px', height: '40px', borderRadius: '10px', background: '#FEF3C7', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px' };
// The coach's players: a soft blue fill and edge, no label
const highlight: React.CSSProperties = { background: '#EFF6FF', boxShadow: 'inset 0 0 0 2px #93C5FD' };
const rankPill: React.CSSProperties = { fontSize: '11.5px', fontWeight: 800, borderRadius: '999px', padding: '2px 8px', background: '#F1F5F9', color: '#334155', whiteSpace: 'nowrap' };
const tab = (on: boolean): React.CSSProperties => ({
  minHeight: '40px',
  borderRadius: '10px',
  border: on ? '1px solid #0F172A' : '1px solid #CBD5E1',
  background: on ? '#0F172A' : '#fff',
  color: on ? '#fff' : '#0F172A',
  fontWeight: 800,
  fontSize: 'min(13px, 3.3vw)',
  whiteSpace: 'nowrap',
  padding: '0 4px',
  cursor: 'pointer'
});
const pinned: React.CSSProperties = {
  position: 'fixed',
  left: 0,
  right: 0,
  bottom: 0,
  padding: '12px 16px',
  paddingBottom: 'calc(12px + env(safe-area-inset-bottom))',
  background: '#fff',
  borderTop: '1px solid #E2E8F0',
  zIndex: 50
};
