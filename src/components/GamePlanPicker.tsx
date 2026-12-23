import React, { useLayoutEffect, useRef, useState } from 'react';
import { OffensiveScheme, Team, WeatherType } from '../types/game';
import { Chevrons } from './ui/Chevrons';
import { coachPick } from '../sim/coachPick';
import {
  ArrowLevel,
  DEFENSE_FOCUS_NOTES,
  DEFENSE_NAMES,
  DefensiveFocus,
  FOCUS_NAMES,
  OFFENSE_GUIDE,
  OFFENSE_NAMES,
  OFFENSE_STYLES,
  bestOffense,
  defenseFocusArrows,
  fitsTheirOffense,
  offenseMatchup,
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
  /** The strategy room's "Coach recommends" bar with a Use button */
  recommend?: boolean;
  /** The hired coordinators. Without one, that side gets no recommendation and no star */
  coaches?: { offense?: string; defense?: string };
}> = ({ offense, onOffense, focus, onFocus, opponent, weather, bench, onBench, showBench = true, compact = false, recommend = false, coaches }) => {
  // Advice needs someone to give it: the offense line a hired offensive coordinator, the defense line a defensive one
  const oc = coaches?.offense;
  const dc = coaches?.defense;
  const theirDefense = opponent.schemeDefense;
  const best = bestOffense(theirDefense, weather);
  const fits = fitsTheirOffense(opponent.schemeOffense);
  const pick = recommend && (oc || dc) ? coachPick(opponent, weather) : null;
  const usingPick = !!pick && (!oc || pick.offense === null || pick.offense === offense) && (!dc || pick.focus === focus);
  const useButton = pick && (
    <button
      onClick={() => {
        if (oc && pick.offense) onOffense(pick.offense);
        if (dc) onFocus(pick.focus);
      }}
      disabled={usingPick}
      style={{ ...recButton, opacity: usingPick ? 0.55 : 1 }}
    >
      {usingPick ? '✓ Set' : 'Use'}
    </button>
  );
  return (
    <>
      {pick && (
        <div style={recBar} data-testid="coach-pick">
          <span aria-hidden="true" style={{ fontSize: '20px' }}>
            🧠
          </span>
          {/* The text has the card's full width; the button shares the last, short reason line */}
          <div style={{ flex: 1, minWidth: 0, fontSize: '12.5px', lineHeight: 1.35 }}>
            {oc && <Recommendation role="OC" name={oc} call={pick.offenseCall} why={pick.offenseWhy} action={dc ? undefined : useButton} />}
            {dc && (
              <div style={{ marginTop: oc ? '4px' : 0 }}>
                <Recommendation role="DC" name={dc} call={pick.defenseCall} why={pick.defenseWhy} action={useButton} />
              </div>
            )}
          </div>
        </div>
      )}
      <GroupLabel title="Offense" keyText={recommend || !oc ? `arrows: how it fares vs. their ${DEFENSE_NAMES[theirDefense]}` : '★ best vs. their defense'} compact={compact} />
      <div style={grid}>
        {OFFENSES.map((scheme) => {
          const m = offenseMatchup(scheme, theirDefense, weather);
          return (
            <OptionBox key={scheme} selected={offense === scheme} tone="offense" star={!!oc && best === scheme} onClick={() => onOffense(scheme)} compact={compact} tagged={recommend}>
              {compact ? (
                <div style={{ ...optionName, fontSize: '13px', whiteSpace: 'nowrap' }}>
                  {OFFENSE_NAMES[scheme]} <span style={{ ...optionStyle, fontSize: '11px' }}>· {OFFENSE_STYLES[scheme]}</span>
                </div>
              ) : (
                <div style={optionName}>{OFFENSE_NAMES[scheme]}</div>
              )}
              {/* I Formation is shown two down when its passing is against you: it barely throws */}
              <ArrowRow items={[['Run', m.runArrows], ['Pass', scheme === 'TRIPLE_OPTION' && m.passArrows < 0 ? -2 : m.passArrows]]} />
            </OptionBox>
          );
        })}
      </div>
      {!compact && (
        <div style={{ ...shaded, background: '#EFF6FF' }}>
          <b style={guideLine}>{OFFENSE_GUIDE[offense].focus}</b>
          {OFFENSE_GUIDE[offense].detail}
        </div>
      )}

      <GroupLabel title="Defense" keyText={recommend || !dc ? 'arrows: how well it slows them' : '★ fits their offense'} compact={compact} />
      <div style={grid}>
        {FOCUSES.map((f) => {
          const a = defenseFocusArrows(f);
          return (
            <OptionBox key={f} selected={focus === f} tone="defense" star={!!dc && fits === f} onClick={() => onFocus(f)} compact={compact} tagged={recommend}>
              <div style={optionName}>{FOCUS_NAMES[f]}</div>
              {a ? <ArrowRow items={[['Run', a.run], [a.passLabel, a.pass]]} /> : <div style={{ ...arrowRow, fontWeight: 600 }}>Adjusts each snap</div>}
            </OptionBox>
          );
        })}
      </div>
      <div style={compact ? { ...note, marginTop: '4px', minHeight: 0 } : { ...shaded, background: '#F1F5F9' }}>{DEFENSE_FOCUS_NOTES[focus]}</div>

      {showBench && <SecondStringPicker bench={bench} onBench={onBench} />}
    </>
  );
};

