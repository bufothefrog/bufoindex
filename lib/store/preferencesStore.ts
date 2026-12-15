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
import { browserLocalStorage } from '@/lib/store/browserStorage';
import { DEFAULT_DOLLAR_DISPLAY_MODE, type DollarDisplayMode } from '@/lib/utils/displayDollars';

export interface PreferencesState {
  displayMode: DollarDisplayMode;
  /** The Show math switch: every step prints its math under it. */
  showMath: boolean;
  /** False once the visitor pauses motion: the wires then stand still. */
  motion: boolean;
  /** False during SSR and the hydration render; true once storage is read. */
  hasHydrated: boolean;
  setDisplayMode: (mode: DollarDisplayMode) => void;
  setShowMath: (on: boolean) => void;
  setMotion: (on: boolean) => void;
}

type PersistedPreferences = Pick<PreferencesState, 'displayMode' | 'showMath' | 'motion'>;

export const PREFERENCES_STORAGE_KEY = 'bufo-preferences';
const PREFERENCES_VERSION = 1;

function isDisplayMode(value: unknown): value is DollarDisplayMode {
  return value === 'today' || value === 'nominal';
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
        hasHydrated: false,
        setDisplayMode: (mode) => set({ displayMode: mode }),
        setShowMath: (on) => set({ showMath: on }),
        setMotion: (on) => set({ motion: on }),
      };
    },
    {
      name: PREFERENCES_STORAGE_KEY,
      version: PREFERENCES_VERSION,
      storage: createJSONStorage(browserLocalStorage),
      partialize: (state): PersistedPreferences => ({ displayMode: state.displayMode, showMath: state.showMath, motion: state.motion }),
      // Any other version passes through to merge, which keeps only valid values.
      migrate: (persisted) => persisted as PersistedPreferences,
      // Stored data is untrusted: anything but a known mode, or a boolean, keeps the default.
      merge: (persisted, current) => {
        const stored = persisted as { displayMode?: unknown; showMath?: unknown; motion?: unknown } | undefined;
        const mode = stored?.displayMode;
        const showMath = stored?.showMath;
        const motion = stored?.motion;
        return {
          ...current,
          displayMode: isDisplayMode(mode) ? mode : current.displayMode,
          showMath: typeof showMath === 'boolean' ? showMath : current.showMath,
          motion: typeof motion === 'boolean' ? motion : current.motion,
        };
      },
      onRehydrateStorage: () => () => {
        markHydrated();
      },
    }
  )
);
