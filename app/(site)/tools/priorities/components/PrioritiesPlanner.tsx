'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Flow, FlowWire } from '@/components/flow';
import { useCalculatorValues } from '@/components/calculators/shared/useCalculatorValues';
import { useEmptyStart } from '@/components/calculators/shared/useEmptyStart';
import { useGuide } from '@/components/calculators/shared/useGuide';
import type { PrioritiesTrace } from '@/lib/calculations/priorities';
import { RETIREMENT_CALCULATOR } from '@/lib/calculators/retirement/definition';
import { prepareRun } from '@/lib/calculators/runtime';
import { prioritiesInputs, readLocks, readValues, valuesError } from '@/lib/calculators/priorities/inputs';
import { choreRows, leverRows, savingWire, startHere, todoWire } from '@/lib/calculators/priorities/traceLines';
import { DEFAULT_ON_TRACK_AT } from '@/lib/constants/priorities';
import { prioritiesRunner } from '@/lib/store/prioritiesRunner';
import AboutStep from './AboutStep';
import AssumptionsAside from './AssumptionsAside';
import CanWaitStep from './CanWaitStep';
import IraStep from './IraStep';
import LeversStep from './LeversStep';
import Plan401kStep from './Plan401kStep';
import SafetyStep from './SafetyStep';
import StartStep from './StartStep';
import TaxableStep from './TaxableStep';

/** Five input stages, then the answer (In order, Start here, Can wait). */
const SHAPE = { stages: 6, extras: 0 };
const ANSWER = 5;
/** Your 401(k), the first account stage, counted as guide.reached counts it. */
const ACCOUNTS_STAGE = 2;
const DEBOUNCE_MS = 300;

/**
 * Priorities as a guided flow: About you, Your 401(k), IRA, Taxable and
 * Safety net, each revealed by the Next of the one above, then the answer.
 * Every answer writes through to the shared profile, so the other
 * calculators see it; only the on-track share is this page's own. Every
 * figure comes from the engine's trace through traceLines.ts.
 */
export default function PrioritiesPlanner() {
  const { values: profile, get, write } = useCalculatorValues();
  const [onTrackAt, setOnTrackAt] = useState(DEFAULT_ON_TRACK_AT);
  const guide = useGuide('priorities', SHAPE);
  useEmptyStart(guide, ACCOUNTS_STAGE);

  const values = useMemo(() => readValues(get), [get]);
  const locks = useMemo(() => readLocks(get), [get]);
  const base = useMemo(() => prepareRun(RETIREMENT_CALCULATOR, profile).inputs, [profile]);
  const inputs = useMemo(() => prioritiesInputs(get, base, values, onTrackAt), [get, base, values, onTrackAt]);
  const error = valuesError(values);
  const wire = savingWire(inputs);

  const { reached } = guide;
  const wanted = !error && reached > ANSWER;
  // The answer for the inputs it was run on; a result for older inputs still shows while the next one runs.
  const [run, setRun] = useState<{ for: typeof inputs; trace: PrioritiesTrace } | null>(null);
  useEffect(() => {
    if (!wanted) return;
    let live = true;
    const timer = setTimeout(() => {
      prioritiesRunner(inputs).then(
        (trace) => live && setRun({ for: inputs, trace }),
        () => undefined
      );
    }, DEBOUNCE_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [wanted, inputs]);
  const updating = wanted && run?.for !== inputs;
  const view = useMemo(
    () => (run ? { levers: leverRows(run.trace), start: startHere(run.trace), chores: choreRows(run.trace), todo: todoWire(run.trace) } : null),
    [run]
  );

  const stage = (place: number) => {
    const fresh = guide.fresh === place;
    return { appear: fresh, focusOnMount: fresh && guide.focusPending, onFocused: guide.focused };
  };
  const wireIn = (place: number) => (guide.fresh === place ? 'panel-open' : undefined);
  const next = (place: number) => (reached === place + 1 ? guide.advance : undefined);
  const common = { values, locks, get, write };

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-title-sm font-bold tracking-[-0.03em] sm:text-title">What to work on</h1>
      </div>
      <div className="max-w-[720px]">
        <Flow aria-label="Priorities steps">
          <AboutStep {...stage(0)} {...common} onNext={next(0)} />
          {reached > 1 && (
            <>
              <FlowWire className={wireIn(1)} />
              <Plan401kStep {...stage(1)} {...common} onNext={next(1)} />
            </>
          )}
          {reached > 2 && (
            <>
              <FlowWire className={wireIn(2)} />
              <IraStep {...stage(2)} {...common} onNext={next(2)} />
            </>
          )}
          {reached > 3 && (
            <>
              <FlowWire className={wireIn(3)} />
              <TaxableStep {...stage(3)} {...common} onNext={next(3)} />
            </>
          )}
          {reached > 4 && (
            <>
              <FlowWire label={wire} className={wireIn(4)} />
              <SafetyStep {...stage(4)} {...common} onNext={next(4)} />
            </>
          )}
          {reached > ANSWER && (
            <>
              <FlowWire label={error ? undefined : view?.todo} className={wireIn(ANSWER)} />
              {!error && view ? (
                <>
                  <LeversStep {...stage(ANSWER)} rows={view.levers} />
                  <FlowWire className={wireIn(ANSWER)} />
                  <StartStep appear={guide.fresh === ANSWER} start={view.start} updating={updating} />
                  <FlowWire className={wireIn(ANSWER)} />
                  <CanWaitStep appear={guide.fresh === ANSWER} rows={view.chores} />
                </>
              ) : (
                <li role="status" className="mt-6 text-row text-muted-foreground">
                  {error ?? 'Working it out'}
                </li>
              )}
            </>
          )}
        </Flow>
        {reached > ANSWER && (
          <div className="mt-12 space-y-3">
            <AssumptionsAside onTrackAt={onTrackAt} setOnTrackAt={setOnTrackAt} values={values} locks={locks} get={get} write={write} />
          </div>
        )}
      </div>
    </div>
  );
}
