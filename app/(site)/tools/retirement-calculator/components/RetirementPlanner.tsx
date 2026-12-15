'use client';

import React, { useEffect, useMemo } from 'react';
import { Flow, FlowStep, FlowWire, PillLink, ShowMathToggle, type MathLine } from '@/components/flow';
import CalculatorScope from '@/components/calculators/shared/CalculatorScope';
import { useCalculatorBootstrap } from '@/components/calculators/shared/useCalculatorBootstrap';
import { useCalculatorValues } from '@/components/calculators/shared/useCalculatorValues';
import { useDollarDisplay } from '@/components/shared/useDollarDisplay';
import { RETIREMENT_CALCULATOR } from '@/lib/calculators/retirement/definition';
import { LIFE_EXPECTANCY } from '@/lib/calculators/retirement/fields';
import { fixLine, healthcareFallback, socialSecurityFallback, titleText } from '@/lib/calculators/retirement/pageText';
import {
  atRetirementLines,
  chartLabel,
  chartPoints,
  drawRateLines,
  drawRateText,
  gapLabel,
  healthcareLabel,
  keyPoints,
  needHaveBars,
  otherIncomeLines,
  planWireLabel,
  resultHeadline,
  resultLines,
  resultText,
  retirementLines,
  scenarioRows,
  socialSecurityChips,
  socialSecurityLabel,
  titles,
  todayLabel,
  todayLines,
  yearLines,
  yearRows,
  yearsLabel,
} from '@/lib/calculators/retirement/traceLines';
import { RETIREMENT_AGE } from '@/lib/fields/shared';
import { usePreferencesStore } from '@/lib/store/preferencesStore';
import { retirementRunner, useRetirementStore } from '@/lib/store/retirementStore';
import { DISPLAY_INFLATION_ASSUMPTION } from '@/lib/utils/displayDollars';
import AtRetirementStep from './AtRetirementStep';
import OtherIncomeStep from './OtherIncomeStep';
import ResultStep from './ResultStep';
import RetirementStep from './RetirementStep';
import SaveMoreStep from './SaveMoreStep';
import Settings from './Settings';
import TodayStep from './TodayStep';
import YearStep from './YearStep';

const store = useRetirementStore;

/**
 * The retirement calculator as a flow of eight steps (the approved Round 8
 * artboard). Inputs live in the shared profile and every edit writes through
 * to it; the run store runs the Monte Carlo batch in a worker. Every figure
 * and math line comes from the engine's trace through the formatter
 * (lib/calculators/retirement/traceLines.ts); nothing here recomputes them.
 * While a newer run is on its way the last results stay on screen.
 */
