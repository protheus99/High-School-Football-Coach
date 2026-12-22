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
        Pick {CAPTAIN_COUNT} juniors or seniors. Nobody is picked for you: skip this step and the team&apos;s vote is named when the season opens. {locked ? 'Your captains are named for the season.' : 'You can change them until the first game (week 8).'}
      </p>
      <div style={card}>
        <h3 style={cardTitle}>The team&apos;s vote is the safe pick</h3>
        <div style={muted}>
          The four players the team votes for come with no perks. Some other players come with a perk (coach points, board support, free tutoring, a recruiting contact, a program discount, a waived fine), but with strings attached. Is it worth it?
        </div>
      </div>
      <div style={{ ...card, background: '#F8FAFC' }}>
        <h3 style={cardTitle}>
          Your {currentYear} captains ({picked.length} of {CAPTAIN_COUNT})
        </h3>
        {picked.length === 0 ? (
          <div style={muted}>None picked yet.</div>
        ) : (
          picked.map((id) => {
            const p = team.roster.find((x) => x.id === id)!;
            return (
              <div key={id} style={{ fontSize: '14px', padding: '2px 0' }}>
                <b style={{ background: '#FACC15', borderRadius: '4px', padding: '0 5px', marginRight: '6px' }}>C</b>
                {p.position} {p.firstName} {p.lastName} · {p.classYear === 'Senior' ? 'SR' : 'JR'} · {p.overallRating}
              </div>
            );
          })
        )}
        {picked.length > 0 && <div style={{ ...muted, marginTop: '6px' }}>{strong >= 2 ? `${strong} strong leaders: they steady a shaky locker room.` : 'Fewer than two strong leaders: the locker room gets no steadying.'}</div>}
        {weakPicks > 0 && <div style={{ fontSize: '12.5px', color: '#B45309', marginTop: '6px', fontWeight: 700 }}>A pick well under your starters (average {avg}) brings a decision, answered on the Hub.</div>}
      </div>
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
    </div>
  );
};
