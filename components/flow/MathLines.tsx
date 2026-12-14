import React from 'react';
import { cn } from '@/lib/utils';

/**
 * One line of shown math: a plain line, or an expression and the result it
 * equals ("10 x $375 = $3,750"). With equals false the result follows the
 * expression without "=" ("US over $3,860"); `after` is plain text after the
 * result ("freed"). A heading opens a group of lines ("1  Brokerage  buy
 * VXUS"): semibold, its spaces kept, with room above it unless it comes first.
 */
export type MathLine =
  | string
  | { heading: string }
  | {
      expression: string;
      result: string;
      /** warning marks a result that is over target or out of bounds. */
      tone?: 'default' | 'warning';
      /** Default true. */
      equals?: boolean;
      after?: string;
    };

export interface MathLinesProps {
  lines: readonly MathLine[];
  /** panel: results in bold ink. peek: results on a yellow chip, for the inverted popover. */
  appearance?: 'panel' | 'peek';
}

/** Renders the lines it is given, one per row; it never computes anything. */
export function MathLines({ lines, appearance = 'panel' }: MathLinesProps) {
  return (
    <>
      {lines.map((line, index) => {
        if (typeof line === 'string') {
          return (
            <div key={index} className="whitespace-nowrap">
              {line}
            </div>
          );
        }
        if ('heading' in line) {
          return (
            <div key={index} className={cn('font-semibold whitespace-pre', index > 0 && 'mt-3')}>
              {line.heading}
            </div>
          );
        }
        const warning = line.tone === 'warning';
        return (
          <div key={index} className="whitespace-nowrap">
            {line.expression}
            {line.equals === false ? ' ' : ' = '}
            <span
              className={cn(
                'font-semibold',
                appearance === 'peek'
                  ? 'rounded-sm bg-highlight px-1 text-highlight-foreground'
                  : warning && 'text-warning'
              )}
            >
              {line.result}
            </span>
            {line.after && ` ${line.after}`}
          </div>
        );
      })}
    </>
  );
}

export default MathLines;
