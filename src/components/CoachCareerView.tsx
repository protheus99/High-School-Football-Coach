import React, { useState } from 'react';
import { coachTitle, useGameStore } from '../store/gameStore';
import { Career, careerNationalTitles, careerPoints, careerTitles } from '../sim/careerScore';
import { ordinal } from '../utils/format';
import { useHallOfFame } from '../utils/useHallOfFame';
import { topClassSchool } from '../data/topClasses';
import { TitleCounts } from './HallOfFameBoard';
import type { SeasonEntry } from '../sim/almanac';
import { RegionFlag, StatePennant, UsFlag } from './ui/TitleMarks';
import { trophiesFor } from '../sim/trophies';
import { HallOfFameBoard } from './HallOfFameBoard';
import { SeasonRow } from './SeasonDetail';
import { historyCard, historyMuted, historyRow, historyTitle } from './historyStyles';

const record = (c: Career) => {
  const wins = c.seasons.reduce((n, s) => n + s.wins + s.playoffWins, 0);
  const losses = c.seasons.reduce((n, s) => n + s.losses, 0);
  return { wins, losses };
};

/**
 * Team › Career: the coach's whole career in this save, one card per contract (school, years, record, titles,
 * starting prestige, score and Hall of Fame place), newest first, with lifetime totals on top.
 */
export const CoachCareerView: React.FC = () => {
  const { career, careerHistory, almanac, rivalryLog } = useGameStore();
  const [board, setBoard] = useState(false);
  if (board) {
    return (
      <div>
        <div className="ui-screen" style={{ paddingBottom: 0 }}>
          <button type="button" onClick={() => setBoard(false)} style={{ minHeight: '40px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#fff', fontWeight: 800, padding: '0 14px', cursor: 'pointer' }}>
            ‹ Back to Career
          </button>
        </div>
        <HallOfFameBoard />
      </div>
    );
  }
  const seasons = [...almanac.seasons].sort((a, b) => b.y - a.y);
  const trophies = <TrophyCards />;
  if (!career) {
    return (
      <div className="ui-screen" style={{ maxWidth: '640px' }}>
        {trophies}
        <div style={{ ...historyTitle, fontSize: '18px', margin: '4px 0 8px' }}>Seasons</div>
        {seasons.length === 0 && <div style={historyCard}>Nothing yet: your first season goes into the book at the banquet.</div>}
        {seasons.map((s) => (
          <SeasonRow key={s.y} season={s} />
        ))}
        <div style={historyMuted}>Classic games don&apos;t keep a coaching career. Start a career from New Game to track every school you coach.</div>
      </div>
    );
  }
  void rivalryLog;
  const contracts = [...careerHistory, career];
  const totals = contracts.reduce(
    (t, c) => {
      const r = record(c);
      return {
        wins: t.wins + r.wins,
        losses: t.losses + r.losses,
        titles: t.titles + careerTitles(c),
        national: t.national + careerNationalTitles(c),
        signed: t.signed + c.seasons.reduce((n, s) => n + s.collegeSignees, 0),
        seasons: t.seasons + c.seasons.length
      };
    },
    { wins: 0, losses: 0, titles: 0, national: 0, signed: 0, seasons: 0 }
  );
  const schools = new Set(contracts.map((c) => c.startingSchool)).size;
  const firstYear = contracts[0].startedYear;
  const lastYear = Math.max(career.startedYear, ...contracts.flatMap((c) => c.seasons.map((s) => s.year)));

  return (
    <div className="ui-screen" style={{ maxWidth: '640px' }}>
      <section aria-label="Coach career" style={{ ...card, background: 'linear-gradient(135deg, #1E3A8A, #4C1D95)', color: '#fff', border: 'none' }}>
        <div style={{ fontSize: '11px', fontWeight: 900, letterSpacing: '0.08em', opacity: 0.85 }}>COACH CAREER</div>
        <div style={{ fontSize: '22px', fontWeight: 900 }}>📇 {coachTitle(career.coachName)}</div>
        <div style={{ fontSize: '13px', opacity: 0.9 }}>
          {schools} {schools === 1 ? 'school' : 'schools'} · {totals.seasons} {totals.seasons === 1 ? 'season' : 'seasons'} · {firstYear}
          {lastYear > firstYear ? `–${lastYear}` : ''}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '6px', marginTop: '10px' }}>
          <Tile label="RECORD" value={`${totals.wins}-${totals.losses}`} />
          <Tile
            label="TITLES"
            value={
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                <StatePennant state={career.state} /> {totals.titles}
              </span>
            }
          />
          <Tile
            label="NATIONAL"
            value={
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                <UsFlag width={17} /> {totals.national}
              </span>
            }
          />
          <Tile label="SIGNED" value={String(totals.signed)} />
        </div>
      </section>
      {trophies}
      <div style={{ ...historyTitle, fontSize: '18px', margin: '4px 0 8px' }}>Teams Coached</div>
      {[...contracts].reverse().map((c) => (
        <ContractCard key={c.id} contract={c} current={c.id === career.id} seasons={seasons.filter((s) => (c.id === career.id ? s.y >= c.startedYear : c.seasons.some((cs) => cs.year === s.y)))} />
      ))}
      <button type="button" onClick={() => setBoard(true)} style={{ display: 'block', width: '100%', minHeight: '44px', border: 0, borderRadius: '10px', background: '#0F172A', color: '#fff', fontWeight: 900, fontSize: '14px', cursor: 'pointer', marginTop: '4px' }}>
        🏆 Full Hall of Fame
      </button>
    </div>
  );
};

