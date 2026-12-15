'use client';

import { useEffect, useRef, useState } from 'react';
import type { CalculatorDefinition } from '@/lib/calculators/types';
import type { CalculatorStore } from '@/lib/store/createCalculatorStore';
import { withDerivedValues } from '@/lib/profile/derived';
import { useProfileStore } from '@/lib/store/profileStore';

export interface CalculatorBootstrap {
  /** True once the steps below have run; the page shows results only from then on. */
  ready: boolean;
}

const NOT_READY: CalculatorBootstrap = { ready: false };

/**
 * Mount order, profile > defaults (docs/rebuild-plan.md section 0.1 item 3).
 * Until the profile store has hydrated the page renders from the default
 * profile and nothing runs. Then, once per mount (a ref guards against the
 * StrictMode double effect):
 *
 * 1. Strip the query and the hash with history.replaceState, unread: the
 *    page always shows the visitor's own profile, never values from the
 *    address bar.
 * 2. Submit the profile to the run store immediately (no debounce).
 * 3. Report ready.
 *
 * window is read only inside the effect, so server and hydration renders
 * agree.
 */
export function useCalculatorBootstrap<E, R>(
  def: CalculatorDefinition<E, R>,
  store: CalculatorStore<E, R>
): CalculatorBootstrap {
  const hasHydrated = useProfileStore((state) => state.hasHydrated);
  const [bootstrap, setBootstrap] = useState<CalculatorBootstrap>(NOT_READY);
  const started = useRef(false);

  useEffect(() => {
    if (!hasHydrated || started.current) return;
    started.current = true;

    const { pathname, search, hash } = window.location;
    if (search !== '' || hash !== '') window.history.replaceState(null, '', pathname);

    store.getState().submit(withDerivedValues(useProfileStore.getState().profile), { immediate: true });
    setBootstrap({ ready: true });
  }, [hasHydrated, def, store]);

  return bootstrap;
}
