import React, { useMemo, useState } from 'react';
import { preseasonWorld, lastYearWinsOf, useGameStore } from '../../store/gameStore';
import { buildGoals, userGoalGames, wishCandidates } from '../../sim/preseason';
import {
  ADMIN_CP,
  BIG_YEAR_CHANCE,
  PLEDGE_FIRST_WEEK,
  PLEDGE_LAST_WEEK,
  PLEDGE_TIERS,
  PROGRAM_GOAL_KINDS,
  bigYearAvailable,
  type PledgeTier,
  type ProgramGoalKind
} from '../../sim/seasonGoals';
import { requestedBy } from '../../sim/sponsors';
import { formatCP } from '../../sim/coachPoints';
import type { StepProps } from './stepTypes';
import { card, cardTitle, choiceRow, muted, pay, totalBar } from './stepStyles';

const PROGRAM_TITLES: Record<ProgramGoalKind, string> = { ineligible: 'Keep them in class', gpa: 'Honor roll', clean: 'Clean program', strongFinish: 'Strong finish' };
const TIER_TITLES: Record<PledgeTier, { name: string; blurb: string }> = {
  stay: { name: 'Stay the course', blurb: 'No requests, no risk' },
  solid: { name: 'Solid season', blurb: '2 requests · miss both, lose support' },
  big: { name: 'Big year', blurb: '3 requests · meet at least 2' }
};
const WEEKS = PLEDGE_LAST_WEEK - PLEDGE_FIRST_WEEK + 1;

