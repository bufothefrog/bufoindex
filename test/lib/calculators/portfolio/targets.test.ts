/**
 * The rebalancer page's target mix: which classes get a slider, and the
 * writes a preset chip or a slider makes (a slider on a preset switches to
 * Custom from the preset's weights, so only the moved class changes).
 */

import { describe, expect, it } from 'vitest';
import { classTargetsFor } from '@/lib/calculators/portfolio/bindings';
import {
  TARGET_PRESET_CHIPS,
  addClassWrites,
  addCustomClassWrites,
  addableClasses,
  presetWrites,
  removeClassWrites,
  targetMixOf,
  targetSliders,
  targetWrites,
} from '@/lib/calculators/portfolio/targets';
import { makeGet } from '@/lib/fields/paths';
import type { Write } from '@/lib/fields/types';
import { applyProfileWrites, getDefaultFinancialProfile } from '@/lib/profile/defaults';
import { rebalancerExampleWrites } from '@/test/factories/rebalancer-example';

const getWith = (writes: Write[]) => {
  const profile = applyProfileWrites(getDefaultFinancialProfile(), writes).profile;
  return makeGet({ ...profile, provided: [...profile.provided, 'portfolio.accounts'] });
};

describe('target mix', () => {
  it('offers the four presets with short labels', () => {
    expect(TARGET_PRESET_CHIPS.map((c) => [c.value, c.label])).toEqual([
      ['100-0', '100% stocks'],
      ['80-20', '80 / 20'],
      ['60-40', '60 / 40'],
      ['custom', 'Custom'],
    ]);
  });

  it('reads the mix in effect, 80 / 20 for an unknown value', () => {
    expect(targetMixOf(getWith([]))).toBe('80-20');
    expect(targetMixOf(getWith(rebalancerExampleWrites()))).toBe('custom');
    expect(targetMixOf(() => 'bogus')).toBe('80-20');
  });

  it('gives the example one slider per targeted class', () => {
    expect(targetSliders(getWith(rebalancerExampleWrites()))).toEqual([
      { assetClass: 'us-stock', label: 'US stocks', fraction: 0.55, removable: false },
      { assetClass: 'intl-stock', label: 'Intl stocks', fraction: 0.2, removable: false },
      { assetClass: 'bonds', label: 'Bonds', fraction: 0.2, removable: false },
      { assetClass: 'reits', label: 'REITs', fraction: 0.05, removable: false },
    ]);
  });

  it('on a preset, leaves out a class at 0% that nothing holds, and keeps a held one', () => {
    // The default profile: 80 / 20 (cash 0%), the brokerage holds VTI, VXUS and BND.
    expect(targetSliders(getWith([])).map((s) => [s.assetClass, s.fraction])).toEqual([
      ['us-stock', 0.6],
      ['intl-stock', 0.2],
      ['bonds', 0.2],
    ]);
    // 100% stocks: bonds at 0% but still held (BND, 0 shares).
    expect(targetSliders(getWith([{ path: 'investing.targetMix', value: '100-0' }])).map((s) => [s.assetClass, s.fraction])).toEqual([
      ['us-stock', 0.75],
      ['intl-stock', 0.25],
      ['bonds', 0],
    ]);
  });

  it('on Custom, keeps a class set to 0%', () => {
    const get = getWith([
      ...rebalancerExampleWrites(),
      {
        path: 'portfolio.classTargets',
        value: [
          { accountId: null, assetClass: 'us-stock', target: 1 },
          { accountId: null, assetClass: 'cash', target: 0 },
        ],
      },
    ]);
    expect(targetSliders(get).map((s) => s.assetClass)).toEqual(['us-stock', 'intl-stock', 'bonds', 'reits', 'cash']);
  });

  it('writes a preset, and Custom from the preset in use', () => {
    const get = getWith([]);
    expect(presetWrites(get, '60-40')).toEqual([{ path: 'investing.targetMix', value: '60-40' }]);
    const custom = presetWrites(get, 'custom');
    expect(custom[0]).toEqual({ path: 'investing.targetMix', value: 'custom' });
    expect(custom[1].path).toBe('portfolio.classTargets');
  });

  it('moves one slider on Custom', () => {
    const get = getWith(rebalancerExampleWrites());
    const writes = targetWrites(get, 'us-stock', 0.6);
    expect(writes).toHaveLength(1);
    expect(writes[0].path).toBe('portfolio.classTargets');
    expect((writes[0].value as { assetClass: string; target: number }[]).map((t) => [t.assetClass, t.target])).toEqual([
      ['us-stock', 0.6],
      ['intl-stock', 0.2],
      ['bonds', 0.2],
      ['reits', 0.05],
    ]);
  });

  it('moves one slider on a preset by switching to Custom from its weights', () => {
    const get = getWith([]);
    const writes = targetWrites(get, 'bonds', 0.3);
    expect(writes[0]).toEqual({ path: 'investing.targetMix', value: 'custom' });
    const after = getWith(writes);
    expect(classTargetsFor(after)?.map((t) => [t.assetClass, t.target])).toEqual([
      ['us-stock', 0.6],
      ['intl-stock', 0.2],
      ['bonds', 0.3],
      ['cash', 0],
    ]);
  });
});

