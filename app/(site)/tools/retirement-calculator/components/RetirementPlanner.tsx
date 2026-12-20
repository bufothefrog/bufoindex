'use client';

import React, { useEffect, useMemo } from 'react';
import { Flow, FlowAdd, FlowWire, type MathLine } from '@/components/flow';
import CalculatorScope from '@/components/calculators/shared/CalculatorScope';
import { useCalculatorBootstrap } from '@/components/calculators/shared/useCalculatorBootstrap';
import { useCalculatorValues } from '@/components/calculators/shared/useCalculatorValues';
import { useEmptyStart } from '@/components/calculators/shared/useEmptyStart';
import { useGuide } from '@/components/calculators/shared/useGuide';
import { useDollarDisplay } from '@/components/shared/useDollarDisplay';
import { RETIREMENT_CALCULATOR } from '@/lib/calculators/retirement/definition';
import { INCLUDE_SOCIAL_SECURITY, LIFE_EXPECTANCY } from '@/lib/calculators/retirement/fields';
import { fixLine, titleText } from '@/lib/calculators/retirement/pageText';
import {
  atRetirementLines,
  chartLabel,
  chartPoints,
  drawRateLines,
  drawRateText,
  gapLabel,
  healthcareLabel,
  keyPoints,
  monthlyLabel,
  needHaveBars,
  otherIncomeLines,
  planWireLabel,
  resultHeadline,
  resultLines,
  retirementLines,
  saveMoreOptions,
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
import { retirementRunner, useRetirementStore } from '@/lib/store/retirementStore';
import { DISPLAY_INFLATION_ASSUMPTION } from '@/lib/utils/displayDollars';
import AboutStep from './AboutStep';
import AssumptionsStep from './AssumptionsStep';
import AtRetirementStep from './AtRetirementStep';
import GoalStep from './GoalStep';
import HaveStep from './HaveStep';
import OtherIncomeStep from './OtherIncomeStep';
import ResultStep from './ResultStep';
import SaveMoreStep from './SaveMoreStep';
import YearStep from './YearStep';

const store = useRetirementStore;

/** Four main stages (the answer is stages 4 and 5 together), then three what-ifs. */
const SHAPE = { stages: 4, extras: 3 };
const ANSWER = 3;
/** What you have, counted as guide.reached counts it. */
const HAVE_STAGE = 3;
const KEEP_SAVING = { keepMonthlySaving: true };
const SOCIAL_SECURITY_WHAT_IF = 'Social Security and healthcare';
const WHAT_IFS = ['Year by year', 'Save more or less', SOCIAL_SECURITY_WHAT_IF] as const;

/**
 * The retirement calculator as a guided flow: Goal, About you and What you
 * have, each revealed by the Next of the one above, then the answer, then
 * the what-ifs opened one at a time by the "+ name" button under the last;
 * Assumptions sits off the flow below it.
 * How far a visitor got is kept in the preferences store (useGuide).
 * Inputs live in the shared profile and every edit writes through to it; the
 * run store runs the Monte Carlo batch in a worker. Every figure and math
 * line comes from the engine's trace through the formatter
 * (lib/calculators/retirement/traceLines.ts); nothing here recomputes them.
 */
export default function RetirementPlanner() {
  const { ready } = useCalculatorBootstrap(RETIREMENT_CALCULATOR, store);
  const { values, get, write } = useCalculatorValues();
  const results = store((s) => s.results);
  const inputs = store((s) => s.inputs);
  const errors = store((s) => s.errors);
  const stale = store((s) => s.stale);
  const pending = store((s) => s.pending);
  const dollarDisplay = useDollarDisplay(DISPLAY_INFLATION_ASSUMPTION);
  const mode = dollarDisplay.mode;
  const guide = useGuide('retirement', SHAPE);
  // About you's Each month was answered above it, so the cleared contributions do not move it.
  const emptyStart = useEmptyStart(guide, HAVE_STAGE, KEEP_SAVING);

  // Starts the worker on mount, so the first run does not wait for it to load.
  useEffect(() => retirementRunner.prewarm(), []);

  useEffect(() => {
    if (ready) store.getState().submit(values);
  }, [ready, values]);

  const hasErrors = Object.keys(errors).length > 0;
  const valid = ready && results !== null && inputs !== null && !stale && !hasErrors;
  const view = useMemo(() => {
    if (!valid || !results) return null;
    const { trace } = results;
    const scenarios = scenarioRows(trace, mode);
    const result = resultLines(trace, mode) as MathLine[];
    return {
      trace,
      titles: titles(trace),
      today: todayLabel(trace),
      monthly: monthlyLabel(trace),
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
      points: chartPoints(trace, mode),
      keyPoints: keyPoints(trace, mode),
      chartLabel: chartLabel(trace, mode),
      yearMath: yearLines(trace, mode) as MathLine[],
      yearRows: yearRows(trace, mode),
      saveMore: saveMoreOptions(trace, mode),
    };
  }, [valid, results, mode]);

  const { reached, open } = guide;
  // A stage's place over main then optional stages; the one just revealed fades in and takes focus.
  const stage = (place: number) => {
    const fresh = guide.fresh === place;
    return { appear: fresh, focusOnMount: fresh && guide.focusPending, onFocused: guide.focused };
  };
  const wireIn = (place: number) => (guide.fresh === place ? 'panel-open' : undefined);
  const next = (place: number) => (reached === place + 1 ? guide.advance : undefined);
  const planError = errors[LIFE_EXPECTANCY.path];
  // Adding the Social Security what-if is how a visitor puts Social Security into the plan.
  const addWhatIf = () => {
    if (WHAT_IFS[open] === SOCIAL_SECURITY_WHAT_IF) write([{ path: INCLUDE_SOCIAL_SECURITY.path, value: true }]);
    guide.advance();
  };

  const yearStep = (
    <YearStep
      key="years"
      {...stage(ANSWER + 1)}
      get={get}
      write={write}
      planError={planError}
      run={
        view && {
          points: view.points,
          keyPoints: view.keyPoints,
          retirementAge: view.trace.retirementAge,
          chartLabel: view.chartLabel,
          mathLines: view.yearMath,
          rows: view.yearRows,
        }
      }
    />
  );
  const whatIfs = view
    ? [
        yearStep,
        <SaveMoreStep key="more" {...stage(ANSWER + 2)} write={write} options={view.saveMore} />,
        <OtherIncomeStep
          key="other"
          {...stage(ANSWER + 3)}
          get={get}
          write={write}
          chips={view.chips}
          socialSecurityText={view.socialSecurity}
          healthcareText={view.healthcare}
          mathLines={view.otherIncomeMath}
        />,
      ]
    : [];

  return (
    <CalculatorScope id="retirement">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-title-sm font-bold tracking-[-0.03em] sm:text-title">{titleText(get)}</h1>
      </div>

      <div className="max-w-[720px]">
        <Flow aria-label="Retirement steps">
          <GoalStep
            {...stage(0)}
            get={get}
            write={write}
            error={errors[RETIREMENT_AGE.path] ?? (open > 0 ? undefined : planError)}
            mathLines={view?.retirementMath ?? null}
            onNext={next(0)}
          />
          {reached > 1 && (
            <>
              <FlowWire label={view?.years} className={wireIn(1)} />
              <AboutStep {...stage(1)} get={get} write={write} mathLines={view?.todayMath ?? null} onNext={next(1)} />
            </>
          )}
          {reached > 2 && (
            <>
              <FlowWire label={view?.monthly} className={wireIn(2)} />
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
          {reached > ANSWER && (
            <>
              <FlowWire label={view?.today} className={wireIn(ANSWER)} />
              {view ? (
                <>
                  <AtRetirementStep
                    {...stage(ANSWER)}
                    title={view.titles.atRetirement}
                    bars={view.bars}
                    drawRate={view.drawRate}
                    drawRateLines={view.drawRateMath}
                    mathLines={view.atRetirementMath}
                  />
                  <FlowWire label={view.gap} className={wireIn(ANSWER)} />
                  <ResultStep
                    appear={guide.fresh === ANSWER}
                    title={view.titles.result}
                    headline={view.headline}
                    scenarios={view.scenarios}
                    headlineLines={view.resultPeek}
                    mathLines={view.resultMath}
                    updating={pending}
                  />
                  {whatIfs.slice(0, open).map((step, i) => (
                    <React.Fragment key={step.key}>
                      <FlowWire label={i === 0 ? view.planWire : undefined} className={wireIn(ANSWER + 1 + i)} />
                      {step}
                    </React.Fragment>
                  ))}
                  {open < SHAPE.extras && (
                    <>
                      <FlowWire label={open === 0 ? view.planWire : undefined} className={wireIn(ANSWER + open)} />
                      <FlowAdd name={WHAT_IFS[open]} onClick={addWhatIf} appear={guide.fresh === ANSWER + open} />
                    </>
                  )}
                </>
              ) : (
                <>
                  <li role="status" className="mt-6 text-row text-muted-foreground">
                    {ready && hasErrors ? fixLine(errors) : ready ? 'Running the plan' : <span className="sr-only">Loading results</span>}
                  </li>
                  {/* The plan-to chips stay reachable, so the rule it broke can be fixed where it was broken. */}
                  {open > 0 && planError && (
                    <>
                      <FlowWire />
                      {yearStep}
                    </>
                  )}
                </>
              )}
            </>
          )}
        </Flow>
        {/* Off the flow: settings, not a step of the answer. It stays while a rule hides the answer. */}
        {reached > ANSWER && (
          <div className="mt-12 space-y-3">
            <AssumptionsStep get={get} write={write} dollarMode={mode} onDollarMode={dollarDisplay.setMode} />
          </div>
        )}
      </div>
    </CalculatorScope>
  );
}
