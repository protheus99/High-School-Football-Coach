import React, { useState } from 'react';
import { preseasonWorld, useGameStore } from '../../store/gameStore';
import { userScheduledGames, opponentOf, userGoalGames } from '../../sim/preseason';
import { EASE_LIMIT, SLOT_WEEKS, candidatesFor, changeableWeeks, scheduleExpectedWins, strengthLabel, withinEaseLimit, type Candidate, type Strength } from '../../sim/scheduleChoice';
import { gameFee } from '../../sim/seasonGoals';
import { teamStarterRating } from '../../sim/macroSim';
import { formatCP } from '../../sim/coachPoints';
import { Sheet } from '../ui/Sheet';
import type { Team } from '../../types/game';
import type { StepProps } from './stepTypes';
import { card, cardTitle, muted } from './stepStyles';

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
              <span>{c.fee > 0 ? `pays you ${formatCP(c.fee)}` : 'no pay'}</span>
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
  const mine = teamStarterRating(user);
  const fees = games.filter((g) => !g.isDistrict && SLOT_WEEKS.includes(g.week)).slice(0, 3).reduce((s, g) => s + gameFee(g.chance), 0);
  const expected = scheduleExpectedWins(world);
  const goalWins = store.seasonGoals?.year === currentYear ? store.seasonGoals.admin.find((g) => g.kind === 'wins')?.target : undefined;
  const oppAvg = scheduled.length ? scheduled.reduce((s, g) => s + teamStarterRating(opponentOf(world, g)!), 0) / scheduled.length : 0;

  return (
    <div>
      <p style={{ ...muted, margin: '0 0 8px' }}>Choose up to 3 games. A stronger school pays you to play, win or lose, but a harder game puts your goals at risk.</p>
      <div style={{ ...card, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', padding: 0, textAlign: 'center' }}>
        {[
          { label: 'Expected wins', value: expected.toFixed(1), sub: `of ${games.length} games` },
          { label: 'Opponents avg', value: oppAvg.toFixed(1), sub: `you ${mine.toFixed(0)}` },
          { label: 'Game pay', value: formatCP(fees), sub: 'paid win or lose' }
        ].map((s, i) => (
          <div key={s.label} style={{ padding: '10px 6px', borderLeft: i ? '1px solid #E2E8F0' : 0 }}>
            <span style={{ ...muted, display: 'block', fontSize: '11px', fontWeight: 800 }}>{s.label}</span>
            <b style={{ fontSize: '21px' }}>{s.value}</b>
            <span style={{ ...muted, display: 'block' }}>{s.sub}</span>
          </div>
        ))}
      </div>
      {goalWins !== undefined && (
        <div style={card}>
          <b>
            Your goal: win at least {goalWins}. You are expected to win {expected.toFixed(1)}.
          </b>
        </div>
      )}
      <h2 style={{ ...cardTitle, fontSize: '16px', margin: '16px 0 6px' }}>Your {games.length} games</h2>
      <div style={{ ...card, padding: 0, overflow: 'hidden' }}>
        {games.map((g, i) => {
          const sg = scheduled.find((x) => x.gameId === g.gameId)!;
          const opp = opponentOf(world, sg)!;
          const rating = teamStarterRating(opp);
          const label = strengthLabel(rating - mine + (g.home ? -1 : 1)); // home field counts
          const slot = !g.isDistrict && SLOT_WEEKS.includes(g.week);
          const fee = slot ? gameFee(g.chance) : 0;
          const swapped = swaps.some((s) => s.week === g.week);
          return (
            <div key={g.gameId} style={{ display: 'grid', gridTemplateColumns: '34px minmax(0,1fr) auto', columnGap: '10px', rowGap: '6px', alignItems: 'center', padding: '12px 14px', borderTop: i ? '1px solid #E2E8F0' : 0 }}>
              <span style={{ ...muted, fontSize: '11px', fontWeight: 800, textAlign: 'center', lineHeight: 1.1 }}>
                Wk<b style={{ display: 'block', fontSize: '20px', color: '#0F172A' }}>{g.week}</b>
              </span>
              <span style={{ minWidth: 0 }}>
                <b style={{ display: 'block', fontSize: '15px', overflowWrap: 'anywhere' }}>
                  {g.home ? 'vs' : 'at'} {opp.name}
                </b>
                <span style={{ ...muted, display: 'block' }}>
                  {g.isDistrict ? 'District' : where(opp)} · rated {rating.toFixed(0)}
                </span>
                <span style={{ ...muted, display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center', marginTop: '2px' }}>
                  <Chip s={label} />
                  {slot ? (swapped ? 'Your pick · changed' : 'Your pick') : 'Set'}
                </span>
              </span>
              <span style={{ textAlign: 'right' }}>
                <b style={{ display: 'block', fontSize: '19px' }}>{pct(g.chance)}</b>
                <span style={{ ...muted, fontSize: '11px' }}>win chance</span>
              </span>
              {slot && (
                <span style={{ gridColumn: '2 / 4', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <b style={{ fontSize: '13px', borderRadius: '8px', padding: '4px 8px', background: fee ? '#DCFCE7' : '#F1F5F9', color: fee ? '#166534' : '#64748B' }}>{fee ? `You get ${formatCP(fee)}` : 'No pay'}</b>
                  {changeable.includes(g.week) && (
                    <button className="ui-btn" style={{ minHeight: '36px', padding: '4px 12px' }} onClick={() => setOpen(g.week)}>
                      Change
                    </button>
                  )}
                </span>
              )}
            </div>
          );
        })}
      </div>
      <details style={card}>
        <summary style={{ cursor: 'pointer', fontWeight: 800 }}>How these numbers work</summary>
        <p style={muted}>Win chance compares the two teams&apos; starter ratings (a home team gets +1). A 5-point gap is about 94% for the better team.</p>
        <p style={muted}>
          A stronger school pays you to play: ₡150 if you are under 35% to win, ₡100 under 50%, ₡50 under 65%, ₡25 under 80%, nothing above. Paid win or lose, up to three games. Your season goals were set from the schedule you were
          dealt: a tougher pick pays you but lowers your expected wins.
        </p>
        <p style={muted}>Ease limit: you can make the schedule at most {EASE_LIMIT} expected wins easier than the one you were dealt. Harder is always allowed.</p>
        <p style={muted}>Ratings update: the depth chart is set in week 7, so win chances can move a little before the first game.</p>
      </details>
      {open !== null && <Picker week={open} onClose={() => setOpen(null)} />}
    </div>
  );
};
