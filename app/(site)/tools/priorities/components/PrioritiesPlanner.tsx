'use client';

import React, { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { Flow, FlowWire } from '@/components/flow';
import { useCalculatorValues } from '@/components/calculators/shared/useCalculatorValues';
import { useGuide } from '@/components/calculators/shared/useGuide';
import { calculatePriorities } from '@/lib/calculations/priorities';
import { RETIREMENT_CALCULATOR } from '@/lib/calculators/retirement/definition';
import { prepareRun } from '@/lib/calculators/runtime';
import { prioritiesInputs, seedValues, valuesError, type PrioritiesValues } from '@/lib/calculators/priorities/inputs';
import { choreRows, leverRows, savingWire, startHere, todoWire } from '@/lib/calculators/priorities/traceLines';
import AboutStep from './AboutStep';
import AssumptionsAside from './AssumptionsAside';
import CanWaitStep from './CanWaitStep';
import LeversStep from './LeversStep';
import SafetyStep from './SafetyStep';
import OutsideStep from './OutsideStep';
import SavingStep from './SavingStep';
import StartStep from './StartStep';

/** Four input stages, then the answer (In order, Start here, Can wait). */
const SHAPE = { stages: 5, extras: 0 };
const ANSWER = 4;

/**
 * Priorities as a guided flow: About you, Your 401(k), IRA and taxable and Safety net, each
 * revealed by the Next of the one above, then the answer. A prototype: its
 * answers start from the shared profile and stay on this page; nothing is
 * written back. Every figure and math line comes from the engine's trace
 * (lib/calculations/priorities.ts) through lib/calculators/priorities/traceLines.ts.
 */
export default function PrioritiesPlanner() {
  const { values: profile, get } = useCalculatorValues();
  // Answers moved on this page lie over the profile's; the rest follow the saved profile once it loads.
  const [moved, setMoved] = useState<Partial<PrioritiesValues>>({});
  const answers = useMemo(() => ({ ...seedValues(get), ...moved }), [get, moved]);
  const guide = useGuide('priorities', SHAPE);

  const set = useCallback((patch: Partial<PrioritiesValues>) => setMoved((current) => ({ ...current, ...patch })), []);

  // The retirement reruns take a moment; sliders stay live and the answer catches up.
  const deferred = useDeferredValue(answers);
  const updating = deferred !== answers;
  const base = useMemo(() => prepareRun(RETIREMENT_CALCULATOR, profile).inputs, [profile]);
  const error = valuesError(deferred);
  const wire = useMemo(() => savingWire(prioritiesInputs(get, base, answers)), [get, base, answers]);
  const view = useMemo(() => {
    if (error || guide.reached <= ANSWER) return null;
    const trace = calculatePriorities(prioritiesInputs(get, base, deferred));
    return {
      levers: leverRows(trace),
      start: startHere(trace),
      chores: choreRows(trace),
      todo: todoWire(trace),
    };
  }, [error, guide.reached, get, base, deferred]);

  const { reached } = guide;
  const stage = (place: number) => {
    const fresh = guide.fresh === place;
    return { appear: fresh, focusOnMount: fresh && guide.focusPending, onFocused: guide.focused };
  };
  const wireIn = (place: number) => (guide.fresh === place ? 'panel-open' : undefined);
  const next = (place: number) => (reached === place + 1 ? guide.advance : undefined);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-title-sm font-bold tracking-[-0.03em] sm:text-title">What to work on</h1>
      </div>
      <div className="max-w-[720px]">
        <Flow aria-label="Priorities steps">
          <AboutStep {...stage(0)} values={answers} set={set} onNext={next(0)} />
          {reached > 1 && (
            <>
              <FlowWire className={wireIn(1)} />
              <SavingStep {...stage(1)} values={answers} set={set} onNext={next(1)} />
            </>
          )}
          {reached > 2 && (
            <>
              <FlowWire className={wireIn(2)} />
              <OutsideStep {...stage(2)} values={answers} set={set} onNext={next(2)} />
            </>
          )}
          {reached > 3 && (
            <>
              <FlowWire label={wire} className={wireIn(3)} />
              <SafetyStep {...stage(3)} values={answers} set={set} onNext={next(3)} />
            </>
          )}
          {reached > ANSWER && (
            <>
              <FlowWire label={view?.todo} className={wireIn(ANSWER)} />
              {view ? (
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
            <AssumptionsAside values={answers} set={set} />
          </div>
        )}
      </div>
    </div>
  );
}
