'use client';

import type { Route } from 'next';
import Link from 'next/link';
import { useEffect } from 'react';
import {
  flowValues,
  leverageTile,
  paycheckTile,
  portfolioTile,
  retirementTile,
  tileQuestions,
  tileText,
  type TileRun,
  type TileText,
} from '@/lib/calculators/home';
import { calculatorHref } from '@/lib/calculators/registry';
import type { CalculatorId } from '@/lib/calculators/types';
import { leverageRunner } from '@/lib/store/leverageStore';
import { retirementRunner } from '@/lib/store/retirementStore';
import { cn } from '@/lib/utils';
import MoneyFlowDiagram from './MoneyFlowDiagram';
import { useHomeRuns } from './useHomeRuns';

export type HomeResultsProps = {
  className?: string;
};

const NBSP = '\u00a0';

/** The results a run holds when they belong to the visitor's profile as it is now. */
function settled<R>(run: TileRun<R> | null): R | null {
  if (!run || run.pending || Object.keys(run.errors).length > 0) return null;
  return run.results;
}

/** The four question tiles with the visitor's own answers, then the money-flow diagram. */
export default function HomeResults({ className }: HomeResultsProps) {
  const runs = useHomeRuns();

  // Starts both workers on mount, so the first runs do not wait for them to load.
  useEffect(() => retirementRunner.prewarm(), []);
  useEffect(() => leverageRunner.prewarm(), []);

  const texts: Record<CalculatorId, TileText> = {
    paycheck: tileText(runs.paycheck, (r) => paycheckTile(r.trace)),
    portfolio: tileText(runs.portfolio, portfolioTile),
    leverage: tileText(runs.leverage, (r) => leverageTile(r.trace)),
    retirement: tileText(runs.retirement, (r) => retirementTile(r.trace)),
  };
  const values = flowValues({
    paycheck: settled(runs.paycheck)?.trace ?? null,
    leverage: settled(runs.leverage)?.trace ?? null,
    retirement: settled(runs.retirement)?.trace ?? null,
    get: runs.get,
  });

  return (
    <div className={className}>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(250px,100%),1fr))] gap-3.5">
        {tileQuestions(runs.get).map(({ id, question }, index) => (
          <li key={id} className="flex">
            <Link
              href={calculatorHref(id) as Route}
              className={cn(
                'flex w-full flex-col justify-between rounded-lg border-2 border-ink px-5 py-4.5 shadow-hard sm:min-h-43',
                'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink',
                index === 0 ? 'bg-highlight text-highlight-foreground' : 'bg-card text-card-foreground'
              )}
            >
              <span className="mb-4.5 block text-body font-semibold tracking-[-0.01em]">{question}</span>
              <span className="block font-mono tabular-nums">
                {/* A no-break space holds an empty line's height, so nothing moves when the answer lands. */}
                <span className="block truncate text-answer-sm font-semibold tracking-[-0.03em] sm:text-answer">
                  {texts[id].answer || NBSP}
                </span>
                <span className="block pt-1.25 text-math leading-normal font-medium">{texts[id].detail || NBSP}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <MoneyFlowDiagram values={values} className="mt-8 lg:mt-11" />
    </div>
  );
}
