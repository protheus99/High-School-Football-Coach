import React, { useMemo, useState } from 'react';
import { useGameStore } from '../../store/gameStore';
import { buildPreview, type PreviewPlayer, type PriorPlayer, type Units } from '../../sim/seasonPreview';
import { PlayerRow } from '../ui/PlayerRow';
import { playerRowProps } from '../ui/playerRowProps';
import { CLASS_SHORT } from '../../utils/playerFormat';
import type { PlayerClass } from '../../types/game';
import type { StepProps } from './stepTypes';
import { card, cardTitle, muted } from './stepStyles';

const arrow = (n: number | undefined) => (n === undefined || n === 0 ? null : n > 0 ? `▲ ${n}` : `▼ ${-n}`);
const change = (n: number | undefined) => {
  const a = arrow(n);
  return a ? <span style={{ color: (n ?? 0) > 0 ? '#15803D' : '#B91C1C', fontSize: '12px', fontWeight: 800 }}>{a}</span> : <span style={muted}>even</span>;
};
const ordinal = (n: number) => `${n.toLocaleString('en-US')}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
const SHORT: Record<PlayerClass, string> = CLASS_SHORT;

const Tile: React.FC<{ label: string; value: React.ReactNode; delta?: React.ReactNode }> = ({ label, value, delta }) => (
  <div style={{ flex: '1 1 30%', background: '#F8FAFC', borderRadius: '10px', padding: '8px', textAlign: 'center' }}>
    <div style={{ fontSize: '11px', fontWeight: 800, color: '#64748B' }}>{label}</div>
    <div style={{ fontSize: '18px', fontWeight: 900 }}>{value}</div>
    {delta}
  </div>
);

const UnitLine: React.FC<{ label: string; value: number; delta?: number | null }> = ({ label, value, delta }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderTop: '1px solid #E2E8F0' }}>
    <span>{label}</span>
    <span>
      <b>{value}</b> {delta !== null && delta !== undefined && change(delta)}
    </span>
  </div>
);

/** A list that shows its first few rows and a "Show all" button. */
function More<T>({ items, shown = 4, render, id }: { items: T[]; shown?: number; render: (item: T, i: number) => React.ReactNode; id: string }) {
  const [all, setAll] = useState(false);
  return (
    <div id={id}>
      <div className="pl-list">{(all ? items : items.slice(0, shown)).map(render)}</div>
      {items.length > shown && (
        <button className="ui-btn" style={{ marginTop: '8px' }} onClick={() => setAll(!all)}>
          {all ? 'Show fewer' : `Show all ${items.length}`}
        </button>
      )}
    </div>
  );
}

const leaverRow = (p: PriorPlayer, extra: string) => (
  <PlayerRow key={p.id} name={p.name} pos={p.pos} ovr={p.ovr} details={[SHORT[p.cls], p.line, p.college ? `signed: ${p.college}` : null, extra]} />
);

const row = (r: PreviewPlayer, extra: (string | null)[], year: number) => (
  <PlayerRow key={r.player.id} {...playerRowProps(r.player, { noString: true, noPotential: true, extra, isNew: r.player.joinedYear === year })} />
);

/** Step 1: the season preview, or "meet your team" in a career's first season. */
export const PreviewStep: React.FC<StepProps> = () => {
  const { leagueTeams, userTeamId, preseasonPrior, polls, currentYear } = useGameStore();
  const team = leagueTeams.find((t) => t.id === userTeamId)!;
  const ranks = polls?.teamRanks?.[userTeamId];
  const v = useMemo(() => buildPreview(team, preseasonPrior, ranks, currentYear), [team, preseasonPrior, ranks, currentYear]);
  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <div>
      <p style={{ ...muted, margin: '0 0 8px' }}>
        {team.name} · week 3. {v.lastSeason ? `Last season: ${v.lastSeason.record}${v.lastSeason.districtFinish ? `, ${ordinal(v.lastSeason.districtFinish)} in the district` : ''}.` : 'Your first season. Meet the team you took over.'}
      </p>
      <div style={{ ...card, display: 'flex', gap: '8px' }}>
        <Tile label="Team OVR" value={v.units.team} delta={v.unitChange ? change(v.unitChange.team) : undefined} />
        {v.rank && <Tile label="In state" value={ordinal(v.rank.state)} delta={v.rankChange ? change(v.rankChange.state) : undefined} />}
        {v.rank && <Tile label="Nationally" value={ordinal(v.rank.national)} delta={v.rankChange ? change(v.rankChange.national) : undefined} />}
      </div>
      <div style={card}>
        {(['offense', 'defense', 'special'] as (keyof Units)[]).map((k) => (
          <UnitLine key={k} label={k === 'special' ? 'Special teams' : k[0].toUpperCase() + k.slice(1)} value={v.units[k]} delta={v.unitChange?.[k]} />
        ))}
        <div style={{ marginTop: '8px', fontWeight: 800 }}>
          {v.firstSeason
            ? `${v.seniorStarters} of your ${v.starters} starters are seniors. This is their last season.`
            : `${v.returningStarters} of ${v.starters} starters are back.`}
        </div>
      </div>

      {v.firstSeason ? (
        <>
          <div style={card}>
            <h3 style={cardTitle}>The roster</h3>
            <div style={{ display: 'flex', gap: '8px' }}>
              {(['Senior', 'Junior', 'Sophomore', 'Freshman'] as PlayerClass[]).map((c) => (
                <Tile key={c} label={c === 'Sophomore' ? 'Soph.' : c === 'Freshman' ? 'Fresh.' : c + 's'} value={v.classCounts[c]} />
              ))}
            </div>
          </div>
          <div style={card}>
            <h3 style={cardTitle}>Top players</h3>
            <div className="pl-list">{v.topPlayers.map((r) => row(r, [r.player.depthChartTier === 1 ? 'Starter' : 'Backup'], currentYear))}</div>
          </div>
          {v.strongest && v.softest && (
            <div style={card}>
              <h3 style={cardTitle}>Strengths and soft spots</h3>
              <div>
                <b>{v.strongest.group}</b> <span style={muted}>your best group, {v.strongest.rating} average</span>
              </div>
              <div style={{ marginTop: '6px' }}>
                <b>{v.softest.group}</b> <span style={muted}>your softest group, {v.softest.rating} average</span>
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '10px' }}>
            {[
              ['Top players', 'pv-top'],
              ['New starters', 'pv-starters'],
              ['New faces', 'pv-faces'],
              ['Who left', 'pv-left']
            ].map(([label, id]) => (
              <button key={id} className="ui-btn" style={{ minHeight: '36px', padding: '4px 10px' }} onClick={() => jump(id)}>
                {label}
              </button>
            ))}
          </div>
          <div style={card}>
            <h3 style={cardTitle}>Top players</h3>
            <div style={{ ...muted, marginBottom: '4px' }}>Last season&apos;s numbers</div>
            <div id="pv-top" className="pl-list">
              {v.topPlayers.map((r) => row(r, [r.prior?.line || 'Joined this year', r.prior ? (r.player.overallRating - r.prior.ovr === 0 ? null : `${r.player.overallRating - r.prior.ovr > 0 ? '▲' : '▼'} ${Math.abs(r.player.overallRating - r.prior.ovr)}`) : null], currentYear))}
            </div>
          </div>
          <div style={card}>
            <h3 style={cardTitle}>Likely new starters ({v.newStarters.length})</h3>
            <div style={{ ...muted, marginBottom: '4px' }}>From today&apos;s depth chart. You set the final one in training camp.</div>
            <More id="pv-starters" items={v.newStarters} render={(r) => row(r, [r.replaces ? `for ${r.replaces.name.split(' ').slice(-1)[0]} (${r.replaces.cls === 'Senior' ? 'graduated' : 'left'})` : null], currentYear)} />
          </div>
          <div style={card}>
            <h3 style={cardTitle}>New faces ({v.newFaces.length})</h3>
            <More id="pv-faces" items={v.newFaces} shown={5} render={(p) => <PlayerRow key={p.id} {...playerRowProps(p, { noPotential: true, isNew: true, extra: [p.depthChartTier === 1 ? 'likely starter' : null] })} />} />
          </div>
          <div style={card}>
            <h3 style={cardTitle}>Who left ({v.graduated.length + v.leftOther.length})</h3>
            <div id="pv-left">
              <div style={{ ...muted, fontWeight: 800 }}>Graduated · {v.graduated.length}</div>
              <More id="pv-grads" items={v.graduated} render={(p) => leaverRow(p, '')} />
              {v.leftOther.length > 0 && (
                <>
                  <div style={{ ...muted, fontWeight: 800, marginTop: '10px' }}>Left the program · {v.leftOther.length}</div>
                  <More id="pv-other" items={v.leftOther} render={(p) => leaverRow(p, '')} />
                </>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
