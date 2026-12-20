import type { FlowStepProps } from '@/components/flow';
import type { PrioritiesValues } from '@/lib/calculators/priorities/inputs';

export type StageProps = Pick<FlowStepProps, 'appear' | 'focusOnMount' | 'onFocused'>;

export interface InputStageProps extends StageProps {
  values: PrioritiesValues;
  set: (patch: Partial<PrioritiesValues>) => void;
  /** Shown while this is the last stage revealed. */
  onNext?: () => void;
}
