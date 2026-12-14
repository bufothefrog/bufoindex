import React from 'react';
import { cn } from '@/lib/utils';

/** One line of shown math: a plain line, or an expression and the result it equals. */
export type MathLine =
  | string
  | {
      expression: string;
      result: string;
      /** warning marks a result that is over target or out of bounds. */
      tone?: 'default' | 'warning';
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
        const warning = line.tone === 'warning';
        return (
          <div key={index} className="whitespace-nowrap">
            {line.expression} ={' '}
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
          </div>
        );
      })}
    </>
  );
}

export default MathLines;
