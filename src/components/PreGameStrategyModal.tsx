import React, { useRef, useState } from 'react';
import { Team, OffensiveScheme, DefensiveScheme, WeatherType } from '../types/game';
import { Sheet } from './ui/Sheet';
import { GamePlanPicker, SecondStringPicker } from './GamePlanPicker';
import { DefensiveFocus } from '../sim/gamePlan';
import { useGameStore } from '../store/gameStore';
import { GameStakes, TalkOption, gameStakes, pickTalks, pregameSituation, talkCount } from '../sim/talkPicker';
import { FAMILY_COLORS } from '../sim/talks';
import { SectionNote, SheetSection, SpeechList } from './SpeechPicker';
import { isTrophyName, rivalryFor } from '../sim/rivalryEngine';
import { shortName } from '../utils/shortName';
import { MatchPreview } from './MatchPreview';

/** The speech picked before kickoff and the ones that were offered (the next game's offer avoids repeating them). */
export interface PregameSpeech {
  given: TalkOption;
  offered: TalkOption[];
}

/** Where the coach is in the room: 0 preview, 1 speech, 2 game plan. */
type Step = 0 | 1 | 2;

interface PreGameStrategyModalProps {
  userTeam: Team;
  opponentTeam: Team;
  forecast: { weather: WeatherType; temp: number; wind: number };
  onKickoff: (strategy: { selectedOffScheme: OffensiveScheme; selectedDefScheme: DefensiveScheme; focusTarget: DefensiveFocus; speech?: PregameSpeech }) => void;
  onCancel: () => void;
  onSim?: () => void; // the preview's Sim button: skip the game and let it be simulated
  simBlocked?: string; // why it can't be simmed yet: Sim says so instead of closing
}

const WEATHER_NAMES: Record<WeatherType, string> = { CLEAR: 'Clear', HEAVY_RAIN: 'Heavy rain', HIGH_WIND: 'High wind', EXTREME_HEAT: 'Extreme heat', FREEZING_SNOW: 'Snow' };
const WEATHER_ICONS: Record<WeatherType, string> = { CLEAR: '☀️', HEAVY_RAIN: '🌧️', HIGH_WIND: '💨', EXTREME_HEAT: '🥵', FREEZING_SNOW: '❄️' };

/**
 * The game plan, in three steps that each fit on one phone screen. Preview: both teams, the starters to watch, who is
 * out and the film. Speech: the pre-game speech (the game's banner on a big night above it). Game plan: four offenses
 * and four defenses with arrows for how each matches up, a star on the best fit, and when the second string goes in,
 * already set to the coach's usual. Take the Field is on the last step. A game with no speeches to give goes from the
 * preview to the game plan.
 */
