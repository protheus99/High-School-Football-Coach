import React from 'react';
import { OffensiveScheme, Team, WeatherType } from '../types/game';
import { Chevrons } from './ui/Chevrons';
import {
  ArrowLevel,
  DEFENSE_FOCUS_NOTES,
  DefensiveFocus,
  FOCUS_NAMES,
  OFFENSE_NAMES,
  OFFENSE_STYLES,
  bestOffense,
  defenseFocusArrows,
  fitsTheirOffense,
  offenseMatchup,
  offenseNote,
  SECOND_STRING_LEADS,
  secondStringNote,
  secondStringShortNote
} from '../sim/gamePlan';

const OFFENSES: OffensiveScheme[] = ['TRIPLE_OPTION', 'POWER_I', 'SPREAD', 'AIR_RAID'];
const FOCUSES: DefensiveFocus[] = ['BALANCED', 'STOP_RUN', 'STOP_PASS', 'BLITZ'];

/**
 * The game plan boxes, shared by the pre-game strategy room and the in-game plan sheet: four offenses and four defenses
 * with arrows for how each matches up against this opponent, a star on the best fit, and a note on the one selected.
 */
export const GamePlanPicker: React.FC<{
  offense: OffensiveScheme;
  onOffense: (scheme: OffensiveScheme) => void;
  focus: DefensiveFocus;
  onFocus: (focus: DefensiveFocus) => void;
  opponent: Team;
  usualOffense: OffensiveScheme;
  weather: WeatherType;
  bench: number | null;
  onBench: (lead: number | null) => void;
  showBench?: boolean; // the strategy room shows the bench line in its own section
  /** The strategy room's one-screen version: all eight boxes the same size (the offense style on the name line) and no offense note. */
  compact?: boolean;
}> = ({ offense, onOffense, focus, onFocus, opponent, usualOffense, weather, bench, onBench, showBench = true, compact = false }) => {
  const theirDefense = opponent.schemeDefense;
  const best = bestOffense(theirDefense, weather);
  const fits = fitsTheirOffense(opponent.schemeOffense);
  return (
    <>
      <GroupLabel title="Offense" keyText="★ best vs. their defense" compact={compact} />
      <div style={grid}>
        {OFFENSES.map((scheme) => {
          const m = offenseMatchup(scheme, theirDefense, weather);
          return (
            <OptionBox key={scheme} selected={offense === scheme} tone="offense" star={best === scheme} onClick={() => onOffense(scheme)} compact={compact}>
              {compact ? (
                <div style={{ ...optionName, fontSize: '13px', whiteSpace: 'nowrap' }}>
                  {OFFENSE_NAMES[scheme]} <span style={{ ...optionStyle, fontSize: '11px' }}>· {OFFENSE_STYLES[scheme]}</span>
                </div>
              ) : (
                <>
                  <div style={optionName}>{OFFENSE_NAMES[scheme]}</div>
                  <div style={optionStyle}>{OFFENSE_STYLES[scheme]}</div>
                </>
              )}
              <ArrowRow items={[['Run', m.runArrows], ['Pass', m.passArrows]]} />
            </OptionBox>
          );
        })}
      </div>
      {!compact && <div style={note}>{offenseNote(offense, usualOffense, theirDefense, weather)}</div>}

      <GroupLabel title="Defense" keyText="★ fits their offense" compact={compact} />
      <div style={grid}>
        {FOCUSES.map((f) => {
          const a = defenseFocusArrows(f);
          return (
            <OptionBox key={f} selected={focus === f} tone="defense" star={fits === f} onClick={() => onFocus(f)} compact={compact}>
              <div style={optionName}>{FOCUS_NAMES[f]}</div>
              {a ? <ArrowRow items={[['Run', a.run], [a.passLabel, a.pass]]} /> : <div style={{ ...arrowRow, fontWeight: 600 }}>Adjusts each snap</div>}
            </OptionBox>
          );
        })}
      </div>
      <div style={compact ? { ...note, marginTop: '4px', minHeight: 0 } : note}>{DEFENSE_FOCUS_NOTES[focus]}</div>

      {showBench && <SecondStringPicker bench={bench} onBench={onBench} />}
    </>
  );
};

