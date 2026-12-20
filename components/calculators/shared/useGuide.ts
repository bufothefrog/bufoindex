'use client';

import { useCallback, useEffect, useState } from 'react';
import { advanceGuide, readGuide, startGuide, type GuideShape, type GuideState } from '@/lib/calculators/guide';
import type { CalculatorId } from '@/lib/calculators/types';
import { isDefaultProfile } from '@/lib/profile/defaults';
import { usePreferencesStore } from '@/lib/store/preferencesStore';
import { useProfileStore } from '@/lib/store/profileStore';

export interface Guide extends GuideState {
  /** Reveals the next main stage, or opens the next optional one. */
  advance: () => void;
  /** The stage the last advance revealed, counted over main then optional stages from 0; null before any. */
  fresh: number | null;
  /** True until the fresh stage's title has taken focus. */
  focusPending: boolean;
  /** Call once the fresh stage's title has focus. */
  focused: () => void;
  /** True once both stores have hydrated and the visit's state is stored, so reached and open are this visitor's. */
  settled: boolean;
}

const FIRST: GuideState = { reached: 1, open: 0 };

/**
 * A guided calculator's reveal state, kept per calculator in the preferences
 * store. On a first visit with nothing stored it starts at the first stage,
 * unless the profile already holds the visitor's own answers: then it shows
 * everything. The server and the hydration pass render the first stage.
 */
export function useGuide(id: CalculatorId, shape: GuideShape): Guide {
  const profileHydrated = useProfileStore((s) => s.hasHydrated);
  const preferencesHydrated = usePreferencesStore((s) => s.hasHydrated);
  const stored = usePreferencesStore((s) => s.guide[id]);
  const setGuide = usePreferencesStore((s) => s.setGuide);
  const [fresh, setFresh] = useState<number | null>(null);
  const [focusPending, setFocusPending] = useState(false);
  const { stages, extras } = shape;

  useEffect(() => {
    if (!profileHydrated || !preferencesHydrated || readGuide(stored, { stages, extras })) return;
    const returning = !isDefaultProfile(useProfileStore.getState().profile);
    setGuide(id, startGuide(stored, returning, { stages, extras }));
  }, [profileHydrated, preferencesHydrated, stored, setGuide, id, stages, extras]);

  const read = readGuide(stored, shape);
  const state = read ?? FIRST;
  const settled = profileHydrated && preferencesHydrated && read !== null;
  const { reached, open } = state;
  const advance = useCallback(() => {
    const next = advanceGuide({ reached, open }, { stages, extras });
    if (next.reached === reached && next.open === open) return;
    setGuide(id, next);
    setFresh(next.reached - 1 + next.open);
    setFocusPending(true);
  }, [reached, open, stages, extras, setGuide, id]);
  const focused = useCallback(() => setFocusPending(false), []);

  return { reached, open, advance, fresh, focusPending, focused, settled };
}
