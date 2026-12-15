/**
 * Preferences store: the shared dollar display mode and the Show math
 * switch, persisted under 'bufo-preferences'. jsdom provides localStorage, so persist hydrates when
 * the module loads; the rehydration tests seed storage and call
 * persist.rehydrate().
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PREFERENCES_STORAGE_KEY, usePreferencesStore } from '@/lib/store/preferencesStore';

const store = usePreferencesStore;

function seed(state: unknown, version = 1): void {
  window.localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify({ state, version }));
}

beforeEach(() => {
  store.getState().setDisplayMode('today');
  store.getState().setShowMath(false);
  store.getState().setMotion(true);
  store.setState({ guide: {} });
  window.localStorage.clear();
});

describe('preferences store', () => {
  it("uses the key bufo-preferences and starts in today's dollars", () => {
    expect(PREFERENCES_STORAGE_KEY).toBe('bufo-preferences');
    expect(store.persist.getOptions().name).toBe('bufo-preferences');
    expect(store.getInitialState().displayMode).toBe('today');
  });

  it('renders the hydration pass from the defaults, like the server', () => {
    expect(store.getState().hasHydrated).toBe(true);
    expect(store.getInitialState().hasHydrated).toBe(false);
  });

  it('starts with Show math off', () => {
    expect(store.getInitialState().showMath).toBe(false);
  });

  it('persists the display mode and Show math, nothing else', () => {
    store.getState().setDisplayMode('nominal');
    expect(JSON.parse(window.localStorage.getItem(PREFERENCES_STORAGE_KEY) ?? 'null')).toEqual({
      state: { displayMode: 'nominal', showMath: false, motion: true, guide: {} },
      version: 1,
    });
    store.getState().setShowMath(true);
    expect(JSON.parse(window.localStorage.getItem(PREFERENCES_STORAGE_KEY) ?? 'null')).toEqual({
      state: { displayMode: 'nominal', showMath: true, motion: true, guide: {} },
      version: 1,
    });
  });

  it('rehydrates a stored Show math', async () => {
    seed({ displayMode: 'today', showMath: true });
    await store.persist.rehydrate();
    expect(store.getState().showMath).toBe(true);
  });

  it('keeps Show math off when the stored value is not a boolean or is missing', async () => {
    seed({ displayMode: 'nominal', showMath: 'yes' });
    await store.persist.rehydrate();
    expect(store.getState().showMath).toBe(false);
    expect(store.getState().displayMode).toBe('nominal');
    seed({ displayMode: 'today' });
    await store.persist.rehydrate();
    expect(store.getState().showMath).toBe(false);
  });

  it('starts with motion on and persists a pause', () => {
    expect(store.getInitialState().motion).toBe(true);
    store.getState().setMotion(false);
    expect(JSON.parse(window.localStorage.getItem(PREFERENCES_STORAGE_KEY) ?? 'null').state.motion).toBe(false);
  });

  it('rehydrates a stored pause, and keeps motion on for an old payload or a bad value', async () => {
    seed({ displayMode: 'today', showMath: false, motion: false });
    await store.persist.rehydrate();
    expect(store.getState().motion).toBe(false);
    store.getState().setMotion(true);
    seed({ displayMode: 'today', showMath: true });
    await store.persist.rehydrate();
    expect(store.getState().motion).toBe(true);
    expect(store.getState().showMath).toBe(true);
    seed({ displayMode: 'today', motion: 'off' });
    await store.persist.rehydrate();
    expect(store.getState().motion).toBe(true);
  });

  it('rehydrates a stored mode', async () => {
    seed({ displayMode: 'nominal' });
    await store.persist.rehydrate();
    expect(store.getState().displayMode).toBe('nominal');
  });

  it('keeps the current mode when the stored one is not a known mode', async () => {
    seed({ displayMode: 'real' });
    await store.persist.rehydrate();
    expect(store.getState().displayMode).toBe('today');
  });

  it('reads a payload stored under another version without an error', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    seed({ displayMode: 'nominal' }, 7);
    await store.persist.rehydrate();
    expect(store.getState().displayMode).toBe('nominal');
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it('persists each guided calculator\'s reveal state', () => {
    store.getState().setGuide('retirement', { reached: 2, open: 0 });
    store.getState().setGuide('retirement', { reached: 4, open: 1 });
    expect(JSON.parse(window.localStorage.getItem(PREFERENCES_STORAGE_KEY) ?? 'null').state.guide).toEqual({
      retirement: { reached: 4, open: 1 },
    });
  });

  it('rehydrates a stored guide and starts with none from an older payload', async () => {
    seed({ displayMode: 'today', showMath: false, motion: true, guide: { retirement: { reached: 3, open: 0 } } });
    await store.persist.rehydrate();
    expect(store.getState().guide).toEqual({ retirement: { reached: 3, open: 0 } });
    seed({ displayMode: 'today', showMath: false });
    await store.persist.rehydrate();
    expect(store.getState().guide).toEqual({});
  });

  it('drops a guide entry that is not two whole counts, or names no calculator', async () => {
    seed({
      guide: {
        retirement: { reached: 0, open: 0 },
        paycheck: { reached: 2, open: 1.5 },
        leverage: { reached: '2', open: 0 },
        portfolio: { reached: 2, open: 0 },
        other: { reached: 2, open: 0 },
      },
    });
    await store.persist.rehydrate();
    expect(store.getState().guide).toEqual({ portfolio: { reached: 2, open: 0 } });
    seed({ guide: 'all' });
    await store.persist.rehydrate();
    expect(store.getState().guide).toEqual({});
  });
});
