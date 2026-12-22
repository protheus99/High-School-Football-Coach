import React, { useMemo, useState } from 'react';
import { useGameStore } from '../../store/gameStore';
import { CAPTAIN_COUNT, canBeCaptain, isWeakPick, leadershipOf, leadershipWord, perkFor, perkStrings, starterAverage, votedCaptains } from '../../sim/captains';
import { PlayerRow } from '../ui/PlayerRow';
import { playerRowProps } from '../ui/playerRowProps';
import type { StepProps } from './stepTypes';
import { card, cardTitle, muted } from './stepStyles';

/** Step 2: name four juniors or seniors. The team's vote is the safe pick; other players come with a perk and strings. */
export const CaptainsStep: React.FC<StepProps> = ({ continueRef }) => {
  const { leagueTeams, userTeamId, preseason, currentYear, nameCaptains } = useGameStore();
  const team = leagueTeams.find((t) => t.id === userTeamId)!;
  const pre = preseason?.year === currentYear ? preseason : null;
  const locked = !!pre?.captainsLocked;
  const [picked, setPicked] = useState<string[]>(pre?.captains ?? []);
  const [all, setAll] = useState(false);
  const voted = useMemo(() => new Set(votedCaptains(team).map((p) => p.id)), [team]);
  const avg = starterAverage(team);
  const eligible = useMemo(
    () =>
      team.roster
        .filter(canBeCaptain)
        .map((p) => ({ p, perk: perkFor(p, team, voted), weak: isWeakPick(p, team), lead: leadershipOf(p) }))
        .sort((a, b) => Number(voted.has(b.p.id)) - Number(voted.has(a.p.id)) || b.lead + (b.p.depthChartTier === 1 ? 10 : 0) - (a.lead + (a.p.depthChartTier === 1 ? 10 : 0))),
    [team, voted]
  );
  continueRef.current = locked || picked.length === 0 ? null : () => nameCaptains(picked);
  const toggle = (id: string) => {
    if (locked) return;
    setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : picked.length >= CAPTAIN_COUNT ? picked : [...picked, id]);
  };
  const strong = picked.filter((id) => {
    const p = team.roster.find((x) => x.id === id);
    return p && leadershipOf(p) >= 75;
  }).length;
  const weakPicks = picked.filter((id) => eligible.find((e) => e.p.id === id)?.weak).length;
  const shown = all ? eligible : eligible.filter((e, i) => i < 12 || picked.includes(e.p.id));

  return (
    <div>
      <p style={{ ...muted, margin: '0 0 8px' }}>
        Pick {CAPTAIN_COUNT} juniors or seniors. {locked ? 'Your captains are named for the season.' : 'Skip and the team\u2019s vote is named.'}
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${CAPTAIN_COUNT}, minmax(0, 1fr))`, gap: '8px', margin: '0 0 12px' }}>
        {Array.from({ length: CAPTAIN_COUNT }, (_, i) => {
          const p = team.roster.find((x) => x.id === picked[i]);
          return (
            <button
              key={i}
              type="button"
              disabled={!p || locked}
              onClick={() => p && toggle(p.id)}
              aria-label={p ? `Remove captain ${p.firstName} ${p.lastName}` : 'Open captain spot'}
              style={{ font: 'inherit', color: '#0F172A', minWidth: 0, background: '#fff', border: p ? '1px solid #E2E8F0' : '1px dashed #CBD5E1', borderRadius: '12px', padding: '10px 4px', textAlign: 'center' }}
            >
              <span style={{ display: 'flex', width: 34, height: 34, margin: '0 auto 4px', borderRadius: '50%', background: p ? '#FACC15' : '#F1F5F9', fontWeight: 900, alignItems: 'center', justifyContent: 'center' }}>{p ? 'C' : '+'}</span>
              <b style={{ display: 'block', fontSize: '13px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p ? p.lastName : 'Open'}</b>
              <span style={muted}>{p ? `${p.position} · ${p.overallRating}` : 'pick one'}</span>
            </button>
          );
        })}
      </div>
      <div style={{ ...card, borderLeft: '5px solid #2563EB' }}>
        <h3 style={cardTitle}>The team&apos;s vote is the safe pick</h3>
        <div style={muted}>Team vote players have no perk. Some others offer one, with strings attached.</div>
        {picked.length > 0 && <div style={{ ...muted, marginTop: '6px' }}>{strong >= 2 ? `${strong} strong leaders: they steady a shaky locker room.` : 'Fewer than two strong leaders: the locker room gets no steadying.'}</div>}
        {weakPicks > 0 && <div style={{ fontSize: '12.5px', color: '#B45309', marginTop: '6px', fontWeight: 700 }}>A pick well under your starters (average {avg}) brings a decision, answered on the Hub.</div>}
      </div>
      <h2 style={{ ...cardTitle, fontSize: '16px', margin: '16px 0 6px' }}>Juniors and seniors</h2>
      <div className="pl-list">
        {shown.map(({ p, perk, weak, lead }) => (
          <div key={p.id}>
            <PlayerRow
              {...playerRowProps(p, { noString: true, noPotential: true, extra: [p.depthChartTier === 1 ? 'Starter' : 'Backup', `${leadershipWord(lead)} ${lead}`] })}
              tone={picked.includes(p.id) ? 'selected' : undefined}
              onClick={() => toggle(p.id)}
              pressed={picked.includes(p.id)}
              chips={voted.has(p.id) ? <span className="pl-chip" style={{ background: '#DBEAFE', color: '#1D4ED8' }}>Team vote</span> : undefined}
            />
            {perk && (
              <div style={{ fontSize: '12.5px', margin: '-2px 0 8px 14px', padding: '6px 10px', borderLeft: '3px solid #F59E0B', background: '#FFFBEB', borderRadius: '0 8px 8px 0' }}>
                <b>{perk.label}</b>
                <div style={muted}>{perk.why}</div>
                {perkStrings(weak, perk.kind) && <div style={{ ...muted, color: '#92400E' }}>{perkStrings(weak, perk.kind)}</div>}
              </div>
            )}
          </div>
        ))}
      </div>
      {eligible.length > shown.length && (
        <button className="ui-btn" style={{ marginTop: '8px' }} onClick={() => setAll(true)}>
          Show all {eligible.length}
        </button>
      )}
      {!locked && (
        <button type="button" onClick={() => setPicked([...voted])} style={{ display: 'block', width: '100%', minHeight: '44px', border: 0, background: 'none', font: 'inherit', fontWeight: 800, color: '#2563EB', cursor: 'pointer' }}>
          Use the team&apos;s vote
        </button>
      )}
    </div>
  );
};