/**
 * One coordinator's advice, always two parts: "OC Luis Diaz recommends I Formation", then the reason in parentheses on
 * its own line. A long name is shortened to "D. Washington III" when the first line would not fit, and only a screen
 * too narrow even for that lets it wrap: nothing is cut off.
 */
const Recommendation: React.FC<{ role: 'OC' | 'DC'; name: string; call: string; why: string; action?: React.ReactNode }> = ({ role, name, call, why, action }) => {
  const line = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<{ name: string; step: number }>({ name, step: 0 }); // 0 full name, 1 initial, 2 wrap
  const step = fit.name === name ? fit.step : 0;
  useLayoutEffect(() => {
    const el = line.current;
    if (el && step < 2 && el.scrollWidth > el.clientWidth) setFit({ name, step: step + 1 });
  }, [call, name, step]);
  const shown = step === 0 ? name : name.replace(/^(?!(?:OC|DC)\b)(\S)\S+\s+/, '$1. ');
  return (
    <>
      <div ref={line} style={step < 2 ? { whiteSpace: 'nowrap', overflow: 'hidden' } : undefined}>
        <b style={{ color: '#78350F' }}>{withRole(role, shown)} recommends</b> {call}
      </div>
      {/* (top-aligned: the taller button must not push the reason away from its call) */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: '4px 8px' }}>
        <span>({why})</span>
        {action && <span style={{ marginLeft: 'auto' }}>{action}</span>}
      </div>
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

const OptionBox: React.FC<{ selected: boolean; tone: 'offense' | 'defense'; star: boolean; onClick: () => void; compact?: boolean; tagged?: boolean; children: React.ReactNode }> = ({
  selected,
  tone,
  star,
  onClick,
  compact,
  tagged,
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
            : tagged
              ? { position: 'absolute', top: '-8px', right: '8px', fontSize: '10px', fontWeight: 800, color: '#92400E', background: '#FEF3C7', border: '1px solid #F59E0B', borderRadius: '6px', padding: '0 6px', lineHeight: '15px' }
              : { position: 'absolute', top: '4px', right: '7px', fontSize: '12px', fontWeight: 700, color: '#1E40AF' }
        }
      >
        {tagged ? '★ Coach pick' : '★'}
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
const shaded: React.CSSProperties = { marginTop: '6px', borderRadius: '10px', padding: '7px 8px', fontSize: '12px', color: '#334155', lineHeight: 1.4 };
// One line on any phone: the type gives a little on a narrow screen rather than wrapping
const guideLine: React.CSSProperties = { display: 'block', color: '#0F172A', whiteSpace: 'nowrap', fontSize: 'min(11.5px, 3vw)' };
/** "OC Vance": a name the program's free staff already carries the role in is not given it twice. */
const withRole = (role: 'OC' | 'DC', name: string) => (new RegExp(`^${role}\\b`, 'i').test(name) ? name : `${role} ${name}`);
const recBar: React.CSSProperties = { display: 'flex', gap: '8px', alignItems: 'center', background: 'linear-gradient(90deg,#FEF3C7,#FFFBEB)', border: '1px solid #F59E0B', borderRadius: '12px', padding: '7px 10px', marginBottom: '8px', color: '#334155' };
const recButton: React.CSSProperties = { flex: 'none', minHeight: '34px', minWidth: '60px', padding: '4px 8px', borderRadius: '10px', border: '1px solid #2563EB', background: '#2563EB', color: '#fff', font: 'inherit', fontWeight: 800, fontSize: '12.5px', cursor: 'pointer' };
