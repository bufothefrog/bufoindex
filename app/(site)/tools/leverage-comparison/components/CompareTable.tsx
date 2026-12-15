import React from 'react';
import { cn } from '@/lib/utils';

export interface CompareTableRow {
  id: string;
  label: React.ReactNode;
  index: string;
  leveraged: string;
  /** A 2px ink rule above the row (Worst fall). */
  ruled?: boolean;
}

export interface CompareTableProps {
  /** The table's accessible name. */
  caption: string;
  heads: { index: string; leveraged: string };
  rows: readonly CompareTableRow[];
}

const CELL = 'border-t py-2 align-baseline';

/**
 * The Index | 2x table of steps 4 and 6: a label column, then the index
 * fund's figure and the leveraged fund's in semibold, small mono uppercase
 * heads; narrower figure columns on a phone.
 */
export default function CompareTable({ caption, heads, rows }: CompareTableProps) {
  return (
    <table className="w-full table-fixed border-collapse">
      <caption className="sr-only">{caption}</caption>
      <colgroup>
        <col />
        <col className="w-[86px] sm:w-[104px]" />
        <col className="w-[96px] sm:w-[124px]" />
      </colgroup>
      <thead>
        <tr className="font-mono text-badge leading-normal font-semibold tracking-[0.05em] text-muted-foreground uppercase">
          <td className="pb-1" />
          <th scope="col" className="pb-1 text-right font-semibold">
            {heads.index}
          </th>
          <th scope="col" className="pb-1 text-right font-semibold">
            {heads.leveraged}
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const rule = row.ruled ? 'border-t-2 border-ink' : 'border-border';
          return (
            <tr key={row.id}>
              <th scope="row" className={cn(CELL, rule, 'pr-2 text-left text-math font-normal sm:text-row')}>
                {row.label}
              </th>
              <td className={cn(CELL, rule, 'text-right font-mono text-chip font-medium whitespace-nowrap sm:text-row')}>{row.index}</td>
              <td className={cn(CELL, rule, 'text-right font-mono text-chip font-semibold whitespace-nowrap sm:text-row')}>{row.leveraged}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
