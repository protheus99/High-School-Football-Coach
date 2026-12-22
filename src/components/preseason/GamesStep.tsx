import React, { useState } from 'react';
import { preseasonWorld, useGameStore } from '../../store/gameStore';
import { userScheduledGames, opponentOf, userGoalGames } from '../../sim/preseason';
import { EASE_LIMIT, SLOT_WEEKS, candidatesFor, changeableWeeks, easeSoFar, scheduleExpectedWins, strengthLabel, withinEaseLimit, type Candidate, type Strength } from '../../sim/scheduleChoice';
import { gameFee } from '../../sim/seasonGoals';
import { teamStarterRating } from '../../sim/macroSim';
import { formatCP } from '../../sim/coachPoints';
import { Sheet } from '../ui/Sheet';
import type { Team } from '../../types/game';
import type { StepProps } from './stepTypes';
import { card, cardTitle, muted, pay } from './stepStyles';

const STRENGTH_COLORS: Record<Strength, [string, string]> = {
  'Much stronger': ['#991B1B', '#FEE2E2'],
  Stronger: ['#9A3412', '#FFEDD5'],
  Even: ['#1E40AF', '#DBEAFE'],
  Weaker: ['#166534', '#DCFCE7'],
  'Much weaker': ['#475569', '#E2E8F0']
};
const Chip: React.FC<{ s: Strength }> = ({ s }) => (
  <span style={{ fontSize: '11px', fontWeight: 800, borderRadius: '999px', padding: '2px 8px', color: STRENGTH_COLORS[s][0], background: STRENGTH_COLORS[s][1], whiteSpace: 'nowrap' }}>{s}</span>
);
const where = (t: Team) => `${t.state ?? ''} ${t.className ?? t.classification ?? ''}`.trim();
const pct = (c: number) => `${Math.round(c * 100)}%`;
const signed = (n: number) => (n > 0 ? `+${n.toFixed(1)}` : n < 0 ? `−${(-n).toFixed(1)}` : '0.0');

type Filter = 'All' | 'Tougher' | 'Even' | 'Easier';

