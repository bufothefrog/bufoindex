'use client';

import React, { useState } from 'react';
import { Chip, FlowStep, MathPanel, MoneySliderRow, RollingText } from '@/components/flow';
import type { SaveMoreOption } from '@/lib/calculators/retirement/traceLines';
import { MONTHLY_INVESTING } from '@/lib/fields/shared';
import type { Write } from '@/lib/fields/types';
import { BalanceBars } from './AtRetirementStep';
import type { StageProps } from './GoalStep';

export interface SaveMoreStepProps extends StageProps {
  write: (writes: Write[]) => void;
  /** The plan first (delta 0), then one option per rerun with a different monthly saving. */
  options: readonly SaveMoreOption[];
  showMath: boolean;
}

const MONTHLY_FLOOR = 4_000;

/**
 * What-if 2: one chip per change to the monthly saving, each with its share
 * of runs; the picked one (none: the plan) shows its saving, need and have,
 * and its runs. Moving Each month makes that the plan's saving.
 */
export default function SaveMoreStep({ write, options, showMath, ...stage }: SaveMoreStepProps) {
  const [picked, setPicked] = useState(0);
  const shown = options.find((o) => o.delta === picked) ?? options[0];
  if (!shown) return null;
  const { headline } = shown;
  return (
    <FlowStep number="+2" title="Save more or less" {...stage}>
      <div role="group" aria-label="Save more or less a month" className="flex flex-wrap gap-1.5 pb-2">
        {options
          .filter((o) => o.delta !== 0)
          .map((o) => {
            const on = o.delta === shown.delta;
            return (
              <Chip key={o.delta} pressed={on} filled={on} onClick={() => setPicked(on ? 0 : o.delta)}>
                {o.chip}
              </Chip>
            );
          })}
      </div>
      <div className="border-t border-border pt-1.5">
        <MoneySliderRow
          labelWidth="wide"
          name="save-more-monthly"
          label="Each month"
          value={shown.monthly}
          onChange={(value) => {
            setPicked(0);
            write([{ path: MONTHLY_INVESTING.path, value }]);
          }}
          min={0}
          floor={MONTHLY_FLOOR}
        />
        <BalanceBars bars={shown.bars} />
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-2.5 border-t border-border py-[9px]">
        <div className="min-w-0">
          <div className="font-mono text-tile leading-[1.1] font-semibold tracking-[-0.03em] sm:text-trade-sm">
            <RollingText text={headline.count} />
          </div>
          <div className="pt-[3px] font-mono text-math leading-normal font-medium">{headline.caption}</div>
        </div>
        <span className="text-right font-mono">
          <RollingText text={headline.percent} />
        </span>
      </div>
      <MathPanel open={showMath} lines={shown.lines} />
    </FlowStep>
  );
}
