'use client';

import React, { useMemo } from 'react';
import { percentTick } from '@/lib/chart-scale';
import { KeyPointChart, KeyPointList } from '@/components/ui/charts/KeyPointChart';
import { savingsRateKeyPoints, savingsRateMarkers, type SavingsRateMarkerInputs } from './savingsRateMarkers';

export interface SavingsRateChartProps {
  /** The curve's inputs plus monthlySavings, yearStartSavings and retirementAge for the markers. */
  inputs: SavingsRateMarkerInputs;
}

/**
 * The savings rate each retirement age from 45 (or ten years out) to 70
 * requires to reach that age's need as step 4 figures it
 * (lib/calculations/savingsRate), the current savings rate as a dashed level
 * line and the planned age on the curve, both numbered and named under the
 * chart.
 */
export default function SavingsRateChart({ inputs }: SavingsRateChartProps) {
  const markers = useMemo(() => savingsRateMarkers(inputs), [inputs]);
  const keys = savingsRateKeyPoints(markers);
  if (markers.curve.length === 0) {
    return <p className="text-row">No retirement age from 45 to 70 is ten years away.</p>;
  }
  const items = keys.map((k, i) => ({ n: i + 1, label: k.label }));
  return (
    <figure className="m-0">
      <KeyPointChart
        points={markers.curve.map((p) => ({ x: p.retirementAge, y: p.requiredSavingsRate }))}
        markers={keys.map((k, i) => ({ n: i + 1, x: k.age, y: k.rate }))}
        levelAt={markers.currentSavingsRate}
        yTick={percentTick}
        label={`Share of today's pay to save, by retirement age, to reach each age's need. ${markers.sentence}`}
      />
      <KeyPointList items={items} />
      <figcaption className="pt-2 text-chip text-muted-foreground">Share of today&apos;s pay to save each month from now, held flat, for the balance to reach the need at each retirement age.</figcaption>
    </figure>
  );
}
