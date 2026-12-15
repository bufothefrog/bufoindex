'use client';

import { useLayoutEffect, useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { DcaComparisonResult } from '@/lib/calculations/leverageComparison';
import type { RebalanceResultV2 } from '@/lib/calculations/portfolioRebalancing';
import type { RetirementResults } from '@/lib/calculations/retirement';
import type { TileRun } from '@/lib/calculators/home';
import { LEVERAGE_CALCULATOR } from '@/lib/calculators/leverage/definition';
import { PAYCHECK_CALCULATOR } from '@/lib/calculators/paycheck/definition';
import { PORTFOLIO_CALCULATOR } from '@/lib/calculators/portfolio/definition';
import { RETIREMENT_CALCULATOR } from '@/lib/calculators/retirement/definition';
import { prepareRun } from '@/lib/calculators/runtime';
import type { CalculatorDefinition } from '@/lib/calculators/types';
import { stableKey } from '@/lib/fields/binding';
import { makeGet } from '@/lib/fields/paths';
import type { FieldErrors, Get } from '@/lib/fields/types';
import { withDerivedValues } from '@/lib/profile/derived';
import type { FinancialProfile } from '@/lib/profile/types';
import type { CalculatorStore } from '@/lib/store/createCalculatorStore';
import { useLeverageStore } from '@/lib/store/leverageStore';
import { usePaycheckStore } from '@/lib/store/paycheckStore';
import { usePortfolioRebalancingStore } from '@/lib/store/portfolioRebalancingStore';
import { useProfileStore } from '@/lib/store/profileStore';
import { useRetirementStore } from '@/lib/store/retirementStore';
import type { AllocationResult } from '@/lib/types';

export interface HomeRuns {
  paycheck: TileRun<AllocationResult> | null;
  portfolio: TileRun<RebalanceResultV2> | null;
  leverage: TileRun<DcaComparisonResult> | null;
  retirement: TileRun<RetirementResults> | null;
  /** The visitor's profile with its derived leaves filled; null before hydration. */
  get: Get | null;
}

const NO_ERRORS: FieldErrors = {};

/** What the profile asks of one calculator: its validation errors and the memo key of its inputs. */
function expected<E, R>(def: CalculatorDefinition<E, R>, values: FinancialProfile): { errors: FieldErrors; key: string } {
  const { inputs, errors } = prepareRun(def, values);
  return { errors, key: stableKey(inputs) };
}

/**
 * One store's run for the profile as it is now: results count only when they
 * were made from these very inputs, so another profile's answer never shows.
 */
function useRun<E, R>(store: CalculatorStore<E, R>, want: { errors: FieldErrors; key: string } | null): TileRun<R> | null {
  const s = store(
    useShallow((state) => ({
      results: state.results,
      resultsKey: state.resultsKey,
      pending: state.pending,
      failed: 'calculation' in state.errors,
    }))
  );
  if (!want) return null;
  if (Object.keys(want.errors).length > 0) return { errors: want.errors, pending: false, results: null };
  const current = s.results !== null && s.resultsKey === want.key;
  if (!current && s.failed && !s.pending) return { errors: { calculation: 'failed' }, pending: false, results: null };
  return { errors: NO_ERRORS, pending: !current, results: current ? s.results : null };
}

/**
 * Submits the visitor's saved profile to the four run stores (the same ones
 * the calculator pages use, so a run already made for these inputs is
 * reused) and reports each run. Nothing runs before the profile hydrates.
 */
export function useHomeRuns(): HomeRuns {
  const hasHydrated = useProfileStore((s) => s.hasHydrated);
  const stored = useProfileStore((s) => s.profile);
  const values = useMemo(() => withDerivedValues(stored), [stored]);
  const want = useMemo(
    () =>
      hasHydrated
        ? {
            paycheck: expected(PAYCHECK_CALCULATOR, values),
            portfolio: expected(PORTFOLIO_CALCULATOR, values),
            leverage: expected(LEVERAGE_CALCULATOR, values),
            retirement: expected(RETIREMENT_CALCULATOR, values),
          }
        : null,
    [hasHydrated, values]
  );

  // A layout effect, so the in-thread runs land before the first paint.
  useLayoutEffect(() => {
    if (!hasHydrated) return;
    for (const store of [usePaycheckStore, usePortfolioRebalancingStore, useLeverageStore, useRetirementStore] as const) {
      store.getState().submit(values, { immediate: true });
    }
  }, [hasHydrated, values]);

  const get = useMemo(() => (hasHydrated ? makeGet(values) : null), [hasHydrated, values]);
  return {
    paycheck: useRun(usePaycheckStore, want?.paycheck ?? null),
    portfolio: useRun(usePortfolioRebalancingStore, want?.portfolio ?? null),
    leverage: useRun(useLeverageStore, want?.leverage ?? null),
    retirement: useRun(useRetirementStore, want?.retirement ?? null),
    get,
  };
}
