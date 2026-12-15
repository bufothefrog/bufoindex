'use client';

import React from 'react';
import { FlowStep, MathPanel, type MathLine } from '@/components/flow';
import { KeyPointChart, KeyPointList, type ChartSeries } from '@/components/ui/charts';
import { ownUnitTick } from '@/lib/chart-scale';
import { yearTick } from '@/lib/calculators/leverage/pageText';
import type { KeyPoint } from '@/lib/calculators/leverage/traceLines';
import type { LeverageTracePoint } from '@/lib/calculations/leverageTrace';

export interface YearStepProps {
  /** "Year by year". */
  title: string;
  points: readonly LeverageTracePoint[];
  keyPoints: readonly KeyPoint[];
  /** The chart's accessible name. */
  chartLabel: string;
  mathLines: readonly MathLine[];
  showMath: boolean;
}

/** Step 5: the 2x typical (thick), the index typical (muted) and the 2x bad market (dashed) by year, the end points numbered and named. */
export default function YearStep({ title, points, keyPoints, chartLabel, mathLines, showMath }: YearStepProps) {
  const line = (id: string, style: ChartSeries['style'], pick: (p: LeverageTracePoint) => number): ChartSeries => ({
    id,
    style,
    points: points.map((p) => ({ x: p.years, y: pick(p) })),
  });
  const series = [
    line('leveragedP10', 'dashed', (p) => p.leveragedP10),
    line('indexMedian', 'muted', (p) => p.indexMedian),
    line('leveragedMedian', 'main', (p) => p.leveragedMedian),
  ];
  const end = points.length > 0 ? points[points.length - 1].years : 0;
  return (
    <FlowStep number={5} title={title}>
      <KeyPointChart
        series={series}
        markers={keyPoints.map((k) => ({ n: k.number, x: end, y: k.balance }))}
        yTick={ownUnitTick}
        xTick={yearTick}
        yTickCount={5}
        label={chartLabel}
      />
      <KeyPointList items={keyPoints.map((k) => ({ n: k.number, label: k.label }))} />
      <MathPanel open={showMath} lines={mathLines} />
    </FlowStep>
  );
}
