import React, { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import type { BoxScore, SeasonEntry } from '../sim/almanac';
import { regionTitle } from '../sim/trophies';
import { BracketTree } from './BracketTree';
import { PlayerHistorySheet, PlayerLink } from './PlayerHistoryCard';
import { awardShort, historyCard, historyMuted, historyRow, historyTitle, lineText } from './historyStyles';
import { HistoryRow } from './HistoryRow';
import { boxSides } from '../sim/boxScoreView';
import { seasonFinish } from '../sim/roundNames';
import { RegionFlag, StatePennant, UsFlag } from './ui/TitleMarks';

const BoxScoreCard: React.FC<{ box: BoxScore; onPlayer: (id: string) => void }> = ({ box, onPlayer }) => (
  <div style={{ background: '#F8FAFC', borderRadius: '8px', padding: '8px', margin: '2px 0 6px' }}>
    <div style={{ ...historyMuted, marginBottom: '4px' }}>{box.sim ? 'Simulated game: the scoring by quarter is an even split of the final.' : 'Scoring by quarter'}</div>
    {([box.away, box.home] as const).map((t, k) => (
      <HistoryRow key={t.id} first={k === 0} left={t.short} right={<>{box.quarters[k === 0 ? 1 : 0].join(' · ')} · <strong>{box.score[k === 0 ? 1 : 0]}</strong></>} />
    ))}
    <div style={{ ...historyMuted, margin: '6px 0 0' }}>Yards: total (pass / rush) · turnovers</div>
    {([0, 1] as const).map((i) => (
      <HistoryRow key={i} first left={(i === 0 ? box.home : box.away).short} right={`${box.totals[i].yds} (${box.totals[i].pass} / ${box.totals[i].rush}) · ${box.totals[i].to} TO`} />
    ))}
    {boxSides(box).map((side) => (
      <div key={side.side}>
        <div style={{ fontSize: '11.5px', fontWeight: 800, letterSpacing: '0.04em', color: '#475569', margin: '10px 0 2px', textTransform: 'uppercase' }}>
          {side.team.name} · {side.score}
        </div>
        {side.lines.map((l, i) => (
          <HistoryRow
            key={l[0]}
            first={i === 0}
            left={
              <>
                <span style={{ display: 'inline-block', maxWidth: '100%' }}>
                  <PlayerLink id={l[0]} name={l[1]} onOpen={onPlayer} />
                </span>{' '}
                <span style={{ ...historyMuted, fontSize: '12px', whiteSpace: 'nowrap' }}>
                  #{l[3]} {l[2]}
                </span>
              </>
            }
            right={<span style={{ ...historyMuted, fontSize: '11.5px' }}>{lineText(l[5])}</span>}
          />
        ))}
      </div>
    ))}
  </div>
);

interface GameRow {
  key: string;
  label: string;
  us: number;
  them: number;
  box?: BoxScore;
  order: number;
}

/** The season's games: the schedule and the playoff games, each opening to its box score when the book has one. */
const GamesList: React.FC<{ season: SeasonEntry; boxes: BoxScore[]; onPlayer: (id: string) => void }> = ({ season, boxes, onPlayer }) => {
  const [open, setOpen] = useState<string | null>(null);
  const rows: GameRow[] = season.results.map((r) => ({
    key: `w${r[0]}`,
    label: `Wk ${r[0]} ${r[3] ? 'vs' : 'at'} ${r[2]}`,
    us: r[4],
    them: r[5],
    box: boxes.find((b) => b.w === r[0] && b.kind !== 'P'),
    order: r[0]
  }));
  boxes
    .filter((b) => b.kind === 'P')
    .forEach((b) => {
      const home = b.home.id === season.schoolId;
      const opp = home ? b.away : b.home;
      rows.push({ key: `p${b.w}`, label: `${b.round ?? 'Playoffs'} vs ${opp.name}`, us: b.score[home ? 0 : 1], them: b.score[home ? 1 : 0], box: b, order: b.w });
    });
  rows.sort((a, b) => a.order - b.order);
  return (
    <div>
      {rows.map((g, i) => (
        <div key={g.key}>
          <button
            type="button"
            disabled={!g.box}
            onClick={() => setOpen(open === g.key ? null : g.key)}
            aria-expanded={open === g.key}
            style={{ all: 'unset', boxSizing: 'border-box', width: '100%', cursor: g.box ? 'pointer' : 'default', display: 'block' }}
          >
            <div style={{ ...historyRow, ...(i === 0 ? { borderTop: 'none' } : {}) }}>
              <span style={{ minWidth: 0 }}>
                {g.label}
                {g.box ? <span style={historyMuted}> ▸ box score</span> : null}
              </span>
              <span style={{ fontWeight: 800, color: g.us > g.them ? '#15803D' : '#B91C1C', whiteSpace: 'nowrap' }}>
                {g.us > g.them ? 'W' : 'L'} {g.us}-{g.them}
              </span>
            </div>
          </button>
          {open === g.key && g.box && <BoxScoreCard box={g.box} onPlayer={onPlayer} />}
        </div>
      ))}
      <div style={{ ...historyMuted, marginTop: '6px' }}>A game without a box score was played before the book started keeping them.</div>
    </div>
  );
};

const AwardsList: React.FC<{ season: SeasonEntry; onPlayer: (id: string) => void }> = ({ season, onPlayer }) => (
  <div>
    {season.awards.length === 0 && <div style={historyMuted}>No awards were recorded this season.</div>}
    {season.awards.map((a, i) => (
      <HistoryRow
        key={`${a.award}-${a.playerId}`}
        first={i === 0}
        fixedLeft
        wrapRight
        left={awardShort(a.award)}
        right={
          <>
            <PlayerLink id={a.playerId} name={a.name} onOpen={onPlayer} />{' '}
            <span style={historyMuted}>
              {a.pos}
              {a.teamId === season.schoolId ? '' : ` · ${a.teamName}`}
            </span>
          </>
        }
      />
    ))}
  </div>
);

type Part = 'GAMES' | 'BRACKET' | 'AWARDS';

/** One season of a school: the record and the title flags, opening to its games and box scores, its playoff bracket and its awards. */
export const SeasonRow: React.FC<{ season: SeasonEntry }> = ({ season }) => {
  const games = useGameStore((s) => s.almanac.games);
  const [open, setOpen] = useState(false);
  const [part, setPart] = useState<Part>('GAMES');
  const [card, setCard] = useState<string | null>(null);
  const boxes = games.filter((g) => g.y === season.y);
  const region = regionTitle(season);
  const wins = season.w + season.po.w;
  const losses = season.l + season.po.l;
  return (
    <div style={{ ...historyCard, borderLeft: '6px solid #1D4ED8' }}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} style={{ all: 'unset', cursor: 'pointer', display: 'block', width: '100%' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ ...historyTitle, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            {season.y} · {wins}-{losses}
            {season.rank.national === 1 && <UsFlag />}
            {season.po.champion && <StatePennant state={season.state} />}
            {!season.po.champion && region && <RegionFlag region={region} />}
          </span>
          <span style={historyMuted}>{open ? '▾' : '▸'}</span>
        </div>
        <div style={historyMuted}>
          {season.rank.national === 1 ? 'National champions' : seasonFinish(season)}
          {season.rank.state ? ` · #${season.rank.state} in the state` : ''}
        </div>
      </button>
      {open && (
        <div style={{ marginTop: '8px' }}>
          <div role="group" aria-label="Season detail" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', marginBottom: '8px' }}>
            {(['GAMES', 'BRACKET', 'AWARDS'] as const).map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={part === p}
                onClick={() => setPart(p)}
                style={{ minHeight: '36px', borderRadius: '8px', fontWeight: 800, fontSize: '12.5px', cursor: 'pointer', border: part === p ? '2px solid #F59E0B' : '1px solid #CBD5E1', background: part === p ? '#FFFBEB' : '#fff' }}
              >
                {p[0] + p.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
          {part === 'GAMES' && <GamesList season={season} boxes={boxes} onPlayer={setCard} />}
          {part === 'BRACKET' &&
            (season.bracket ? (
              <BracketTree bracket={season.bracket} names={season.names ?? {}} schoolId={season.schoolId} state={season.state} />
            ) : (
              <div style={historyMuted}>No bracket was saved for this season.</div>
            ))}
          {part === 'AWARDS' && <AwardsList season={season} onPlayer={setCard} />}
        </div>
      )}
      {card && <PlayerHistorySheet id={card} onClose={() => setCard(null)} />}
    </div>
  );
};
