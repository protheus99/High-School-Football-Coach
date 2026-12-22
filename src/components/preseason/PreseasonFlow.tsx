import React, { useRef, useState } from 'react';
import { Sheet } from '../ui/Sheet';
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
  Component: React.FC<StepProps>;
}

const STEPS: StepDef[] = [{ id: 1, title: 'Season preview', Component: PreviewStep }, { id: 2, title: 'Captains', Component: CaptainsStep }, { id: 3, title: 'Season goals', Component: GoalsStep }, { id: 4, title: 'Games', Component: GamesStep }, { id: 5, title: 'Sponsors', Component: SponsorsStep }];

/** The pre-season, week 3 to week 7: a few steps, each with a usual choice if skipped. Open until the first game. */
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
  return (
    <Sheet
      width="wide"
      title={step.title}
      subtitle={
        <span style={{ display: 'inline-flex', gap: '6px', alignItems: 'center' }}>
          <span aria-hidden="true" style={{ display: 'inline-flex', gap: '4px' }}>
            {steps.map((s, i) => (
              <i key={s.id} style={{ width: '8px', height: '8px', borderRadius: '50%', background: i <= idx ? '#2563EB' : '#CBD5E1', display: 'inline-block' }} />
            ))}
          </span>
          Pre-season {idx + 1} of {steps.length}
        </span>
      }
      onClose={onClose}
      footer={
        <div style={{ display: 'flex', gap: '8px', width: '100%' }}>
          {idx > 0 && (
            <button className="ui-btn" onClick={() => setIdx(idx - 1)}>
              ‹ Back
            </button>
          )}
          <button className="ui-btn" onClick={() => go(false)} title="Use the usual choice">
            Skip
          </button>
          <button className="ui-btn ui-btn-primary" style={{ flex: 1 }} onClick={() => go(true)}>
            {last ? 'Finish pre-season' : `Continue to ${steps[idx + 1].title} ›`}
          </button>
        </div>
      }
    >
      <step.Component key={step.id} continueRef={continueRef} />
    </Sheet>
  );
};
