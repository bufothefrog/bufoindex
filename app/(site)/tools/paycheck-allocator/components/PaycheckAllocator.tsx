'use client';

import React, { useEffect, useMemo } from 'react';
import { Flow, FlowAdd, FlowWire, type MathLine } from '@/components/flow';
import CalculatorScope from '@/components/calculators/shared/CalculatorScope';
import { useCalculatorBootstrap } from '@/components/calculators/shared/useCalculatorBootstrap';
import { useCalculatorValues } from '@/components/calculators/shared/useCalculatorValues';
import { useEmptyStart } from '@/components/calculators/shared/useEmptyStart';
import { useGuide } from '@/components/calculators/shared/useGuide';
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
  resultLines,
  spendingLines,
  takeHomeLabel,
  tenYearLines,
  tenYearRows,
  toPlaceLabel,
  toPlaceShortLabel,
} from '@/lib/calculators/paycheck/traceLines';
import { NET_PAY, NET_PAY_AT_MOST_GROSS } from '@/lib/fields/shared';
import { usePaycheckStore } from '@/lib/store/paycheckStore';
import { DISPLAY_INFLATION_ASSUMPTION } from '@/lib/utils/displayDollars';
import AssumptionsStep from './AssumptionsStep';
import HaveStep from './HaveStep';
import OrderStep from './OrderStep';
import PayStep from './PayStep';
import PlanStep from './PlanStep';
import SetupStep from './SetupStep';
import SpendingStep from './SpendingStep';
import TenYearStep from './TenYearStep';

const store = usePaycheckStore;

/** Four main stages (the answer is In order and Each paycheck together), then one what-if. */
const SHAPE = { stages: 4, extras: 1 };
const ANSWER = 3;
/** What you have, counted as guide.reached counts it. */
const HAVE_STAGE = 3;
const WHAT_IFS = ['In 10 years'] as const;

/** The line that stands in for the answer while an input rule fails. */
function fixLine(errors: Record<string, string>): string {
  if (NET_PAY.path in errors) return 'Set take-home at or below pay before tax to see the plan.';
  if (FUN_MONEY_MAX.path in errors) return 'Set fun at least at or below fun at most to see the plan.';
  return Object.values(errors)[0];
}

/**
 * The paycheck allocator as a guided flow: Your paycheck, Spending and What
 * you have, each revealed by the Next of the one above, then the answer (In
 * order and Each paycheck), then In 10 years opened by the "+ name" button
 * under it; Set it up at work and Assumptions sit off the flow below it.
 * How far a visitor got is kept in the preferences store (useGuide). Inputs live in the shared profile and every
 * edit writes through to it; the run store allocates on each change. Every
 * figure and math line comes from the engine's result and its trace through
 * the formatter (lib/calculators/paycheck/traceLines.ts); nothing here
 * recomputes them.
 */
