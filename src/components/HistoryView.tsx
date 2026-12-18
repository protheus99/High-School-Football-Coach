import React, { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import type { BoxScore, PlayerHistory, SeasonEntry } from '../sim/almanac';
import { careerFromRows } from '../sim/almanacWriter';
import { formatHeight } from '../sim/playerBio';
import { RECORD_STATS, recordOf } from '../sim/recordBook';

const card: React.CSSProperties = { background: '#fff', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '12px', marginBottom: '10px', boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06)' };
const title: React.CSSProperties = { fontSize: '16px', fontWeight: 'bold', color: '#0F172A', marginBottom: '4px' };
const muted: React.CSSProperties = { fontSize: '13px', color: '#64748B' };
const row: React.CSSProperties = { display: 'flex', justifyContent: 'space-between', gap: '8px', fontSize: '14px', padding: '3px 0', borderTop: '1px solid #F1F5F9' };

const KIND_LABEL: Record<BoxScore['kind'], string> = { D: 'District', N: 'Non-district', O: 'Other', P: 'Playoffs' };

const finish = (s: SeasonEntry) => (s.po.champion ? 'State champions' : s.po.roundReached ? `Lost in the ${s.po.roundReached.replace(/_/g, ' ').toLowerCase()}` : 'No playoffs');

const BoxScoreCard: React.FC<{ box: BoxScore }> = ({ box }) => {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ ...card, padding: '8px 12px', marginBottom: '6px' }}>
      <button type="button" onClick={() => setOpen(!open)} style={{ all: 'unset', cursor: 'pointer', display: 'block', width: '100%' }} aria-expanded={open}>
        <div style={{ ...row, borderTop: 'none', fontWeight: 'bold' }}>
          <span>
            {box.away.short} {box.score[1]}, {box.home.short} {box.score[0]}
          </span>
          <span style={muted}>
            Wk {box.w} · {KIND_LABEL[box.kind]}
          </span>
        </div>
      </button>
      {open && (
        <div>
          <div style={muted}>{box.sim ? 'Simulated game: the scoring by quarter is an even split of the final.' : 'Scoring by quarter'}</div>
          <div style={row}>
            <span>{box.away.short}</span>
            <span>{box.quarters[1].join(' · ')}</span>
          </div>
          <div style={row}>
            <span>{box.home.short}</span>
            <span>{box.quarters[0].join(' · ')}</span>
          </div>
          {([0, 1] as const).map((i) => (
            <div key={i} style={row}>
              <span>{(i === 0 ? box.home : box.away).short} yards (pass / rush)</span>
              <span>
                {box.totals[i].yds} ({box.totals[i].pass} / {box.totals[i].rush}) · {box.totals[i].to} TO
              </span>
            </div>
          ))}
          {box.lines.map((l) => (
            <div key={l[0]} style={row}>
              <span>
                #{l[3]} {l[1]} <span style={muted}>{l[2]}</span>
              </span>
              <span style={muted}>{lineText(l[5])}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const lineText = (s: BoxScore['lines'][number][5]) =>
  [
    s.passAttempts ? `${s.passCompletions ?? 0}/${s.passAttempts}, ${s.passYards ?? 0} yds, ${s.passTDs ?? 0} TD` : '',
    s.rushAttempts ? `${s.rushAttempts} car, ${s.rushYards ?? 0} yds` : '',
    s.receptions ? `${s.receptions} rec, ${s.receivingYards ?? 0} yds` : '',
    s.tackles ? `${s.tackles} tkl` : '',
    s.sacks ? `${s.sacks} sack` : ''
  ]
    .filter(Boolean)
    .join(' · ');

const SeasonCard: React.FC<{ season: SeasonEntry; games: BoxScore[] }> = ({ season, games }) => {
  const [open, setOpen] = useState(false);
  return (
    <div style={card}>
      <button type="button" onClick={() => setOpen(!open)} style={{ all: 'unset', cursor: 'pointer', display: 'block', width: '100%' }} aria-expanded={open}>
        <div style={title}>
          {season.y} · {season.w}-{season.l}
        </div>
        <div style={muted}>
          {season.school} · {finish(season)}
          {season.rank.state ? ` · #${season.rank.state} in the state` : ''}
        </div>
      </button>
      {open && (
        <div style={{ marginTop: '8px' }}>
          {season.results.map((r) => (
            <div key={r[0]} style={row}>
              <span>
                Wk {r[0]} {r[3] ? 'vs' : 'at'} {r[2]}
              </span>
              <span style={{ fontWeight: 'bold', color: r[4] > r[5] ? '#15803D' : '#B91C1C' }}>
                {r[4] > r[5] ? 'W' : 'L'} {r[4]}-{r[5]}
              </span>
            </div>
          ))}
          {season.champions.length > 0 && (
            <div style={{ ...muted, marginTop: '6px' }}>
              Champions: {season.champions.slice(0, 6).map((c) => `${c[4]} (${c[0]} ${c[1]})`).join(', ')}
            </div>
          )}
          {games.length > 0 && <div style={{ ...title, marginTop: '10px' }}>Box scores</div>}
          {games.map((g) => (
            <BoxScoreCard key={`${g.w}-${g.home.id}`} box={g} />
          ))}
        </div>
      )}
    </div>
  );
};

const RECORD_ROWS: { label: string; scope: 'school' | 'state' | 'national'; span: 'game' | 'season' | 'career' }[] = [
  { label: 'School, one game', scope: 'school', span: 'game' },
  { label: 'School, one season', scope: 'school', span: 'season' },
  { label: 'School, career', scope: 'school', span: 'career' },
  { label: 'State, one season', scope: 'state', span: 'season' },
  { label: 'National, one season', scope: 'national', span: 'season' }
];

const RecordsTab: React.FC = () => {
  const book = useGameStore((s) => s.almanac.records);
  return (
    <div>
      {RECORD_STATS.map(({ key, label }) => (
        <div key={key} style={card}>
          <div style={title}>{label}</div>
          {RECORD_ROWS.map((rw) => {
            const best = recordOf(book, rw.scope, key, rw.span)[0];
            return (
              <div key={rw.label} style={row}>
                <span>{rw.label}</span>
                <span style={best ? undefined : muted}>{best ? `${best.v.toLocaleString()} · ${best.name}, ${best.team} (${best.y})` : 'none yet'}</span>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
};

const PlayerCard: React.FC<{ id: string; p: PlayerHistory }> = ({ id, p }) => {
  const career = careerFromRows(p.rows);
  const last = p.rows[p.rows.length - 1];
  return (
    <div key={id} style={card}>
      <div style={title}>
        #{p.num} {p.f} {p.l} <span style={muted}>{p.pos}</span>
      </div>
      <div style={muted}>
        {p.rows[0].y}-{last.y} · {last.h ? formatHeight(last.h) : ''} {last.w ? `${last.w} lb` : ''} · rating {p.rows[0].ovr} to {last.ovr}
        {p.grad ? ` · class of ${p.grad}` : ''}
        {p.college ? ` · ${p.college}` : ''}
      </div>
      {p.rows.map((r) => (
        <div key={r.y} style={row}>
          <span>
            {r.y} {r.cls} · {r.ovr0}→{r.ovr}
          </span>
          <span style={muted}>{lineText({ ...r.s })}</span>
        </div>
      ))}
      {p.rows.length > 1 && (
        <div style={{ ...row, fontWeight: 'bold' }}>
          <span>Career</span>
          <span style={muted}>{lineText(career)}</span>
        </div>
      )}
    </div>
  );
};

/** Team › History: the seasons and players the game has kept (Phase 1). Phases 3 and 4 add the finished screens on the same data. */
export const HistoryView: React.FC = () => {
  const almanac = useGameStore((s) => s.almanac);
  const [tab, setTab] = useState<'SEASONS' | 'PLAYERS' | 'RECORDS'>('SEASONS');
  const seasons = [...almanac.seasons].sort((a, b) => b.y - a.y);
  const players = Object.entries(almanac.players).sort((a, b) => (b[1].rows[b[1].rows.length - 1]?.y ?? 0) - (a[1].rows[a[1].rows.length - 1]?.y ?? 0) || b[1].rows[b[1].rows.length - 1].ovr - a[1].rows[a[1].rows.length - 1].ovr);
  return (
    <div className="ui-screen">
      <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
        {(['SEASONS', 'PLAYERS', 'RECORDS'] as const).map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)} aria-pressed={tab === t} style={{ fontWeight: tab === t ? 'bold' : 'normal', borderColor: tab === t ? '#F59E0B' : undefined }}>
            {t === 'SEASONS' ? 'Seasons' : t === 'PLAYERS' ? 'Players' : 'Records'}
          </button>
        ))}
      </div>
      <div style={{ ...muted, marginBottom: '8px' }}>History starts {almanac.since}. Each season is written down at the banquet.</div>
      {tab === 'SEASONS' && seasons.length === 0 && <div style={card}>Nothing yet: your first season goes into the book at the banquet.</div>}
      {tab === 'SEASONS' && seasons.map((s) => <SeasonCard key={s.y} season={s} games={almanac.games.filter((g) => g.y === s.y)} />)}
      {tab === 'RECORDS' && <RecordsTab />}
      {tab === 'PLAYERS' && players.length === 0 && <div style={card}>Players are added at the banquet.</div>}
      {tab === 'PLAYERS' && players.slice(0, 80).map(([id, p]) => <PlayerCard key={id} id={id} p={p} />)}
    </div>
  );
};
