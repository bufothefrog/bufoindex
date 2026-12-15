'use client';

import React, { useEffect, useMemo } from 'react';
import { Flow, FlowWire, ShowMathToggle, type MathLine } from '@/components/flow';
import CalculatorScope from '@/components/calculators/shared/CalculatorScope';
import { useCalculatorBootstrap } from '@/components/calculators/shared/useCalculatorBootstrap';
import { useCalculatorValues } from '@/components/calculators/shared/useCalculatorValues';
import { useDollarDisplay } from '@/components/shared/useDollarDisplay';
import { PAYCHECK_CALCULATOR } from '@/lib/calculators/paycheck/definition';
import { FUN_MONEY_MAX, FUN_MONEY_RANGE } from '@/lib/calculators/paycheck/fields';
import { titleText } from '@/lib/calculators/paycheck/pageText';
import {
  differenceText,
  leftText,
  noteRows,
  orderMathLines,
  orderRows,
  payLines,
  placedLabel,
  planMathLines,
  planText,
  resultLines,
  spendingLines,
  takeHomeLabel,
  tenYearLines,
  tenYearRows,
  toPlaceLabel,
} from '@/lib/calculators/paycheck/traceLines';
import { NET_PAY, NET_PAY_AT_MOST_GROSS } from '@/lib/fields/shared';
import { usePaycheckStore } from '@/lib/store/paycheckStore';
import { usePreferencesStore } from '@/lib/store/preferencesStore';
import { DISPLAY_INFLATION_ASSUMPTION } from '@/lib/utils/displayDollars';
import AccountsStep from './AccountsStep';
import OrderStep from './OrderStep';
import PayStep from './PayStep';
import PlanStep from './PlanStep';
import Settings from './Settings';
import SetupStep from './SetupStep';
import SpendingStep from './SpendingStep';
import TenYearStep from './TenYearStep';

const store = usePaycheckStore;

/** The line that stands in for steps 4 to 7 while an input rule fails. */
function fixLine(errors: Record<string, string>): string {
  if (NET_PAY.path in errors) return 'Set take-home at or below pay before tax to see the plan.';
  if (FUN_MONEY_MAX.path in errors) return 'Set fun at least at or below fun at most to see the plan.';
  return Object.values(errors)[0];
}

/**
 * The paycheck allocator as a flow of seven steps (the approved Round 7
 * artboard). Inputs live in the shared profile and every edit writes through
 * to it; the run store allocates on each change. Every figure and math line
 * comes from the engine's result and its trace through the formatter
 * (lib/calculators/paycheck/traceLines.ts); nothing here recomputes them.
 */
export default function PaycheckAllocator() {
  const { ready } = useCalculatorBootstrap(PAYCHECK_CALCULATOR, store);
  const { values, get, write } = useCalculatorValues();
  const results = store((s) => s.results);
  const inputs = store((s) => s.inputs);
  const errors = store((s) => s.errors);
  const stale = store((s) => s.stale);
  const showMath = usePreferencesStore((s) => s.showMath);
  const setShowMath = usePreferencesStore((s) => s.setShowMath);
  const dollarDisplay = useDollarDisplay(DISPLAY_INFLATION_ASSUMPTION, { basis: 'fixed' });
  const dollarMode = dollarDisplay.mode;

  useEffect(() => {
    if (ready) store.getState().submit(values);
  }, [ready, values]);

  const hasErrors = Object.keys(errors).length > 0;
  const valid = ready && results !== null && inputs !== null && !stale && !hasErrors;
  const view = useMemo(() => {
    if (!valid || !results || !inputs) return null;
    const { trace } = results;
    const rows = [...orderRows(results), ...noteRows(results)];
    const lines = resultLines(results);
    const display = { mode: dollarMode, inflationRate: DISPLAY_INFLATION_ASSUMPTION };
    return {
      results,
      inputs,
      takeHome: takeHomeLabel(trace),
      toPlace: toPlaceLabel(trace),
      payMath: payLines(trace) as MathLine[],
      spendingMath: spendingLines(trace) as MathLine[],
      rows,
      orderMath: orderMathLines(rows) as MathLine[],
      lines,
      left: leftText(trace),
      copyText: planText(lines, trace),
      planMath: planMathLines(lines, trace) as MathLine[],
      placed: placedLabel(trace),
      tenYear: tenYearRows(trace, display),
      difference: differenceText(trace, display),
      tenYearMath: tenYearLines(trace, display) as MathLine[],
    };
  }, [valid, results, inputs, dollarMode]);

  return (
    <CalculatorScope id="paycheck">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-title-sm font-bold tracking-[-0.03em] sm:text-title">{titleText(get)}</h1>
        <ShowMathToggle checked={showMath} onCheckedChange={setShowMath} />
      </div>
      <Settings get={get} write={write} dollarMode={dollarMode} onDollarMode={dollarDisplay.setMode} />

      <div className="max-w-[720px]">
        <Flow aria-label="Paycheck steps" pulse={results}>
          <PayStep
            get={get}
            write={write}
            error={errors[NET_PAY_AT_MOST_GROSS.checkOn]}
            mathLines={view?.payMath ?? null}
            showMath={showMath}
          />
          <FlowWire label={view?.takeHome} />
          <SpendingStep
            get={get}
            write={write}
            error={errors[FUN_MONEY_RANGE.checkOn]}
            mathLines={view?.spendingMath ?? null}
            showMath={showMath}
          />
          <FlowWire label={view?.toPlace} />
          <AccountsStep get={get} write={write} />
          {view ? (
            <>
              <FlowWire />
              <OrderStep rows={view.rows} mathLines={view.orderMath} showMath={showMath} />
              <FlowWire />
              <PlanStep lines={view.lines} left={view.left} copyText={view.copyText} mathLines={view.planMath} showMath={showMath} />
              {view.lines.length > 0 && (
                <>
                  <FlowWire label={view.placed} />
                  <TenYearStep rows={view.tenYear} difference={view.difference} mathLines={view.tenYearMath} showMath={showMath} />
                  <FlowWire />
                  <SetupStep result={view.results} inputs={view.inputs} />
                </>
              )}
            </>
          ) : (
            <li role="status" className="mt-6 text-row">
              {ready && hasErrors ? fixLine(errors) : <span className="sr-only">Loading results</span>}
            </li>
          )}
        </Flow>
      </div>
    </CalculatorScope>
  );
}
