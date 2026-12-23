import React, { useMemo, useState } from 'react';
import { preseasonWorld, lastYearWinsOf, useGameStore } from '../../store/gameStore';
import { buildGoals, userGoalGames, wishCandidates } from '../../sim/preseason';
import {
  ADMIN_CP,
  MAX_INELIGIBLE,
  MAX_SUSPENSIONS,
  STRONG_FINISH_GAMES,
  STRONG_FINISH_WINS,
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
import { card, cardTitle, muted, pay, totalBar } from './stepStyles';

const PROGRAM_TITLES: Record<ProgramGoalKind, string> = { ineligible: 'Keep them in class', gpa: 'Honor roll', clean: 'Clean program', strongFinish: 'Strong finish' };
const TIER_TITLES: Record<PledgeTier, { name: string; blurb: string }> = {
  stay: { name: 'Stay the course', blurb: 'No requests, no risk' },
  solid: { name: 'Solid season', blurb: '2 requests · miss both, lose support' },
  big: { name: 'Big year', blurb: '3 requests · meet at least 2' }
};
/** Each program goal in one short line. */
const programShort = (k: ProgramGoalKind, gpa: number) =>
  ({ ineligible: `At most ${MAX_INELIGIBLE} ineligible player`, gpa: `Team GPA ${gpa.toFixed(2)}+ at year's end`, clean: `Max ${MAX_SUSPENSIONS} suspensions, no warning`, strongFinish: `Win ${STRONG_FINISH_WINS} of your last ${STRONG_FINISH_GAMES} games` })[k];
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
    () => Object.fromEntries(PROGRAM_GOAL_KINDS.map((k) => [k, programShort(k, build('stay', k).admin.find((g) => g.kind === 'program')!.target)])) as Record<ProgramGoalKind, string>,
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
  const tile: React.CSSProperties = { ...card, flex: 1, textAlign: 'center', marginBottom: 0 };
  const heading: React.CSSProperties = { ...cardTitle, fontSize: '16px', margin: '16px 0 6px' };
  const flush: React.CSSProperties = { ...card, padding: 0, overflow: 'hidden' };
  const line: React.CSSProperties = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '10px 14px', borderTop: '1px solid #E2E8F0' };
  const detail: React.CSSProperties = { ...muted, display: 'block' };
  const choice = (on: boolean, disabled = false): React.CSSProperties => ({ display: 'flex', gap: '10px', alignItems: 'flex-start', padding: '10px 14px', borderTop: '1px solid #E2E8F0', background: on ? '#EFF6FF' : '#fff', boxShadow: on ? 'inset 4px 0 0 #2563EB' : undefined, opacity: disabled ? 0.55 : 1, cursor: disabled ? 'not-allowed' : 'pointer' });
  const row = (title: string, sub: string, value: string) => (
    <div style={line}>
      <span>
        <b style={{ display: 'block' }}>{title}</b>
        <span style={detail}>{sub}</span>
      </span>
      <span style={pay}>{value}</span>
    </div>
  );
  return (
    <div>
      <p style={{ ...muted, margin: '0 0 10px' }}>What the school and the boosters expect from the {currentYear} {team.mascot ?? team.name}. Checked at mid-season and reviewed at the banquet.</p>
      <div style={{ display: 'flex', gap: '8px' }}>
        <div style={tile}>
          <span style={detail}>Expected wins</span>
          <b style={{ fontSize: '20px' }}>
            {chosen.expectedWins.toFixed(1)} of {gameCount}
          </b>
        </div>
        {last && (
          <div style={tile}>
            <span style={detail}>Last season</span>
            <b style={{ fontSize: '20px' }}>{last}</b>
          </div>
        )}
      </div>

      <h2 style={heading}>School administration</h2>
      <div style={flush}>
        <div style={{ ...line, borderTop: 0, justifyContent: 'flex-start' }}>
          <span aria-hidden="true" style={{ width: 40, height: 40, borderRadius: '10px', background: '#EEF2FF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px' }}>
            🏫
          </span>
          <span>
            <b style={{ display: 'block' }}>Set by the school</b>
            <span style={detail}>Administration requests</span>
          </span>
        </div>
        {row(wins.label, 'Regular season', `+${formatCP(ADMIN_CP)}`)}
        <div style={{ ...line, ...muted }}>Plus one program goal, your pick (+{formatCP(ADMIN_CP)}):</div>
        <div role="radiogroup" aria-label="Program goal">
          {PROGRAM_GOAL_KINDS.map((k) => (
            <label key={k} style={choice(kind === k)}>
              <input type="radio" name="program-goal" checked={kind === k} onChange={() => setKind(k)} style={{ marginTop: '4px' }} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <b style={{ display: 'block' }}>{PROGRAM_TITLES[k]}</b>
                <span style={detail}>{programLabels[k]}</span>
              </span>
              <span style={pay}>+{formatCP(ADMIN_CP)}</span>
            </label>
          ))}
        </div>
        {improvement && row('Bonus: show improvement', `Win ${improvement.target}+ (2 more than last year)`, `+${formatCP(ADMIN_CP)}`)}
        <div style={{ ...line, ...muted }}>Met goals raise board support. Misses cut it.</div>
      </div>

      <h2 style={heading}>Booster club pledge</h2>
      <p style={{ ...muted, margin: '0 0 8px' }}>
        Pick one. The weekly money is paid from week {PLEDGE_FIRST_WEEK} to week {PLEDGE_LAST_WEEK}.
      </p>
      <div style={flush} role="radiogroup" aria-label="Booster pledge">
        {(['stay', 'solid', 'big'] as PledgeTier[]).map((t) => {
          const disabled = t === 'big' && !bigOpen;
          const g = previews[t];
          return (
            <label key={t} style={choice(tier === t, disabled)}>
              <input type="radio" name="pledge" checked={tier === t} disabled={disabled} onChange={() => setTier(t)} style={{ marginTop: '4px' }} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                  <b>{TIER_TITLES[t].name}</b>
                  <span style={pay}>+{formatCP(PLEDGE_TIERS[t].weekly)} a week</span>
                </span>
                <span style={detail}>{disabled ? 'Not offered this year: last year\u2019s Big year fell short' : TIER_TITLES[t].blurb}</span>
                {g.pledge.wishes.map((w) => (
                  <span key={w.id} style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', marginTop: '6px', paddingTop: '6px', borderTop: '1px dashed #CBD5E1' }}>
                    <span style={{ minWidth: 0 }}>
                      <b style={{ display: 'block', fontSize: '14px' }}>{w.label}</b>
                      <span style={muted}>Request from {requestedBy(w.id, g.pledge.wishes.map((x) => x.id))}</span>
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

      <h2 style={heading}>Extra coach points</h2>
      <div style={flush}>
        {row('Every week', `Weeks ${PLEDGE_FIRST_WEEK} to ${PLEDGE_LAST_WEEK}`, `+${formatCP(PLEDGE_TIERS[tier].weekly)}`)}
        {row('School goals met', `${formatCP(ADMIN_CP)} each · paid at the banquet`, `up to ${formatCP(goalsMax)}`)}
        {tier !== 'stay' && row('Booster requests met', 'Paid at the banquet', `up to ${formatCP(wishesMax)}`)}
      </div>
      <div style={{ ...totalBar, alignItems: 'center' }}>
        <span>
          Season total
          <span style={{ display: 'block', opacity: 0.75 }}>
            {formatCP(PLEDGE_TIERS[tier].weekly)} × {WEEKS} weeks, plus goals
          </span>
        </span>
        <b style={{ color: '#FACC15', fontSize: '16px', whiteSpace: 'nowrap' }}>up to {formatCP(PLEDGE_TIERS[tier].weekly * WEEKS + goalsMax + wishesMax)}</b>
      </div>
    </div>
  );
};