const Picker: React.FC<{ week: number; onClose: () => void }> = ({ week, onClose }) => {
  const store = useGameStore();
  const { bookGame, resetGame, preseason, currentYear } = store;
  const world = preseasonWorld(store);
  const swaps = preseason?.year === currentYear ? (preseason.swaps ?? []) : [];
  const existing = swaps.find((s) => s.week === week);
  const current = userScheduledGames(world).find((g) => g.week === week);
  const home = current?.homeTeamId === store.userTeamId;
  const [filter, setFilter] = useState<Filter>('All');
  const [chosen, setChosen] = useState<string | null>(null);
  // With a pick already booked this week, judge the list as if it were taken back: show the original again
  const base = scheduleExpectedWins(world);
  // A booked week is taken back first, then picked again from the schedule as dealt
  const { will, wont } = existing ? { will: [], wont: [] } : candidatesFor(world, week);
  const dealtChance = existing?.dealtChance ?? userGoalGames(world).find((g) => g.week === week)?.chance ?? 0.5;
  const others = swaps.filter((s) => s.week !== week);
  const shown = will.filter((c) => (filter === 'All' ? true : filter === 'Tougher' ? c.chance < 0.45 : filter === 'Even' ? c.chance >= 0.45 && c.chance <= 0.65 : c.chance > 0.65));
  const pick = will.find((c) => c.team.id === chosen);
  const okEase = (c: Candidate) => withinEaseLimit(world, others, dealtChance, c);
  return (
    <Sheet
      title={`Week ${week}${week === 8 ? ' · opener' : ''}`}
      subtitle={`${home ? 'Home' : 'Away'} · ${week === 8 ? 'Out of state · any school in the country' : 'Your class · any school in your league'}`}
      onClose={onClose}
      footer={
        <div style={{ display: 'flex', gap: '8px', width: '100%' }}>
          <button className="ui-btn" onClick={onClose}>
            Cancel
          </button>
          <button
            className="ui-btn ui-btn-primary"
            style={{ flex: 1 }}
            disabled={!pick || !okEase(pick)}
            onClick={() => {
              bookGame(week, pick!.team.id);
              onClose();
            }}
          >
            Book this game
          </button>
        </div>
      }
    >
      <div style={{ display: 'flex', gap: '6px', marginBottom: '8px', flexWrap: 'wrap' }}>
        {!existing && (['All', 'Tougher', 'Even', 'Easier'] as Filter[]).map((f) => (
          <button key={f} className="ui-btn" style={{ minHeight: '34px', padding: '2px 12px', ...(filter === f && { background: '#2563EB', color: '#fff' }) }} onClick={() => setFilter(f)}>
            {f}
          </button>
        ))}
      </div>
      {existing && (
        <div style={card}>
          <div style={{ marginBottom: '8px' }}>This week is booked. Take it back to see the schedule you were dealt and pick again.</div>
          <button className="ui-btn" onClick={() => (resetGame(week), onClose())}>
            Take this booking back
          </button>
        </div>
      )}
      {!existing && <div style={{ ...muted, fontWeight: 800 }}>Will play you · {shown.length}</div>}
      {!existing && shown.length === 0 && <div style={muted}>No school fits this filter.</div>}
      {shown.map((c) => {
        const on = chosen === c.team.id;
        const tooEasy = !okEase(c);
        return (
          <button
            key={c.team.id}
            onClick={() => setChosen(c.team.id)}
            aria-pressed={on}
            disabled={tooEasy}
            style={{ display: 'block', width: '100%', textAlign: 'left', padding: '9px 10px', marginTop: '6px', borderRadius: '10px', border: on ? '2px solid #2563EB' : '1px solid #CBD5E1', background: on ? '#EFF6FF' : '#fff', opacity: tooEasy ? 0.5 : 1, cursor: tooEasy ? 'not-allowed' : 'pointer' }}
          >
            <span style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
              <b style={{ minWidth: 0 }}>{c.team.name}</b>
              <b>{pct(c.chance)}</b>
            </span>
            <span style={{ ...muted, display: 'flex', justifyContent: 'space-between' }}>
              <span>
                {where(c.team)} · rating {c.rating.toFixed(1)}
              </span>
              <span>{c.fee > 0 ? `game fee ${formatCP(c.fee)}` : 'no fee'}</span>
            </span>
            {tooEasy && <span style={{ ...muted, color: '#B45309' }}>Too easy: your picks may add at most {EASE_LIMIT} expected wins.</span>}
          </button>
        );
      })}
      {pick && (
        <div style={{ ...card, marginTop: '10px', background: '#F8FAFC' }}>
          <div>
            Expected wins <b>{scheduleExpectedWins(world).toFixed(1)}</b> → <b>{(base - dealtChance + pick.chance).toFixed(1)}</b>
          </div>
          <div style={muted}>
            {pick.displaced.opponent.name} now plays {pick.displaced.partner.name}.
          </div>
        </div>
      )}
      {wont.length > 0 && (
        <details style={{ marginTop: '12px' }}>
          <summary style={{ cursor: 'pointer', fontWeight: 800, fontSize: '13px' }}>Won&apos;t play you · {wont.length}</summary>
          <div style={{ ...muted, margin: '6px 0' }}>A school says no when the game would be lopsided for either side, when it is a rival game booked that week, or when its date is not open. There is nothing to retry: the list is the same every time you open it.</div>
          {wont.slice(0, 40).map((d) => (
            <div key={d.team.id} style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', fontSize: '13px', padding: '4px 0', borderTop: '1px solid #E2E8F0' }}>
              <span>{d.team.name}</span>
              <span style={muted}>{d.reason}</span>
            </div>
          ))}
        </details>
      )}
    </Sheet>
  );
};

