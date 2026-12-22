import React, { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { AWARD_CATEGORIES, AwardCategory, PlayerAward, baseAward, categoryOf, playersAwards } from '../sim/programHonors';
import { HONOR_DEFS } from '../sim/honors';
import { PlayerHistorySheet, PlayerLink } from './PlayerHistoryCard';
import { awardLabel, historyCard, historyMuted, historyTitle } from './historyStyles';

const LEVEL = { national: 'National', state: 'State', class: 'Class', district: 'District' } as const;

/** Every award in a category, won or not, in the order the game lists them. */
const rowsFor = (category: AwardCategory, won: PlayerAward[]) =>
  [...new Set([...HONOR_DEFS.filter((d) => d.group !== 'Coaches' && categoryOf(d.id) === category).map((d) => d.id), ...won.map((a) => baseAward(a.award))])];

/** Team › Career › Players' awards: one row per award; tapping it lists every winner. */
export const PlayersAwardsPage: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const almanac = useGameStore((s) => s.almanac);
  const [filter, setFilter] = useState<'All' | AwardCategory>('All');
  const [open, setOpen] = useState<string | null>(null);
  const [card, setCard] = useState<string | null>(null);
  const groups = playersAwards(almanac.seasons);
  const inCategory = (c: AwardCategory) => groups.find((g) => g.category === c)?.awards ?? [];
  const total = groups.reduce((n, g) => n + g.awards.length, 0);

  return (
    <div className="ui-screen" style={{ maxWidth: '640px' }}>
      <button type="button" onClick={onBack} style={{ minHeight: '40px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#fff', fontWeight: 800, padding: '0 14px', cursor: 'pointer' }}>
        ‹ Trophy case
      </button>
      <div style={{ ...historyTitle, fontSize: '22px', marginTop: '8px' }}>Players&apos; awards</div>
      <div style={{ ...historyMuted, marginBottom: '10px' }}>{total} won by players you coached</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '6px', marginBottom: '10px' }} role="group" aria-label="Category">
        {(['All', ...AWARD_CATEGORIES] as const).map((c) => (
          <button key={c} className="ui-chip" aria-pressed={filter === c} onClick={() => setFilter(c)}>
            {c} {c === 'All' ? total : inCategory(c).length}
          </button>
        ))}
      </div>
      {AWARD_CATEGORIES.filter((c) => filter === 'All' || filter === c).map((category) => {
        const won = inCategory(category);
        const rows = rowsFor(category, won);
        const unwon = rows.filter((id) => !won.some((a) => baseAward(a.award) === id));
        return (
          <div key={category} style={{ ...historyCard, padding: 0, overflow: 'hidden' }}>
            <div style={{ ...historyTitle, padding: '10px 12px', background: '#F1F5F9' }}>{category}</div>
            {rows
              .filter((id) => !unwon.includes(id))
              .map((id) => {
                const winners = won.filter((a) => baseAward(a.award) === id);
                const latest = winners[0];
                const key = `${category}_${id}`;
                return (
                  <div key={id} style={{ borderTop: '1px solid #E2E8F0' }}>
                    <button type="button" onClick={() => setOpen(open === key ? null : key)} aria-expanded={open === key} style={row}>
                      <span style={{ minWidth: 0 }}>
                        <span style={{ ...oneLine, fontWeight: 900, fontSize: '14px' }}>{awardLabel(id)}</span>
                        <span style={{ ...oneLine, ...historyMuted }}>
                          {latest.pos} {latest.name}
                        </span>
                      </span>
                      <span style={badge}>
                        ×{winners.length} · {latest.y} {open === key ? '▾' : '▸'}
                      </span>
                    </button>
                    {open === key && (
                      <div style={{ margin: '0 12px 8px', borderLeft: '3px solid #FCD34D', paddingLeft: '8px' }}>
                        {winners.map((a) => (
                          <div key={`${a.award}_${a.y}_${a.playerId}`} style={{ display: 'flex', gap: '8px', alignItems: 'baseline', fontSize: '12.5px', padding: '4px 0', whiteSpace: 'nowrap' }}>
                            <strong>{a.y}</strong>
                            <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              <PlayerLink id={a.playerId} name={a.name} onOpen={setCard} />
                            </span>
                            <span style={{ fontSize: '11px', fontWeight: 800, color: '#92400E' }}>{LEVEL[a.level ?? 'state']}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            {unwon.slice(0, unwon.length > 3 ? 2 : 3).map((id) => (
              <div key={id} style={{ ...row, borderTop: '1px solid #E2E8F0', cursor: 'default' }}>
                <span style={{ ...oneLine, fontWeight: 900, fontSize: '14px', color: '#94A3B8' }}>{awardLabel(id)}</span>
                <span style={{ ...badge, background: '#F1F5F9', color: '#94A3B8' }}>0</span>
              </div>
            ))}
            {unwon.length > 3 && (
              <div style={{ ...row, borderTop: '1px solid #E2E8F0', cursor: 'default' }}>
                <span style={{ minWidth: 0 }}>
                  <span style={{ ...oneLine, fontWeight: 900, fontSize: '14px', color: '#94A3B8' }}>+ {unwon.length - 2} more awards</span>
                  <span style={{ ...oneLine, ...historyMuted }}>{unwon.slice(2).map(awardLabel).join(' · ')}</span>
                </span>
                <span style={{ ...badge, background: '#F1F5F9', color: '#94A3B8' }}>0</span>
              </div>
            )}
          </div>
        );
      })}
      {card && <PlayerHistorySheet id={card} onClose={() => setCard(null)} />}
    </div>
  );
};

const row: React.CSSProperties = { display: 'flex', width: '100%', minHeight: '48px', alignItems: 'center', justifyContent: 'space-between', gap: '8px', padding: '6px 12px', border: 0, background: '#fff', textAlign: 'left', cursor: 'pointer', font: 'inherit' };
const oneLine: React.CSSProperties = { display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
const badge: React.CSSProperties = { flex: '0 0 auto', fontSize: '11.5px', fontWeight: 800, borderRadius: '6px', padding: '2px 8px', background: '#FEF3C7', color: '#92400E', whiteSpace: 'nowrap' };