/** The lead that sends in the second string: 28, 35, 42 or Never, and a line on what the choice does (one short line when compact). */
export const SecondStringPicker: React.FC<{ bench: number | null; onBench: (lead: number | null) => void; label?: boolean; compact?: boolean }> = ({
  bench,
  onBench,
  label = true,
  compact = false
}) => (
  <>
    {label && <GroupLabel title="Play second string when leading by" compact={compact} />}
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '6px' }}>
      {SECOND_STRING_LEADS.map((lead) => {
        const selected = bench === lead;
        return (
          <button
            key={lead ?? 'never'}
            onClick={() => onBench(lead)}
            aria-pressed={selected}
            style={{
              minHeight: compact ? '36px' : '44px',
              borderRadius: '10px',
              border: selected ? '2px solid #0F172A' : '1px solid #CBD5E1',
              background: selected ? '#F1F5F9' : '#fff',
              color: '#0F172A',
              cursor: 'pointer',
              font: 'inherit',
              fontWeight: 800,
              fontSize: '15px'
            }}
          >
            {lead ?? 'Never'}
          </button>
        );
      })}
    </div>
    <div style={compact ? { ...note, marginTop: '4px', minHeight: 0 } : note}>{compact ? secondStringShortNote(bench) : secondStringNote(bench)}</div>
  </>
);

const GroupLabel: React.FC<{ title: string; keyText?: string; compact?: boolean }> = ({ title, keyText, compact }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', margin: compact ? '6px 0 4px' : '10px 0 6px' }}>
    <span style={{ fontSize: '14px', fontWeight: 700, color: '#0F172A' }}>{title}</span>
    {keyText && <span style={{ fontSize: '12px', color: '#475569', fontWeight: 600 }}>{keyText}</span>}
  </div>
);

const OptionBox: React.FC<{ selected: boolean; tone: 'offense' | 'defense'; star: boolean; onClick: () => void; compact?: boolean; children: React.ReactNode }> = ({
  selected,
  tone,
  star,
  onClick,
  compact,
  children
}) => (
  <button
    onClick={onClick}
    aria-pressed={selected}
    style={{
      position: 'relative',
      // Compact: every box the same height, its two lines centered
      ...(compact
        ? { height: '50px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', padding: selected ? '3px' : '4px' }
        : { minHeight: '60px', padding: selected ? '7px' : '8px' }),
      borderRadius: '10px',
      border: selected ? `2px solid ${tone === 'offense' ? '#2563EB' : '#0F172A'}` : '1px solid #CBD5E1',
      background: selected ? (tone === 'offense' ? '#EFF6FF' : '#F1F5F9') : '#fff',
      color: '#0F172A',
      cursor: 'pointer',
      textAlign: 'center',
      font: 'inherit'
    }}
  >
    {star && (
      <span
        aria-label="best fit"
        style={
          compact
            ? // A badge on the corner, clear of the name line
              { position: 'absolute', top: '-7px', right: '-4px', width: '18px', height: '18px', borderRadius: '50%', background: '#1E40AF', color: '#fff', fontSize: '11px', lineHeight: '18px', textAlign: 'center', boxShadow: '0 1px 2px rgba(0,0,0,.25)' }
            : { position: 'absolute', top: '4px', right: '7px', fontSize: '12px', fontWeight: 700, color: '#1E40AF' }
        }
      >
        ★
      </span>
    )}
    {children}
  </button>
);

/** "Run ⌃⌃  Pass –": an arrow pair, or a dash when it's even. */
const ArrowRow: React.FC<{ items: [string, ArrowLevel][] }> = ({ items }) => (
  <div style={arrowRow}>
    {items.map(([label, level]) => (
      <span key={label} style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
        {label} <Chevrons level={level} />
      </span>
    ))}
  </div>
);

const grid: React.CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '6px' };
const optionName: React.CSSProperties = { fontWeight: 700, fontSize: '14px' };
const optionStyle: React.CSSProperties = { fontSize: '12px', color: '#475569', fontWeight: 600 };
const arrowRow: React.CSSProperties = { display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '10px', marginTop: '3px', fontSize: '12px', fontWeight: 700, color: '#334155' };
const note: React.CSSProperties = { fontSize: '12px', color: '#475569', marginTop: '6px', lineHeight: 1.35, minHeight: '16px' };