/** The school's titles, every one counted (a national year is a state year too), then the rivalry wins. National and state always show. */
const TrophyCards: React.FC = () => {
  const almanac = useGameStore((s) => s.almanac);
  const rivalryLog = useGameStore((s) => s.rivalryLog);
  const league = useGameStore((s) => s.league);
  const t = trophiesFor(almanac.seasons, rivalryLog);
  const years = (ys: number[]) => (ys.length ? ys.join(' · ') : 'None yet');
  const Line: React.FC<{ icon: React.ReactNode; label: string; ys: number[] }> = ({ icon, label, ys }) => (
    <div style={{ ...historyCard, opacity: ys.length ? 1 : 0.75 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
        <span style={{ ...historyTitle, display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
          {icon} {label}
        </span>
        <span style={{ background: '#FEF3C7', color: '#92400E', borderRadius: '999px', fontSize: '11px', fontWeight: 800, padding: '2px 8px' }}>{ys.length}x</span>
      </div>
      <div style={historyMuted}>{years(ys)}</div>
    </div>
  );
  const stateLines = t.state.length ? t.state : [{ label: `${league?.state ?? ''} State champion`.trim(), years: [], state: league?.state ?? '' }];
  return (
    <div>
      <div style={{ ...historyTitle, fontSize: '18px', margin: '4px 0 8px' }}>Trophies</div>
      <Line icon={<UsFlag />} label="National champion" ys={t.national} />
      {stateLines.map((l) => (
        <Line key={l.label} icon={<StatePennant state={l.state} />} label={l.label} ys={l.years} />
      ))}
      {t.region.map((l) => (
        <Line key={l.label} icon={<RegionFlag region={l.region ?? ''} />} label={l.label} ys={l.years} />
      ))}
      {t.rivalries.length > 0 && (
        <div style={historyCard}>
          <div style={historyTitle}>Rivalry</div>
          {t.rivalries.map((r, i) => (
            <div key={`${r.name}-${r.opponent}`} style={{ ...historyRow, ...(i === 0 ? { borderTop: 'none' } : {}) }}>
              <span>
                🔔 {r.name} - vs {r.opponent}
              </span>
              <strong>{r.wins}x</strong>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const ContractCard: React.FC<{ contract: Career; current: boolean; seasons: SeasonEntry[] }> = ({ contract: c, current, seasons }) => {
  const [open, setOpen] = useState(current);
  const board = useHallOfFame(c.length || 3, c); // an unlimited career is on no board
  const place = board.findIndex((e) => e.careerId === c.id) + 1;
  const { wins, losses } = record(c);
  const color = topClassSchool(c.state, c.startingSchool)?.primaryColor ?? '#2563EB';
  const last = c.seasons[c.seasons.length - 1]?.year;
  const years = `${c.startedYear}${last && last > c.startedYear ? `–${last}` : ''}`;
  return (
    <>
    <section aria-label={c.startingProgram} style={{ ...card, borderLeft: `6px solid ${color}`, ...(current ? { background: '#F8FAFF' } : {}), marginBottom: open && seasons.length ? '6px' : card.marginBottom }}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} style={{ all: 'unset', cursor: 'pointer', display: 'block', width: '100%' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '6px' }}>
          <div style={{ fontWeight: 900, fontSize: '15px', minWidth: 0 }}>{c.startingProgram}</div>
          <div style={{ fontSize: '11px', fontWeight: 800, color: '#64748B', whiteSpace: 'nowrap' }}>
            Start prestige {c.startingPrestige ?? '—'} {open ? '▾' : '▸'}
          </div>
        </div>
        <div style={{ fontSize: '12.5px', color: '#475569' }}>
          {years} · {c.length ? `${c.length}-year contract` : 'No time limit'}{current ? ' · coaching now' : ''}
        </div>
      </button>
      <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginTop: '8px', flexWrap: 'wrap' }}>
        <span style={{ fontSize: '20px', fontWeight: 900 }}>{c.seasons.length ? `${wins}-${losses}` : 'First season'}</span>
        <TitleCounts state={c.state} titles={careerTitles(c)} nationalTitles={careerNationalTitles(c)} />
        <span style={{ marginLeft: 'auto', background: '#05060F', color: '#FACC15', fontFamily: "ui-monospace, 'Courier New', monospace", fontWeight: 900, borderRadius: '8px', padding: '4px 8px', fontSize: '13px', whiteSpace: 'nowrap' }}>
          {careerPoints(c)}
          {place > 0 && c.seasons.length >= c.length ? (
            <span style={{ color: '#22D3EE' }}>
              {' '}
              · {ordinal(place).toUpperCase()} {c.length}-YEAR
            </span>
          ) : (
            <span style={{ color: '#94A3B8' }}> · {c.length ? `${c.seasons.length} OF ${c.length}` : `${c.seasons.length} ${c.seasons.length === 1 ? 'SEASON' : 'SEASONS'}`}</span>
          )}
        </span>
      </div>
    </section>
    {open && seasons.map((s) => <SeasonRow key={s.y} season={s} />)}
    {open && seasons.length < c.seasons.length && (
      <div style={{ ...historyMuted, margin: '0 2px 10px' }}>
        {c.seasons.length - seasons.length === 1 ? '1 earlier season was' : `${c.seasons.length - seasons.length} earlier seasons were`} played before the history book started, so {c.seasons.length - seasons.length === 1 ? 'it has' : 'they have'} no games or bracket here.
      </div>
    )}
    </>
  );
};

const Tile: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div style={{ background: 'rgba(255,255,255,.14)', borderRadius: '10px', padding: '7px 4px', textAlign: 'center' }}>
    <div style={{ fontSize: '9.5px', fontWeight: 800, opacity: 0.85 }}>{label}</div>
    <div style={{ fontSize: '15px', fontWeight: 900, whiteSpace: 'nowrap' }}>{value}</div>
  </div>
);

const card: React.CSSProperties = {
  background: '#fff',
  border: '1px solid #E2E8F0',
  borderRadius: '12px',
  boxShadow: '0 1px 2px rgba(15,23,42,.08), 0 2px 8px rgba(15,23,42,.06)',
  padding: '12px',
  marginBottom: '10px'
};