/** Step: the school's and the boosters' goals for the season, worked out from the schedule as dealt. */
export const GoalsStep: React.FC<StepProps> = ({ continueRef }) => {
  const store = useGameStore();
  const { seasonGoals, currentYear, bigYearLockedSeason, setSeasonGoals, leagueTeams, userTeamId } = store;
  const existing = seasonGoals?.year === currentYear ? seasonGoals : null;
  const team = leagueTeams.find((t) => t.id === userTeamId)!;
  const [tier, setTier] = useState<PledgeTier>(existing?.pledge.tier ?? 'stay');
  const [kind, setKind] = useState<ProgramGoalKind>(existing?.admin.find((g) => g.kind === 'program')?.programKind ?? 'ineligible');
  const world = preseasonWorld(store);
  // The finish estimates are random runs: take them once so the choices don't shift under the coach's thumb
  const candidates = useMemo(() => wishCandidates(world, userGoalGames(world)), []); // eslint-disable-line react-hooks/exhaustive-deps
  const lastYearWins = lastYearWinsOf(store);
  const lastGpa = seasonGoals?.year === currentYear - 1 ? (seasonGoals.endGpa ?? null) : null;
  const build = (t: PledgeTier, k: ProgramGoalKind) => buildGoals(world, currentYear, t, k, { lastYearWins, lastYearGpa: lastGpa, candidates });
  const previews = useMemo(
    () => ({ stay: build('stay', kind), solid: build('solid', kind), big: build('big', kind) }),
    [kind] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const programLabels = useMemo(
    () => Object.fromEntries(PROGRAM_GOAL_KINDS.map((k) => [k, build('stay', k).admin.find((g) => g.kind === 'program')!.label])) as Record<ProgramGoalKind, string>,
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const gameCount = useMemo(() => userGoalGames(world).length, []); // eslint-disable-line react-hooks/exhaustive-deps
  const chosen = previews[tier];
  const bigOpen = bigYearAvailable(currentYear, bigYearLockedSeason);
  const goalsMax = chosen.admin.length * ADMIN_CP;
  const wishesMax = chosen.pledge.wishes.reduce((s, w) => s + w.reward, 0);

  continueRef.current = () => setSeasonGoals(chosen);

  const wins = chosen.admin.find((g) => g.kind === 'wins')!;
  const improvement = chosen.admin.find((g) => g.kind === 'improvement');
  const last = store.seasonRecap?.year === currentYear - 1 ? `${store.seasonRecap.wins}-${store.seasonRecap.losses}` : null;
  return (
    <div>
      <p style={{ ...muted, margin: '0 0 10px' }}>What the school and the boosters expect from the {currentYear} {team.mascot ?? team.name}. Checked at mid-season and reviewed at the banquet.</p>
      <div style={{ ...card, display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
        <span>
          <b style={{ fontSize: '12px', color: '#64748B', display: 'block' }}>Expected wins</b>
          <b style={{ fontSize: '20px' }}>{chosen.expectedWins.toFixed(1)}</b> <span style={muted}>of {gameCount}</span>
        </span>
        {last && (
          <span style={{ textAlign: 'right' }}>
            <b style={{ fontSize: '12px', color: '#64748B', display: 'block' }}>Last season</b>
            <b style={{ fontSize: '20px' }}>{last}</b>
          </span>
        )}
      </div>

      <div style={card}>
        <h3 style={cardTitle}>🏫 Administration requests</h3>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
          <span>
            <b>{wins.label}</b>
            <span style={{ ...muted, display: 'block' }}>Regular season</span>
          </span>
          <span style={pay}>+{formatCP(ADMIN_CP)}</span>
        </div>
        <div style={{ ...muted, margin: '10px 0 0', fontWeight: 700 }}>Plus one program goal, your pick (+{formatCP(ADMIN_CP)}):</div>
        <div role="radiogroup" aria-label="Program goal">
          {PROGRAM_GOAL_KINDS.map((k) => {
            return (
              <label key={k} style={choiceRow(kind === k)}>
                <input type="radio" name="program-goal" checked={kind === k} onChange={() => setKind(k)} style={{ marginTop: '4px' }} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <b style={{ display: 'block' }}>{PROGRAM_TITLES[k]}</b>
                  <span style={muted}>{programLabels[k]}</span>
                </span>
                <span style={pay}>+{formatCP(ADMIN_CP)}</span>
              </label>
            );
          })}
        </div>
        {improvement && (
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', marginTop: '10px', paddingTop: '10px', borderTop: '1px dashed #CBD5E1' }}>
            <span>
              <b>Bonus: show improvement</b>
              <span style={{ ...muted, display: 'block' }}>Win {improvement.target}+ (2 more than last year)</span>
            </span>
            <span style={pay}>+{formatCP(ADMIN_CP)}</span>
          </div>
        )}
        <div style={{ ...muted, marginTop: '8px' }}>Met goals raise board support. Misses cut it. The improvement bonus never costs anything.</div>
      </div>

      <div style={card}>
        <h3 style={cardTitle}>🤝 Booster club pledge</h3>
        <div style={muted}>Pick one. The weekly money is paid from week {PLEDGE_FIRST_WEEK} to week {PLEDGE_LAST_WEEK}.</div>
        <div role="radiogroup" aria-label="Booster pledge">
          {(['stay', 'solid', 'big'] as PledgeTier[]).map((t) => {
            const disabled = t === 'big' && !bigOpen;
            const g = previews[t];
            return (
              <label key={t} style={choiceRow(tier === t, disabled)}>
                <input type="radio" name="pledge" checked={tier === t} disabled={disabled} onChange={() => setTier(t)} style={{ marginTop: '4px' }} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                    <b>{TIER_TITLES[t].name}</b>
                    <span style={pay}>+{formatCP(PLEDGE_TIERS[t].weekly)} a week</span>
                  </span>
                  <span style={{ ...muted, display: 'block' }}>{disabled ? 'Not offered this year: last year\u2019s Big year fell short' : TIER_TITLES[t].blurb}</span>
                  {g.pledge.wishes.map((w) => (
                    <span key={w.id} style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', fontSize: '13px', marginTop: '6px', paddingTop: '6px', borderTop: '1px dashed #E2E8F0' }}>
                      <span style={{ minWidth: 0 }}>
                        <b style={{ display: 'block', fontSize: '14px' }}>{w.label}</b>
                        <span style={muted}>Request from {requestedBy(w.id)}</span>
                      </span>
                      <span style={pay}>+{formatCP(w.reward)}</span>
                    </span>
                  ))}
                  {t === 'big' && g.pledge.wishes.length === 0 && <span style={muted}>No requests fit your team this year.</span>}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      <div style={card}>
        <h3 style={cardTitle}>Extra coach points</h3>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
          <span>Every week <span style={muted}>Weeks {PLEDGE_FIRST_WEEK} to {PLEDGE_LAST_WEEK}</span></span>
          <b style={pay}>+{formatCP(PLEDGE_TIERS[tier].weekly)}</b>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', marginTop: '6px' }}>
          <span>School goals met <span style={muted}>paid at the banquet</span></span>
          <b style={pay}>up to {formatCP(goalsMax)}</b>
        </div>
        {tier !== 'stay' && (
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', marginTop: '6px' }}>
            <span>Booster requests met <span style={muted}>paid at the banquet</span></span>
            <b style={pay}>up to {formatCP(wishesMax)}</b>
          </div>
        )}
        <div style={totalBar}>
          <span>Season total <span style={{ opacity: 0.75 }}>({formatCP(PLEDGE_TIERS[tier].weekly)} × {WEEKS} weeks, plus goals)</span></span>
          <b style={{ color: '#FACC15', fontSize: '16px' }}>up to {formatCP(PLEDGE_TIERS[tier].weekly * WEEKS + goalsMax + wishesMax)}</b>
        </div>
      </div>
      <p style={{ ...muted, margin: '0 2px 8px' }}>
        Every school is offered the same money. Only the requests change: each is set from your own expected wins, so a small school&apos;s Big year (a {Math.round(BIG_YEAR_CHANCE * 100)}% shot) is as hard as a
        powerhouse&apos;s. Skip this step and you get Stay the course. Goals are set from the schedule you were dealt.
      </p>
    </div>
  );
};
