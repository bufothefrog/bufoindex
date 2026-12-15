'use client';

import React, { useEffect, useMemo } from 'react';
import { Flow, FlowWire, ShowMathToggle, type MathLine } from '@/components/flow';
import CalculatorScope from '@/components/calculators/shared/CalculatorScope';
import { useCalculatorBootstrap } from '@/components/calculators/shared/useCalculatorBootstrap';
import { useCalculatorValues } from '@/components/calculators/shared/useCalculatorValues';
import { useDollarDisplay } from '@/components/shared/useDollarDisplay';
import { LEVERAGE_CALCULATOR } from '@/lib/calculators/leverage/definition';
import { fixLine, fundTitleText, inputError, titleText } from '@/lib/calculators/leverage/pageText';
import {
  TYPICAL_HEADING,
  chartLabel,
  chartLines,
  chartPoints,
  dragRows,
  fundLines,
  gapLabel,
  inputLines,
  keyPoints,
  marketLines,
  marketRows,
  marketsLabel,
  methodText,
  monthsBehindRow,
  paidInLabel,
  resultHeadline,
  resultLines,
  resultText,
  tableHeads,
  timingBehindRow,
  timingLines,
  timingRows,
  titles,
  typicalRows,
} from '@/lib/calculators/leverage/traceLines';
import { leverageRunner, useLeverageStore } from '@/lib/store/leverageStore';
import { usePreferencesStore } from '@/lib/store/preferencesStore';
import { DISPLAY_INFLATION_ASSUMPTION } from '@/lib/utils/displayDollars';
import FundStep from './FundStep';
import InputsStep from './InputsStep';
import MarketsStep from './MarketsStep';
import MethodStep from './MethodStep';
import ResultStep from './ResultStep';
import Settings from './Settings';
import TimingStep from './TimingStep';
import YearStep from './YearStep';

const store = useLeverageStore;

/**
 * The leverage comparison as a flow of seven steps (the approved Round 9
 * artboard). Inputs live in the shared profile and every edit writes through
 * to it; the run store runs the simulation in a worker. Every figure and
 * math line comes from the engine's trace through the formatter
 * (lib/calculators/leverage/traceLines.ts); nothing here recomputes them.
 * While a newer run is on its way the last results stay on screen.
 */
export default function LeveragePlanner() {
  const { ready } = useCalculatorBootstrap(LEVERAGE_CALCULATOR, store);
  const { values, get, write } = useCalculatorValues();
  const results = store((s) => s.results);
  const inputs = store((s) => s.inputs);
  const errors = store((s) => s.errors);
  const stale = store((s) => s.stale);
  const pending = store((s) => s.pending);
  const showMath = usePreferencesStore((s) => s.showMath);
  const setShowMath = usePreferencesStore((s) => s.setShowMath);
  const dollarDisplay = useDollarDisplay(DISPLAY_INFLATION_ASSUMPTION, { basis: 'fixed' });
  const mode = dollarDisplay.mode;

  // Starts the worker on mount, so the first run does not wait for it to load.
  useEffect(() => leverageRunner.prewarm(), []);

  useEffect(() => {
    if (ready) store.getState().submit(values);
  }, [ready, values]);

  const hasErrors = Object.keys(errors).length > 0;
  const valid = ready && results !== null && inputs !== null && !stale && !hasErrors;
  const view = useMemo(() => {
    if (!valid || !results) return null;
    const { trace } = results;
    return {
      titles: titles(trace),
      paidIn: paidInLabel(trace),
      inputMath: inputLines(trace) as MathLine[],
      drag: dragRows(trace),
      markets: marketsLabel(trace),
      fundMath: fundLines(trace) as MathLine[],
      headline: resultHeadline(trace),
      typical: typicalRows(trace, mode),
      gap: gapLabel(trace, mode),
      resultMath: resultLines(trace, mode) as MathLine[],
      copyText: resultText(trace, mode),
      heads: tableHeads(trace),
      marketRows: marketRows(trace, mode),
      monthsBehind: monthsBehindRow(trace),
      marketMath: marketLines(trace) as MathLine[],
      points: chartPoints(trace, mode),
      keyPoints: keyPoints(trace, mode),
      chartLabel: chartLabel(trace, mode),
      chartMath: chartLines(trace) as MathLine[],
      timingRows: timingRows(trace, mode),
      timingBehind: timingBehindRow(trace),
      timingMath: timingLines(trace, mode) as MathLine[],
      method: methodText(trace),
    };
  }, [valid, results, mode]);

  return (
    <CalculatorScope id="leverage">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-title-sm font-bold tracking-[-0.03em] sm:text-title">{titleText(get)}</h1>
        <ShowMathToggle checked={showMath} onCheckedChange={setShowMath} />
      </div>
      <Settings get={get} write={write} dollarMode={mode} onDollarMode={dollarDisplay.setMode} />

      <div className="max-w-[720px]">
        <Flow aria-label="Leverage steps" pulse={results}>
          <InputsStep
            get={get}
            write={write}
            title={view?.titles.inputs ?? 'What goes in'}
            error={ready ? inputError(errors) : undefined}
            mathLines={view?.inputMath ?? null}
            showMath={showMath}
          />
          <FlowWire label={view?.paidIn} />
          <FundStep
            get={get}
            write={write}
            title={fundTitleText(get)}
            drag={view?.drag ?? null}
            mathLines={view?.fundMath ?? null}
            showMath={showMath}
          />
          {view ? (
            <>
              <FlowWire label={view.markets} />
              <ResultStep
                title={view.titles.result}
                headline={view.headline}
                typicalHeading={TYPICAL_HEADING}
                typical={view.typical}
                copyText={view.copyText}
                mathLines={view.resultMath}
                showMath={showMath}
                updating={pending}
              />
              <FlowWire label={view.gap} />
              <MarketsStep
                title={view.titles.markets}
                heads={view.heads}
                rows={view.marketRows}
                monthsBehind={view.monthsBehind}
                mathLines={view.marketMath}
                showMath={showMath}
              />
              <FlowWire />
              <YearStep
                title={view.titles.chart}
                points={view.points}
                keyPoints={view.keyPoints}
                chartLabel={view.chartLabel}
                mathLines={view.chartMath}
                showMath={showMath}
              />
              <FlowWire />
              <TimingStep
                title={view.titles.timing}
                heads={view.heads}
                rows={view.timingRows}
                behind={view.timingBehind}
                mathLines={view.timingMath}
                showMath={showMath}
              />
              <FlowWire />
              <MethodStep title={view.titles.method} method={view.method} />
            </>
          ) : (
            (!ready || !hasErrors || fixLine(errors) !== '') && (
              <li role="status" className="mt-6 text-row text-muted-foreground">
                {ready && hasErrors ? fixLine(errors) : ready ? 'Running the markets' : <span className="sr-only">Loading results</span>}
              </li>
            )
          )}
        </Flow>
      </div>
    </CalculatorScope>
  );
}
