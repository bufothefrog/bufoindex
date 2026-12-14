import React from 'react';
import { cn } from '@/lib/utils';

export interface FlowWireProps {
  /** The value carried to the next step, shown in mono on a yellow chip. */
  label?: React.ReactNode;
  className?: string;
}

/** The dashed connector between two steps; hidden from screen readers when it carries no label. */
export function FlowWire({ label, className }: FlowWireProps) {
  const hasLabel = label !== undefined && label !== null && label !== '';
  return (
    <li
      aria-hidden={hasLabel ? undefined : true}
      className={cn('flex min-h-11 items-stretch gap-3 pl-7 sm:pl-8', className)}
    >
      <span aria-hidden="true" className="w-0 flex-none border-l-2 border-dashed border-ink" />
      {hasLabel && (
        <span className="my-2.5 min-w-0 self-center break-words rounded-md border-[1.5px] border-ink bg-highlight px-2 py-0.5 font-mono text-chip text-highlight-foreground">
          {label}
        </span>
      )}
    </li>
  );
}

export default FlowWire;
