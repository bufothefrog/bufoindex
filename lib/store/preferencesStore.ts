/**
 * Site-wide display preferences (Zustand + persist, localStorage key
 * 'bufo-preferences', version 1): the dollar display mode shared by every
 * calculator (O15), and whether the flow pages show their
 * math (the Show math switch, off by default), and whether the wires move
 * (the footer's Pause motion control, on by default). Display only, never a
 * calculation input. `displayMode`, `showMath` and `motion` are persisted;
 * `hasHydrated` is runtime-only.
 *
 * Hydration and SSR follow the profile store: storage comes from
 * browserLocalStorage, so on the server (any Node version) persist runs
 * without storage, nothing hydrates and hasHydrated stays false. On the
 * client, zustand's React binding renders the hydration pass from
 * getInitialState() (the defaults, hasHydrated false), so server and first
 * client markup agree. The stored values appear on the next render.
 */

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { GuideState } from '@/lib/calculators/guide';
import type { CalculatorId } from '@/lib/calculators/types';
import { browserLocalStorage } from '@/lib/store/browserStorage';
import { DEFAULT_DOLLAR_DISPLAY_MODE, type DollarDisplayMode } from '@/lib/utils/displayDollars';

export interface PreferencesState {
  displayMode: DollarDisplayMode;
  /** The Show math switch: every step prints its math under it. */
  showMath: boolean;
  /** False once the visitor pauses motion: the wires then stand still. */
  motion: boolean;
  /** Per calculator, the stages revealed so far; absent until the first visit decides it. */
  guide: Partial<Record<CalculatorId, GuideState>>;
  /** False during SSR and the hydration render; true once storage is read. */
  hasHydrated: boolean;
  setDisplayMode: (mode: DollarDisplayMode) => void;
  setShowMath: (on: boolean) => void;
  setMotion: (on: boolean) => void;
  setGuide: (id: CalculatorId, state: GuideState) => void;
}

type PersistedPreferences = Pick<PreferencesState, 'displayMode' | 'showMath' | 'motion' | 'guide'>;

export const PREFERENCES_STORAGE_KEY = 'bufo-preferences';
const PREFERENCES_VERSION = 1;

function isDisplayMode(value: unknown): value is DollarDisplayMode {
  return value === 'today' || value === 'nominal';
}

const CALCULATOR_KEYS: readonly CalculatorId[] = ['paycheck', 'portfolio', 'leverage', 'retirement'];

const isCount = (value: unknown, min: number): value is number => typeof value === 'number' && Number.isInteger(value) && value >= min;

/** The stored guide states that hold two whole counts; anything else is dropped (each page clamps to its own shape). */
function readGuides(value: unknown): PreferencesState['guide'] {
  if (typeof value !== 'object' || value === null) return {};
  const guides: PreferencesState['guide'] = {};
  for (const id of CALCULATOR_KEYS) {
    const entry = (value as Record<string, unknown>)[id] as { reached?: unknown; open?: unknown } | undefined;
    if (entry && isCount(entry.reached, 1) && isCount(entry.open, 0)) guides[id] = { reached: entry.reached, open: entry.open };
  }
  return guides;
}

// Assigned inside the store creator so the rehydration callback can flip
// hasHydrated during the synchronous hydration that runs before
// `usePreferencesStore` itself is initialized.
let markHydrated: () => void = () => {};

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => {
      markHydrated = () => set({ hasHydrated: true });
      return {
        displayMode: DEFAULT_DOLLAR_DISPLAY_MODE,
        showMath: false,
        motion: true,
        guide: {},
        hasHydrated: false,
        setDisplayMode: (mode) => set({ displayMode: mode }),
        setShowMath: (on) => set({ showMath: on }),
        setMotion: (on) => set({ motion: on }),
        setGuide: (id, state) => set((current) => ({ guide: { ...current.guide, [id]: state } })),
      };
    },
    {
      name: PREFERENCES_STORAGE_KEY,
      version: PREFERENCES_VERSION,
      storage: createJSONStorage(browserLocalStorage),
      partialize: (state): PersistedPreferences => ({
        displayMode: state.displayMode,
        showMath: state.showMath,
        motion: state.motion,
        guide: state.guide,
      }),
      // Any other version passes through to merge, which keeps only valid values.
      migrate: (persisted) => persisted as PersistedPreferences,
      // Stored data is untrusted: anything but a known mode, or a boolean, keeps the default.
      merge: (persisted, current) => {
        const stored = persisted as { displayMode?: unknown; showMath?: unknown; motion?: unknown; guide?: unknown } | undefined;
        const mode = stored?.displayMode;
        const showMath = stored?.showMath;
        const motion = stored?.motion;
        return {
          ...current,
          displayMode: isDisplayMode(mode) ? mode : current.displayMode,
          showMath: typeof showMath === 'boolean' ? showMath : current.showMath,
          motion: typeof motion === 'boolean' ? motion : current.motion,
          guide: readGuides(stored?.guide),
        };
      },
      onRehydrateStorage: () => () => {
        markHydrated();
      },
    }
  )
);
