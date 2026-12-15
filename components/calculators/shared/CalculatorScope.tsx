import type { ReactNode } from 'react';
import type { CalculatorId } from '@/lib/calculators/types';

export type CalculatorScopeProps = {
  /** The calculator whose color the highlight takes inside. */
  id: CalculatorId;
  children: ReactNode;
};

/**
 * A calculator's page: the highlight inside is that calculator's color (the
 * [data-calculator] rule in app/globals.css). It draws no box of its own.
 */
export default function CalculatorScope({ id, children }: CalculatorScopeProps) {
  return (
    <div data-calculator={id} className="contents">
      {children}
    </div>
  );
}
