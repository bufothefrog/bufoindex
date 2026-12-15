import React from 'react';
import { cn } from '@/lib/utils';

export interface FlowProps {
  /** FlowStep and FlowWire items, in reading order. */
  children: React.ReactNode;
  /** Names the list for screen readers, e.g. "Rebalancing steps". */
  'aria-label'?: string;
  className?: string;
}

/** A calculator laid out as numbered steps joined by wires: an ordered list. */
export function Flow({ children, className, 'aria-label': ariaLabel }: FlowProps) {
  return (
    <ol aria-label={ariaLabel} className={cn('m-0 flex list-none flex-col p-0', className)}>
      {children}
    </ol>
  );
}

export default Flow;