export const PreGameStrategyModal: React.FC<PreGameStrategyModalProps> = ({ userTeam, opponentTeam, forecast, onKickoff, onCancel, onSim, simBlocked }) => {
  const [saidBlocked, setSaidBlocked] = useState(false);
  const [offScheme, setOffScheme] = useState<OffensiveScheme>(userTeam.schemeOffense);
  const [focus, setFocus] = useState<DefensiveFocus>('BALANCED');
  // The bench line is the coach's standing choice: it carries over from game to game
  const [bench, setBench] = useState<number | null>(() => useGameStore.getState().secondStringLead);
  // The speeches are read once, when the room opens (the same game always offers the same ones)
  const [{ stakes, options }] = useState<{ stakes: GameStakes | undefined; options: TalkOption[] }>(() => {
    const s = useGameStore.getState();
    const found = gameStakes(s);
    if (!found) return { stakes: undefined, options: [] };
    const situation = pregameSituation(s, found, forecast.weather);
    return { stakes: found, options: pickTalks(situation, { seed: `${found.gameId}:PRE`, count: talkCount('PRE', s.coachingStaff), recent: s.recentTalks }) };
  });
  // The coordinators who make the recommendation: the hired ones, or the free staff the program starts with
  const [coaches] = useState(() => {
    const hired = useGameStore.getState().coachingStaff;
    return {
      offense: hired.find((c) => c.role === 'OFFENSIVE_COORDINATOR')?.name ?? userTeam.staff.offensiveCoordinator.name,
      defense: hired.find((c) => c.role === 'DEFENSIVE_COORDINATOR')?.name ?? userTeam.staff.defensiveCoordinator.name
    };
  });
  const [speech, setSpeech] = useState<string | null>(null);
  const hasSpeeches = options.length > 0;
  // 0 preview, 1 speech, 2 game plan
  const [step, setStep] = useState<Step>(0);
  const speechList = useRef<HTMLDivElement>(null);
  const given = options.find((o) => o.talk.id === speech);

  const rivalry = rivalryFor(userTeam, opponentTeam, useGameStore((s) => s.rivalryLog));
  const pressNote = useGameStore((s) => s.districtTeams.find((t) => t.id === userTeam.id)?.pressNote);
  // A rivalry game's banner names it ("⚔️ Rivalry game: Jubilee Cup"), with the rivalry's note as its second line
  const bannerTitle = stakes?.banner ? (rivalry ? stakes.banner.replace('Rivalry game', `Rivalry game: ${rivalry.name}`) : stakes.banner) : rivalry ? `⚔️ ${rivalry.name}` : null;
  const rivalryNote = rivalry
    ? `${
        rivalry.theirs
          ? `${opponentTeam.name}'s rivalry game: they'll be fired up.`
          : rivalry.series.wins + rivalry.series.losses === 0
            ? `Your first ${rivalry.name}.`
            : `Your record in it: ${rivalry.series.wins}-${rivalry.series.losses}.`
      } ${isTrophyName(rivalry.name) ? 'The winner keeps the trophy for a year.' : 'Win it for the boosters and the bragging rights.'}`
    : null;

  const goTo = (next: Step) => {
    if (next === 1 && !hasSpeeches) next = 2;
    if (next === 2 && !given && hasSpeeches) return;
    setStep(next);
  };
  const backStep: Step = step === 2 && hasSpeeches ? 1 : 0;
  // Select Game Plan before a speech is picked: point at the speeches
  const nudge = () => {
    const el = speechList.current;
    if (!el) return;
    el.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
    el.animate?.([{ boxShadow: '0 0 0 0 #FCD34D' }, { boxShadow: '0 0 0 4px #FCD34D' }, { boxShadow: '0 0 0 0 #FCD34D' }], { duration: 900 });
  };

  const kickoff = () => {
    useGameStore.getState().setSecondStringLead(bench);
    onKickoff({
      selectedOffScheme: offScheme,
      selectedDefScheme: userTeam.schemeDefense,
      focusTarget: focus,
      ...(given && { speech: { given, offered: options } })
    });
  };

  const footer =
    step === 0 ? (
      <div>
        {saidBlocked && simBlocked && (
          <div role="status" style={{ marginBottom: '6px', fontSize: '13px', fontWeight: 700, color: '#92400E', background: '#FEF3C7', borderRadius: '8px', padding: '6px 10px', textAlign: 'center' }}>
            {simBlocked}
          </div>
        )}
        <div style={{ display: 'flex', gap: '8px' }}>
          <button className="ui-btn ui-btn-block" onClick={() => goTo(hasSpeeches ? 1 : 2)} style={{ ...bigButton, flex: 1, background: '#1D4ED8', borderColor: '#1D4ED8', color: '#fff' }}>
            To the Strategy Room ›
          </button>
          {onSim && (
            <button className="ui-btn" onClick={() => (simBlocked ? setSaidBlocked(true) : onSim())} style={{ ...bigButton, flex: '0 0 76px' }}>
              Sim
            </button>
          )}
        </div>
      </div>
    ) : step === 1 ? (
      <>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button className="ui-btn" onClick={() => goTo(0)} style={{ ...bigButton, flex: '0 0 116px', whiteSpace: 'nowrap' }}>
            ← Preview
          </button>
          <button
            className="ui-btn ui-btn-block"
            aria-disabled={!given}
            onClick={given ? () => goTo(2) : nudge}
            style={{
              ...bigButton,
              flex: 1,
              ...(given ? { background: '#1D4ED8', borderColor: '#1D4ED8', color: '#fff' } : { background: '#E2E8F0', borderColor: '#E2E8F0', color: '#94A3B8' })
            }}
          >
            Select Game Plan →
          </button>
        </div>
        {!given && <div style={{ textAlign: 'center', fontSize: '12px', fontWeight: 700, color: '#92400E', marginTop: '6px' }}>Pick a speech first</div>}
      </>
    ) : (
      <div style={{ display: 'flex', gap: '8px' }}>
        <button className="ui-btn" onClick={() => goTo(backStep)} style={{ ...bigButton, flex: '0 0 96px' }}>
          ← Back
        </button>
        <button className="ui-btn ui-btn-block" onClick={kickoff} style={{ ...bigButton, flex: 1, background: '#047857', borderColor: '#047857', color: '#fff' }}>
          🏈 Take the Field
        </button>
      </div>
    );

  // Last week's press quote, if it fired up either side for this game
  const press = pressNote?.active && (pressNote.ours > 0 || pressNote.theirs > 0) ? pressNote : null;
  const pressCard = press && (
    <div style={pressStyle}>
      <span aria-hidden style={{ fontSize: '18px' }}>{press.theirs > 0 ? '📰' : '🔥'}</span>
      <div style={{ minWidth: 0 }}>
        <b>{press.theirs > 0 ? `${shortName(opponentTeam)} read your quote` : 'Your players read your quote'}</b>
        <span style={{ fontWeight: 800, color: press.theirs > 0 ? '#B45309' : '#15803D' }}> · +1 for {press.theirs > 0 ? 'them' : 'you'} this game</span>
        <div style={{ fontStyle: 'italic', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>“{press.quote}”</div>
      </div>
    </div>
  );

  return (
    <Sheet
      title={`${shortName(userTeam)} Game Strategy`}
      subtitle={
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px' }}>
          <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            vs. {opponentTeam.name}
            {opponentTeam.mascot ? ` ${opponentTeam.mascot}` : ''}
          </span>
          <span style={{ flex: 'none', whiteSpace: 'nowrap', color: '#334155', fontWeight: 600 }}>
            {WEATHER_ICONS[forecast.weather]} {WEATHER_NAMES[forecast.weather]} {forecast.temp}° · {forecast.wind} mph
          </span>
        </div>
      }
      onClose={onCancel}
      footer={footer}
    >
      <StepBar step={step} hasSpeeches={hasSpeeches} canPlan={!hasSpeeches || !!given} onStep={goTo} />

      {(step === 1 || (step === 2 && !hasSpeeches)) && pressCard}
      {step === 0 ? (
        <MatchPreview userTeam={userTeam} opponentTeam={opponentTeam} />
      ) : step === 1 ? (
        <>
          {bannerTitle && (
            <div style={banner}>
              {bannerTitle}
              {rivalryNote && <div style={{ fontWeight: 600, fontSize: '12.5px', color: '#92400E', marginTop: '2px' }}>{rivalryNote}</div>}
            </div>
          )}
          <SheetSection title="Pre-game speech" first={!bannerTitle}>
            <div ref={speechList} style={{ borderRadius: '10px' }}>
              <SpeechList options={options} selected={speech} onSelect={setSpeech} />
            </div>
            <SectionNote>Effect lasts until halftime</SectionNote>
          </SheetSection>
        </>
      ) : (
        <>
          {given && (
            <button onClick={() => goTo(1)} aria-label="Change the pre-game speech" style={{ ...recap, borderLeft: `5px solid ${FAMILY_COLORS[given.talk.family].edge}` }}>
              <span aria-hidden="true" style={{ fontSize: '15px' }}>
                🎤
              </span>
              <span style={{ flex: 1, minWidth: 0, fontWeight: 800, fontStyle: 'italic', fontSize: '13px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                &ldquo;{given.talk.lines[given.line]}&rdquo;
              </span>
              <span style={{ fontSize: '12.5px', fontWeight: 800, color: '#1D4ED8' }}>Change</span>
            </button>
          )}
          <SheetSection title="Game plan" keyText="Set to your usual" first={!given}>
            <GamePlanPicker
              offense={offScheme}
              onOffense={setOffScheme}
              focus={focus}
              onFocus={setFocus}
              opponent={opponentTeam}
              usualOffense={userTeam.schemeOffense}
              weather={forecast.weather}
              bench={bench}
              onBench={setBench}
              showBench={false}
              recommend
              coaches={coaches}
            />
            <SecondStringPicker bench={bench} onBench={setBench} compact />
          </SheetSection>
        </>
      )}
    </Sheet>
  );
};

const pressStyle: React.CSSProperties = {
  display: 'flex',
  gap: '10px',
  alignItems: 'center',
  padding: '7px 10px',
  marginBottom: '10px',
  borderRadius: '10px',
  background: '#FEF3C7',
  border: '1px solid #F59E0B',
  color: '#78350F',
  fontSize: '12.5px',
  lineHeight: 1.35
};

/** "1 Preview —— 2 Speech —— 3 Game plan": where the coach is; tapping a step goes there (the plan once a speech is picked). */
const StepBar: React.FC<{ step: Step; hasSpeeches: boolean; canPlan: boolean; onStep: (step: Step) => void }> = ({ step, hasSpeeches, canPlan, onStep }) => {
  const steps: { id: Step; label: string }[] = [{ id: 0, label: 'Preview' }, ...(hasSpeeches ? [{ id: 1 as Step, label: 'Speech' }] : []), { id: 2, label: 'Game plan' }];
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: '-14px -16px 12px', padding: '4px 16px', background: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
      {steps.map(({ id, label }, i) => {
        const current = step === id;
        const done = id < step;
        const locked = id === 2 && !canPlan;
        return (
          <React.Fragment key={id}>
            {i > 0 && <span style={{ flex: 1, height: '2px', borderRadius: '2px', background: '#CBD5E1' }} />}
            <button
              onClick={() => onStep(id)}
              disabled={locked}
              aria-current={current ? 'step' : undefined}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                minHeight: '32px',
                padding: 0,
                border: 'none',
                background: 'none',
                font: 'inherit',
                fontSize: '13px',
                fontWeight: 800,
                whiteSpace: 'nowrap',
                cursor: locked ? 'default' : 'pointer',
                color: done ? '#166534' : current ? '#0F172A' : '#94A3B8'
              }}
            >
              <span
                style={{
                  display: 'inline-grid',
                  placeItems: 'center',
                  width: '22px',
                  height: '22px',
                  borderRadius: '50%',
                  fontSize: '12px',
                  color: '#fff',
                  background: done ? '#16A34A' : current ? '#0F172A' : '#CBD5E1'
                }}
              >
                {done ? '✓' : i + 1}
              </span>
              {label}
            </button>
          </React.Fragment>
        );
      })}
    </div>
  );
};

const bigButton: React.CSSProperties = { minHeight: '50px', fontSize: '15px' };
const banner: React.CSSProperties = {
  background: 'linear-gradient(90deg, #FEF3C7, #FFFBEB)',
  border: '1px solid #F59E0B',
  borderRadius: '10px',
  padding: '8px 10px',
  fontSize: '14px',
  fontWeight: 800,
  color: '#78350F'
};
const recap: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
  width: '100%',
  minHeight: '40px',
  padding: '5px 10px',
  textAlign: 'left',
  font: 'inherit',
  color: '#0F172A',
  background: '#fff',
  border: '1px solid #CBD5E1',
  borderRadius: '10px',
  cursor: 'pointer'
};