describe('adding and removing classes', () => {
  const portfolioTargets = (get: ReturnType<typeof getWith>) =>
    classTargetsFor(get)?.filter((t) => t.accountId === null).map((t) => [t.assetClass, t.target]);

  it('offers the built-ins without a slider, then the registered custom classes without one', () => {
    const get = getWith([
      ...rebalancerExampleWrites(),
      { path: 'portfolio.customAssetClasses', value: [{ id: 'cac-1', label: 'Gold' }] },
    ]);
    expect(addableClasses(get)).toEqual([
      { assetClass: 'cash', label: 'Cash' },
      { assetClass: 'other', label: 'Other' },
      { assetClass: 'cac-1', label: 'Gold' },
    ]);
  });

  it('marks a class removable only while no rebalanced holding belongs to it', () => {
    const get = getWith([
      ...rebalancerExampleWrites(),
      {
        path: 'portfolio.classTargets',
        value: [
          { accountId: null, assetClass: 'us-stock', target: 0.95 },
          { accountId: null, assetClass: 'cash', target: 0.05 },
        ],
      },
    ]);
    expect(targetSliders(get).map((s) => [s.assetClass, s.removable])).toEqual([
      ['us-stock', false],
      ['intl-stock', false],
      ['bonds', false],
      ['reits', false],
      ['cash', true],
    ]);
  });

  it('adds a built-in class at 0% on Custom', () => {
    const get = getWith(rebalancerExampleWrites());
    const writes = addClassWrites(get, 'cash');
    expect(writes.map((w) => w.path)).toEqual(['portfolio.classTargets']);
    expect(portfolioTargets(getWith([...rebalancerExampleWrites(), ...writes]))).toEqual([
      ['us-stock', 0.55],
      ['intl-stock', 0.2],
      ['bonds', 0.2],
      ['reits', 0.05],
      ['cash', 0],
    ]);
  });

  it('adds a class on a preset by switching to Custom from its weights', () => {
    const get = getWith([]);
    const writes = addClassWrites(get, 'reits');
    expect(writes[0]).toEqual({ path: 'investing.targetMix', value: 'custom' });
    expect(portfolioTargets(getWith(writes))).toEqual([
      ['us-stock', 0.6],
      ['intl-stock', 0.2],
      ['bonds', 0.2],
      ['cash', 0],
      ['reits', 0],
    ]);
  });

  it('registers a custom class at 0%, reuses a name already registered, and ignores a blank one', () => {
    const get = getWith(rebalancerExampleWrites());
    expect(addCustomClassWrites(get, '  ')).toEqual([]);
    const writes = addCustomClassWrites(get, ' Gold ');
    const after = getWith([...rebalancerExampleWrites(), ...writes]);
    expect(after('portfolio.customAssetClasses')).toEqual([{ id: 'cac-1', label: 'Gold' }]);
    expect(targetSliders(after).map((s) => [s.assetClass, s.label, s.fraction])).toContainEqual(['cac-1', 'Gold', 0]);
    const again = addCustomClassWrites(after, 'gold');
    expect(again.find((w) => w.path === 'portfolio.customAssetClasses')).toBeUndefined();
  });

  it('removes a class target, unregistering a custom class', () => {
    const withGold = getWith([
      ...rebalancerExampleWrites(),
      { path: 'portfolio.customAssetClasses', value: [{ id: 'cac-1', label: 'Gold' }] },
      {
        path: 'portfolio.classTargets',
        value: [
          { accountId: null, assetClass: 'us-stock', target: 0.95 },
          { accountId: null, assetClass: 'cac-1', target: 0.05 },
        ],
      },
    ]);
    const writes = removeClassWrites(withGold, 'cac-1');
    expect(writes).toEqual([
      { path: 'portfolio.classTargets', value: [{ accountId: null, assetClass: 'us-stock', target: 0.95 }] },
      { path: 'portfolio.customAssetClasses', value: [] },
    ]);
  });
});
