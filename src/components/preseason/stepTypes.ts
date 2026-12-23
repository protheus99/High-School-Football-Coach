import type React from 'react';

/** What a pre-season step gets: a place to put what Continue should save. */
export interface StepProps {
  continueRef: React.MutableRefObject<(() => void) | null>;
}
