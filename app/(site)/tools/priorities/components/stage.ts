import type { FlowStepProps } from '@/components/flow';
import type { PrioritiesLocks, PrioritiesValues } from '@/lib/calculators/priorities/inputs';
import type { Get, Write } from '@/lib/fields/types';

export type StageProps = Pick<FlowStepProps, 'appear' | 'focusOnMount' | 'onFocused'>;

export interface InputStageProps extends StageProps {
  values: PrioritiesValues;
  locks: PrioritiesLocks;
  get: Get;
  write: (writes: Write[]) => void;
  /** Shown while this is the last stage revealed. */
  onNext?: () => void;
}
