import React from 'react';
import { cn } from '@/lib/utils';

export interface UpdatingDotsProps {
  /** What screen readers hear in place of the dots (default "updating"). */
  label?: string;
  className?: string;
}

/**
 * Three dots that pulse in turn while a run is on its way; screen readers get
 * the word. Under reduced motion the dots sit still.
 */
export function UpdatingDots({ label = 'updating', className }: UpdatingDotsProps) {
  return (
    <span className={cn('inline-flex items-center', className)}>
      <span className="sr-only">{label}</span>
      <span aria-hidden="true" data-updating-dots="" className="inline-flex items-center gap-[3px]">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="block size-1 rounded-full bg-current motion-safe:animate-updating-dot"
            style={{ animationDelay: `calc(var(--motion-updating) * ${i} / 6)` }}
          />
        ))}
      </span>
    </span>
  );
}

export default UpdatingDots;