/** Step 4: the coach's ten games with win chances, and Change on weeks 8 to 10. */
export const GamesStep: React.FC<StepProps> = () => {
  const store = useGameStore();
  const { preseason, currentYear, leagueTeams, userTeamId } = store;
  const [open, setOpen] = useState<number | null>(null);
  const world = preseasonWorld(store);
  const user = leagueTeams.find((t) => t.id === userTeamId)!;
  const games = userGoalGames(world);
  const scheduled = userScheduledGames(world);
  const swaps = preseason?.year === currentYear ? (preseason.swaps ?? []) : [];
  const changeable = changeableWeeks(world);
  const ease = easeSoFar(world, swaps);
  const mine = teamStarterRating(user);
  const fees = games.filter((g) => !g.isDistrict && SLOT_WEEKS.includes(g.week)).slice(0, 3).reduce((s, g) => s + gameFee(g.chance), 0);
  const expected = scheduleExpectedWins(world);
  const oppAvg = scheduled.length ? scheduled.reduce((s, g) => s + teamStarterRating(opponentOf(world, g)!), 0) / scheduled.length : 0;

  return (
    <div>
      <p style={{ ...muted, margin: '0 0 8px' }}>Choose up to 3 games. A stronger school pays a game fee, win or lose, but a harder game puts your goals at risk.</p>
      <div style={{ ...card, display: 'flex', gap: '8px', justifyContent: 'space-between' }}>
        <span>
          <b style={{ ...muted, display: 'block', fontSize: '11px' }}>Expected wins</b>
          <b style={{ fontSize: '19px' }}>{expected.toFixed(1)}</b> <span style={muted}>of {games.length}</span>
        </span>
        <span>
          <b style={{ ...muted, display: 'block', fontSize: '11px' }}>Opponents avg</b>
          <b style={{ fontSize: '19px' }}>{oppAvg.toFixed(0)}</b> <span style={muted}>you {mine.toFixed(0)}</span>
        </span>
        <span style={{ textAlign: 'right' }}>
          <b style={{ ...muted, display: 'block', fontSize: '11px' }}>Game fees</b>
          <b style={{ fontSize: '19px', color: '#15803D' }}>{formatCP(fees)}</b> <span style={muted}>win or lose</span>
        </span>
      </div>
      <div style={{ ...card, padding: '8px 12px' }}>
        <div style={{ ...muted, display: 'flex', justifyContent: 'space-between' }}>
          <span>Easier than dealt: {Math.max(0, ease).toFixed(1)} of {EASE_LIMIT} expected wins allowed</span>
        </div>
        <div style={{ height: '6px', background: '#E2E8F0', borderRadius: '3px', marginTop: '4px' }}>
          <div style={{ height: '6px', borderRadius: '3px', background: ease >= EASE_LIMIT ? '#F59E0B' : '#2563EB', width: `${Math.max(0, Math.min(1, ease / EASE_LIMIT)) * 100}%` }} />
        </div>
      </div>
      <div style={card}>
        <h3 style={cardTitle}>Your {games.length} games</h3>
        {games.map((g) => {
          const sg = scheduled.find((x) => x.gameId === g.gameId)!;
          const opp = opponentOf(world, sg)!;
          const label = strengthLabel(teamStarterRating(opp) - mine + (g.home ? -1 : 1)); // home field counts
          const fee = !g.isDistrict && SLOT_WEEKS.includes(g.week) ? gameFee(g.chance) : 0;
          const swapped = swaps.some((s) => s.week === g.week);
          return (
            <div key={g.gameId} style={{ display: 'flex', gap: '8px', alignItems: 'center', padding: '9px 0', borderTop: '1px solid #E2E8F0' }}>
              <span style={{ width: '34px', fontWeight: 900, color: '#64748B', fontSize: '13px' }}>W{g.week}</span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <b style={{ display: 'block', fontSize: '14px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {g.home ? 'vs' : 'at'} {opp.name}
                  {swapped && <span style={{ color: '#2563EB' }}> · booked</span>}
                </b>
                <span style={muted}>
                  {g.isDistrict ? 'District' : where(opp)} · gap {signed(teamStarterRating(opp) - mine)}
                  {fee > 0 && <b style={{ ...pay, marginLeft: '6px' }}>fee {formatCP(fee)}</b>}
                </span>
              </span>
              <span style={{ textAlign: 'right' }}>
                <b style={{ display: 'block' }}>{pct(g.chance)}</b>
                <Chip s={label} />
              </span>
              {changeable.includes(g.week) && (
                <button className="ui-btn" style={{ minHeight: '34px', padding: '2px 10px' }} onClick={() => setOpen(g.week)}>
                  Change
                </button>
              )}
            </div>
          );
        })}
      </div>
      <details style={card}>
        <summary style={{ cursor: 'pointer', fontWeight: 800 }}>How these numbers work</summary>
        <p style={muted}>Win chance compares the two teams&apos; starter ratings (a home team gets +1). A 5-point gap is about 94% for the better team.</p>
        <p style={muted}>
          Game fees are paid by the stronger school: ₡150 if you are under 35% to win, ₡100 under 50%, ₡50 under 65%, ₡25 under 80%, nothing above. Paid win or lose, up to three games. Your season goals were set from the schedule you were
          dealt: a tougher pick pays a fee but lowers your expected wins.
        </p>
        <p style={muted}>Ratings update: the depth chart is set in week 7, so win chances can move a little before the first game.</p>
      </details>
      {open !== null && <Picker week={open} onClose={() => setOpen(null)} />}
    </div>
  );
};
