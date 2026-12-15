'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import { useFlowPulse } from './useFlowPulse';

export interface FlowProps {
  /** FlowStep and FlowWire items, in reading order. */
  children: React.ReactNode;
  /** Names the list for screen readers, e.g. "Rebalancing steps". */
  'aria-label'?: string;
  /** The page's latest result: each new one makes the wires flow again for a moment. */
  pulse?: unknown;
  className?: string;
}

/** A calculator laid out as numbered steps joined by wires: an ordered list. */
export function Flow({ children, className, pulse, 'aria-label': ariaLabel }: FlowProps) {
  const flowing = useFlowPulse(pulse);
  return (
    <ol
      aria-label={ariaLabel}
      data-flowing={flowing}
      className={cn('group/flow m-0 flex list-none flex-col p-0', className)}
    >
      {children}
    </ol>
  );
}

export default Flow;