export default function PaycheckAllocator() {
  const { ready } = useCalculatorBootstrap(PAYCHECK_CALCULATOR, store);
  const { values, get, write } = useCalculatorValues();
  const results = store((s) => s.results);
  const inputs = store((s) => s.inputs);
  const errors = store((s) => s.errors);
  const stale = store((s) => s.stale);
  const dollarDisplay = useDollarDisplay(DISPLAY_INFLATION_ASSUMPTION, { basis: 'fixed' });
  const dollarMode = dollarDisplay.mode;
  const guide = useGuide('paycheck', SHAPE);
  const emptyStart = useEmptyStart(guide, HAVE_STAGE);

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
      takeHome: takeHomeLabel(trace),
      toPlace: toPlaceLabel(trace),
      toPlaceShort: toPlaceShortLabel(trace),
      payMath: payLines(trace) as MathLine[],
      spendingMath: spendingLines(trace) as MathLine[],
      rows,
      orderMath: orderMathLines(rows) as MathLine[],
      lines,
      left: leftText(trace),
      planMath: planMathLines(lines, trace) as MathLine[],
      placed: placedLabel(trace),
      tenYear: tenYearRows(trace, display),
      difference: differenceText(trace, display),
      tenYearMath: tenYearLines(trace, display) as MathLine[],
    };
  }, [valid, results, inputs, dollarMode]);

  const { reached, open } = guide;
  // A stage's place over main then optional stages; the one just revealed fades in and takes focus.
  const stage = (place: number) => {
    const fresh = guide.fresh === place;
    return { appear: fresh, focusOnMount: fresh && guide.focusPending, onFocused: guide.focused };
  };
  const wireIn = (place: number) => (guide.fresh === place ? 'panel-open' : undefined);
  const next = (place: number) => (reached === place + 1 ? guide.advance : undefined);

  const whatIfs = view
    ? [
        <TenYearStep
          key="ten"
          {...stage(ANSWER + 1)}
          rows={view.tenYear}
          difference={view.difference}
          mathLines={view.tenYearMath}
        />,
      ]
    : [];

  return (
    <CalculatorScope id="paycheck">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-title-sm font-bold tracking-[-0.03em] sm:text-title">{titleText(get)}</h1>
      </div>

      <div className="max-w-[720px]">
        <Flow aria-label="Paycheck steps">
          <PayStep
            {...stage(0)}
            get={get}
            write={write}
            error={errors[NET_PAY_AT_MOST_GROSS.checkOn]}
            mathLines={view?.payMath ?? null}
            onNext={next(0)}
          />
          {reached > 1 && (
            <>
              <FlowWire label={view?.takeHome} className={wireIn(1)} />
              <SpendingStep
                {...stage(1)}
                get={get}
                write={write}
                error={errors[FUN_MONEY_RANGE.checkOn]}
                mathLines={view?.spendingMath ?? null}
                onNext={next(1)}
              />
            </>
          )}
          {reached > 2 && (
            <>
              <FlowWire label={view?.toPlace} className={wireIn(2)} />
              <HaveStep
                {...stage(2)}
                get={get}
                write={write}
                onNext={next(2)}
                asking={emptyStart.asking}
                onDone={emptyStart.finish}
              />
            </>
          )}
          {reached > ANSWER &&
            (view ? (
              <>
                <FlowWire label={view.toPlaceShort} className={wireIn(ANSWER)} />
                <OrderStep {...stage(ANSWER)} rows={view.rows} mathLines={view.orderMath} />
                <FlowWire className={wireIn(ANSWER)} />
                <PlanStep appear={guide.fresh === ANSWER} lines={view.lines} left={view.left} mathLines={view.planMath} />
                {whatIfs.slice(0, open).map((step, i) => (
                  <React.Fragment key={step.key}>
                    <FlowWire label={i === 0 ? view.placed : undefined} className={wireIn(ANSWER + 1 + i)} />
                    {step}
                  </React.Fragment>
                ))}
                {open < SHAPE.extras && (
                  <>
                    <FlowWire label={open === 0 ? view.placed : undefined} className={wireIn(ANSWER + open)} />
                    <FlowAdd name={WHAT_IFS[open]} onClick={guide.advance} appear={guide.fresh === ANSWER + open} />
                  </>
                )}
              </>
            ) : (
              <li role="status" className="mt-6 text-row text-muted-foreground">
                {ready && hasErrors ? fixLine(errors) : ready ? 'Running the plan' : <span className="sr-only">Loading results</span>}
              </li>
            ))}
        </Flow>
        {/* Off the flow: tools and settings, not steps of the answer. Assumptions stays while a rule hides the answer. */}
        {reached > ANSWER && (
          <div className="mt-12 space-y-3">
            {view && <SetupStep result={view.results} />}
            <AssumptionsStep get={get} write={write} dollarMode={dollarMode} onDollarMode={dollarDisplay.setMode} />
          </div>
        )}
      </div>
    </CalculatorScope>
  );
}
