import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useGameStore } from '../../store/gameStore';
import { stepsFor } from '../../sim/preseason';
import { GoalsStep } from './GoalsStep';
import { PreviewStep } from './PreviewStep';
import { CaptainsStep } from './CaptainsStep';
import { GamesStep } from './GamesStep';
import { SponsorsStep } from './SponsorsStep';
import type { StepProps } from './stepTypes';

interface StepDef {
  /** The step's number in the plan (the order the Hub counts: 1 preview, 2 captains, 3 goals, 4 games, 5 sponsors). */
  id: number;
  title: string;
  /** The page's heading, when it says more than the step's name. */
  heading?: string;
  Component: React.FC<StepProps>;
}

const STEPS: StepDef[] = [{ id: 1, title: 'Season preview', Component: PreviewStep }, { id: 2, title: 'Captains', heading: 'Name your captains', Component: CaptainsStep }, { id: 3, title: 'Season goals', Component: GoalsStep }, { id: 4, title: 'Games', heading: 'Pick your non-district games', Component: GamesStep }, { id: 5, title: 'Sponsors', Component: SponsorsStep }];

/** The pre-season, week 3 to week 7: a few full pages under the top bar, each with a usual choice if skipped. Open until the first game. */
export const PreseasonFlow: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { markPreseasonStep } = useGameStore();
  const { seasonRecap, career } = useGameStore.getState();
  const steps = STEPS.filter((s) => stepsFor(seasonRecap === null && (career?.seasons.length ?? 0) === 0).includes(s.id));
  const [idx, setIdx] = useState(0);
  const continueRef = useRef<(() => void) | null>(null);
  const step = steps[idx];
  const last = idx === steps.length - 1;
  const go = (save: boolean) => {
    if (save) {
      continueRef.current?.();
      markPreseasonStep(step.id);
    }
    continueRef.current = null;
    // A weak captain pick is a decision on the Hub: leave the flow so the coach can answer it
    if (save && useGameStore.getState().activeDilemma && step.id === 2) return onClose();
    if (last) onClose();
    else setIdx(idx + 1);
  };
  // Advance stays in the top bar: a new week closes the page. The Hub underneath doesn't scroll while it is open
  const week = useGameStore((s) => s.currentWeek);
  const [openedWeek] = useState(week);
  useEffect(() => {
    if (week !== openedWeek) onClose();
  }, [week, openedWeek, onClose]);
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = before;
    };
  }, []);
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    body.current?.scrollTo(0, 0);
  }, [idx]);
  return createPortal(
    <div className="ps-page" role="region" aria-label="Pre-season">
      <div className="ps-head">
        <button className="ps-hub" onClick={onClose}>
          ‹ Hub
        </button>
        <span className="ps-count">
          Pre-season {idx + 1} of {steps.length}
          <span aria-hidden="true" className="ps-dots">
            {steps.map((s, i) => (
              <i key={s.id} className={i === idx ? 'on' : i < idx ? 'done' : ''} />
            ))}
          </span>
        </span>
      </div>
      <div className="ps-body" ref={body}>
        <div className="ps-col">
          <h1 className="ps-title">{step.heading ?? step.title}</h1>
          <step.Component key={step.id} continueRef={continueRef} />
        </div>
      </div>
      <div className="ps-foot">
        <div className="ps-col" style={{ display: 'flex', gap: '8px' }}>
          {idx > 0 && (
            <button className="ui-btn" onClick={() => setIdx(idx - 1)}>
              ‹ Back
            </button>
          )}
          <button className="ui-btn" onClick={() => go(false)} title="Use the usual choice">
            Skip
          </button>
          <button className="ui-btn ui-btn-primary" style={{ flex: 1, whiteSpace: 'nowrap', paddingLeft: '8px', paddingRight: '8px' }} onClick={() => go(true)}>
            {last ? 'Finish pre-season' : `Next: ${steps[idx + 1].title} ›`}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
