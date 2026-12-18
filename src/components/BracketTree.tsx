import React, { useState } from 'react';
import type { BracketNode, PlayoffBracketState } from '../sim/playoffEngine';
import { historyMuted } from './historyStyles';

const BW = 82;
const GAP = 22;
const BH = 46;
const SLOT = 58;
const TOP = 22;
const MAX_FIRST = 8; // the first column shows at most eight games (a sixteen-team field)

const firstWord = (name: string) => name.replace(/^(St\.|Saint|Mt\.|Mount)\s+/i, '').split(/\s+/)[0].slice(0, 3).toUpperCase();
const initials = (name: string) => name.replace(/[()]/g, '').split(/\s+/).map((w) => w[0]).join('').slice(0, 3).toUpperCase();
const ordered = (round: BracketNode[]) => [...round].sort((a, b) => (a.slot ?? 0) - (b.slot ?? 0));

/**
 * The end of a state bracket as a tree (up to the last four rounds, sixteen teams): each game a box with both teams and
 * the score, lines to the next round, and the final in the semifinals' column between the two semis so it fits a phone.
 * Earlier rounds are in the path list. A bracket that does not halve cleanly (byes, odd fields) falls back to a plain list.
 */
export const BracketTree: React.FC<{ bracket: PlayoffBracketState; names: Record<string, string>; schoolId: string }> = ({ bracket, names, schoolId }) => {
  const [sel, setSel] = useState<[number, number] | null>(null);
  const division = bracket.divisions.find((d) => d.rounds.some((r) => r.some((n) => n.team1.id === schoolId || n.team2.id === schoolId))) ?? bracket.divisions[0];
  if (!division) return null;
  const name = (id: string) => names[id] ?? id;
  // Short names for the boxes: the first word, or the initials when two teams in the field would share one (St. Joseph Regional and St. Joseph (Metuchen))
  const ids = [...new Set(division.rounds.flat().flatMap((n) => [n.team1.id, n.team2.id]))];
  const counts = new Map<string, number>();
  ids.forEach((id) => counts.set(firstWord(name(id)), (counts.get(firstWord(name(id))) ?? 0) + 1));
  const abbr = (n: string) => (counts.get(firstWord(n)) ?? 0) > 1 ? initials(n) : firstWord(n);
  const all = division.rounds.map(ordered);
  // The last rounds that halve cleanly, from the final back
  let from = all.length - 1;
  while (from > 0 && all[from - 1].length === all[from].length * 2 && all[from - 1].length <= MAX_FIRST && all.length - from < 4) from--;
  const shown = all.slice(from);
  const labelOf = (i: number) => bracket.roundLabels?.[i] ?? String(bracket.roundNames[i] ?? '').replace(/_/g, ' ').toLowerCase();

  // The coach's way through every round
  const path = all.flatMap((round, i) => round.filter((n) => !n.isBye && n.winnerTeamId && (n.team1.id === schoolId || n.team2.id === schoolId)).map((n) => ({ i, n })));
  const champion = division.championTeamId;

  const treeOk = shown.length >= 2 && shown.every((r, i) => i === shown.length - 1 || r.length === shown[i + 1].length * 2);
  let tree: React.ReactNode = <div style={historyMuted}>The full bracket is saved; the path below shows each game you played.</div>;
  if (treeOk) {
    const cols = shown.length - 1; // the final shares the semifinals' column
    const width = cols * BW + (cols - 1) * GAP;
    const height = TOP + shown[0].length * SLOT;
    const cy: number[][] = [];
    shown.forEach((round, r) => cy.push(round.map((_, i) => (r === 0 ? TOP + i * SLOT + SLOT / 2 : (cy[r - 1][2 * i] + cy[r - 1][2 * i + 1]) / 2))));
    const last = shown.length - 1;
    const boxes: React.ReactNode[] = [];
    const lines: React.ReactNode[] = [];
    shown.forEach((round, r) =>
      round.forEach((n, i) => {
        const col = Math.min(r, cols - 1);
        const x = col * (BW + GAP);
        const y = cy[r][i] - BH / 2;
        const mine = n.team1.id === schoolId || n.team2.id === schoolId;
        const rows = (n.isBye ? [n.team1] : [n.team1, n.team2]).map((t, k) => {
          const score = k === 0 ? n.team1Score : n.team2Score;
          const won = n.winnerTeamId === t.id;
          return (
            <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: '3px', height: n.isBye ? BH : BH / 2, padding: '0 4px 0 5px', fontSize: '12px', fontWeight: won ? 800 : 600, color: won ? '#0F172A' : '#94A3B8', borderLeft: `4px solid ${t.id === schoolId ? '#2563EB' : '#CBD5E1'}` }}>
              <span>{abbr(name(t.id))}</span>
              <span style={{ marginLeft: 'auto' }}>{n.isBye ? 'BYE' : (score ?? '')}</span>
            </div>
          );
        });
        boxes.push(
          <button
            key={n.matchupId}
            type="button"
            onClick={() => setSel([r, i])}
            aria-label={`${name(n.team1.id)} versus ${name(n.team2.id)}`}
            style={{ all: 'unset', boxSizing: 'border-box', position: 'absolute', left: x, top: y, width: BW, height: BH, background: mine ? '#EFF6FF' : '#fff', border: mine ? '2px solid #2563EB' : r === last ? '2px solid #F59E0B' : '1px solid #CBD5E1', borderRadius: 7, overflow: 'hidden', cursor: 'pointer', boxShadow: '0 1px 2px rgba(15,23,42,.1)' }}
          >
            {rows[0]}
            {rows[1] && <div style={{ height: 1, background: '#E2E8F0' }} />}
            {rows[1]}
          </button>
        );
        if (r === last) {
          boxes.push(
            <div key={`${n.matchupId}_t`} style={{ position: 'absolute', left: x, top: y - 14, width: BW, textAlign: 'center', fontSize: 10, fontWeight: 900, letterSpacing: '0.08em', color: '#B45309' }}>
              FINAL
            </div>
          );
          const mx = x + BW / 2;
          lines.push(<path key={`${n.matchupId}_a`} d={`M${mx} ${cy[r - 1][0] + BH / 2}V${y}`} fill="none" stroke="#CBD5E1" strokeWidth="1.5" />);
          lines.push(<path key={`${n.matchupId}_b`} d={`M${mx} ${cy[r - 1][1] - BH / 2}V${y + BH}`} fill="none" stroke="#CBD5E1" strokeWidth="1.5" />);
        } else if (r > 0) {
          [2 * i, 2 * i + 1].forEach((k) => {
            const fx = (col - 1) * (BW + GAP) + BW;
            lines.push(<path key={`${n.matchupId}_${k}`} d={`M${fx} ${cy[r - 1][k]}H${fx + GAP / 2}V${cy[r][i]}H${x}`} fill="none" stroke="#CBD5E1" strokeWidth="1.5" />);
          });
        }
      })
    );
    const heads = shown.slice(0, cols).map((_, c) => (c === cols - 1 ? 'SEMIS · FINAL' : labelOf(from + c).toUpperCase()));
    tree = (
      <div style={{ overflowX: 'auto' }}>
        <div style={{ position: 'relative', width, height, margin: '4px 0' }}>
          {heads.map((h, c) => (
            <div key={h} style={{ position: 'absolute', left: c * (BW + GAP), top: 0, width: BW + (c === cols - 1 ? 0 : 0), fontSize: 10, fontWeight: 800, letterSpacing: '0.06em', color: '#64748B', whiteSpace: 'nowrap' }}>
              {h}
            </div>
          ))}
          <svg width={width} height={height} style={{ position: 'absolute', left: 0, top: 0 }} aria-hidden="true">
            {lines}
          </svg>
          {boxes}
        </div>
      </div>
    );
  }
  const picked = sel ? shown[sel[0]]?.[sel[1]] : undefined;
  return (
    <div>
      {champion && (
        <div style={{ background: '#FEF3C7', border: '2px solid #F59E0B', borderRadius: 12, padding: 12, textAlign: 'center', margin: '6px 0 10px' }}>
          <div style={{ fontSize: 12, color: '#92400E', fontWeight: 800 }}>👑 {division.name !== 'State' ? `${division.name.toUpperCase()} ` : ''}STATE CHAMPION</div>
          <div style={{ fontSize: 18, fontWeight: 800 }}>{name(champion)}</div>
          {bracket.championshipVenue && <div style={{ fontSize: 12, color: '#92400E' }}>Crowned at {bracket.championshipVenue}</div>}
        </div>
      )}
      {tree}
      <div style={{ ...historyMuted, margin: '4px 0 8px' }}>
        {picked
          ? `${name(picked.team1.id)} ${picked.team1Score ?? ''}${picked.isBye ? ' (bye)' : `, ${name(picked.team2.id)} ${picked.team2Score ?? ''}`}`
          : treeOk
            ? 'Tap a game for the full names. Your games are outlined in blue.'
            : ''}
      </div>
      <div style={{ background: '#fff', borderRadius: 12, boxShadow: '0 1px 2px rgba(15,23,42,.08), 0 2px 8px rgba(15,23,42,.06)', padding: '10px 12px' }}>
        <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 6 }}>Your path</div>
        {path.length === 0 && <div style={historyMuted}>The playoff games are not in this season&apos;s book.</div>}
        {path.map(({ i, n }, k) => {
          const home = n.team1.id === schoolId;
          const us = (home ? n.team1Score : n.team2Score) ?? 0;
          const them = (home ? n.team2Score : n.team1Score) ?? 0;
          const won = n.winnerTeamId === schoolId;
          const opp = name(home ? n.team2.id : n.team1.id);
          return (
            <div key={n.matchupId} style={{ display: 'flex', gap: 10 }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: '0 0 16px' }}>
                <div style={{ width: 14, height: 14, borderRadius: '50%', marginTop: 2, background: won ? '#16A34A' : '#DC2626', border: `2px solid ${won ? '#16A34A' : '#DC2626'}` }} />
                {k < path.length - 1 && <div style={{ flex: 1, width: 2, background: '#E2E8F0', margin: '2px 0' }} />}
              </div>
              <div style={{ paddingBottom: 9, fontSize: 13 }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: '#64748B' }}>{labelOf(i).toUpperCase()}</div>
                <b style={{ color: won ? '#15803D' : '#B91C1C' }}>
                  {won ? 'W' : 'L'} {us}-{them}
                </b>{' '}
                vs {opp}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