export default function RetirementPlanner() {
  const { ready } = useCalculatorBootstrap(RETIREMENT_CALCULATOR, store);
  const { values, get, write } = useCalculatorValues();
  const results = store((s) => s.results);
  const inputs = store((s) => s.inputs);
  const errors = store((s) => s.errors);
  const stale = store((s) => s.stale);
  const pending = store((s) => s.pending);
  const showMath = usePreferencesStore((s) => s.showMath);
  const setShowMath = usePreferencesStore((s) => s.setShowMath);
  const dollarDisplay = useDollarDisplay(DISPLAY_INFLATION_ASSUMPTION);
  const mode = dollarDisplay.mode;

  // Starts the worker on mount, so the first run does not wait for it to load.
  useEffect(() => retirementRunner.prewarm(), []);

  useEffect(() => {
    if (ready) store.getState().submit(values);
  }, [ready, values]);

  const hasErrors = Object.keys(errors).length > 0;
  const valid = ready && results !== null && inputs !== null && !stale && !hasErrors;
  const view = useMemo(() => {
    if (!valid || !results || !inputs) return null;
    const { trace } = results;
    const scenarios = scenarioRows(trace, mode);
    const result = resultLines(trace, mode) as MathLine[];
    return {
      inputs,
      trace,
      titles: titles(trace),
      today: todayLabel(trace),
      todayMath: todayLines(trace) as MathLine[],
      years: yearsLabel(trace),
      retirementMath: retirementLines(trace) as MathLine[],
      chips: socialSecurityChips(trace),
      socialSecurity: socialSecurityLabel(trace),
      healthcare: healthcareLabel(trace),
      otherIncomeMath: otherIncomeLines(trace) as MathLine[],
      bars: needHaveBars(trace, mode),
      gap: gapLabel(trace, mode),
      drawRate: drawRateText(trace),
      drawRateMath: drawRateLines(trace) as MathLine[],
      atRetirementMath: atRetirementLines(trace, mode) as MathLine[],
      headline: resultHeadline(trace),
      planWire: planWireLabel(trace, mode),
      scenarios,
      resultPeek: result,
      resultMath: [...result, ...scenarios.flatMap((row) => [{ heading: row.label }, ...row.lines])] as MathLine[],
      copyText: resultText(trace, mode),
      points: chartPoints(trace, mode),
      keyPoints: keyPoints(trace, mode),
      chartLabel: chartLabel(trace, mode),
      yearMath: yearLines(trace, mode) as MathLine[],
      yearRows: yearRows(trace, mode),
    };
  }, [valid, results, inputs, mode]);

  return (
    <CalculatorScope id="retirement">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-title-sm font-bold tracking-[-0.03em] sm:text-title">{titleText(get)}</h1>
        <ShowMathToggle checked={showMath} onCheckedChange={setShowMath} />
      </div>
      <Settings get={get} write={write} dollarMode={mode} onDollarMode={dollarDisplay.setMode} />

      <div className="max-w-[720px]">
        <Flow aria-label="Retirement steps" pulse={results}>
          <TodayStep get={get} write={write} mathLines={view?.todayMath ?? null} showMath={showMath} />
          <FlowWire label={view?.today} />
          <RetirementStep
            get={get}
            write={write}
            retireError={errors[RETIREMENT_AGE.path]}
            planError={errors[LIFE_EXPECTANCY.path]}
            mathLines={view?.retirementMath ?? null}
            showMath={showMath}
          />
          <FlowWire label={view?.years} />
          <OtherIncomeStep
            get={get}
            write={write}
            chips={view?.chips ?? null}
            socialSecurityText={view?.socialSecurity ?? socialSecurityFallback(get)}
            healthcareText={view?.healthcare ?? healthcareFallback(get)}
            mathLines={view?.otherIncomeMath ?? null}
            showMath={showMath}
          />
          {view ? (
            <>
              <FlowWire />
              <AtRetirementStep
                title={view.titles.atRetirement}
                bars={view.bars}
                drawRate={view.drawRate}
                drawRateLines={view.drawRateMath}
                mathLines={view.atRetirementMath}
                showMath={showMath}
              />
              <FlowWire label={view.gap} />
              <ResultStep
                title={view.titles.result}
                headline={view.headline}
                scenarios={view.scenarios}
                copyText={view.copyText}
                mathLines={showMath ? view.resultMath : view.resultPeek}
                showMath={showMath}
                updating={pending}
              />
              <FlowWire label={view.planWire} />
              <YearStep
                points={view.points}
                keyPoints={view.keyPoints}
                retirementAge={view.trace.retirementAge}
                chartLabel={view.chartLabel}
                mathLines={view.yearMath}
                rows={view.yearRows}
                showMath={showMath}
              />
              <FlowWire />
              <SaveMoreStep inputs={view.inputs} showMath={showMath} dollarMode={mode} />
              <FlowWire />
              <FlowStep
                number={8}
                title="How it is computed"
                right={<PillLink href="/tools/retirement-calculator/methodology">Open</PillLink>}
              />
            </>
          ) : (
            <li role="status" className="mt-6 text-row text-muted-foreground">
              {ready && hasErrors ? fixLine(errors) : ready ? 'Running the plan' : <span className="sr-only">Loading results</span>}
            </li>
          )}
        </Flow>
      </div>
    </CalculatorScope>
  );
}
