/**
 * The rebalancer page's target mix: which classes get a slider, and the
 * writes a preset chip or a slider makes (a slider on a preset switches to
 * Custom from the preset's weights, so only the moved class changes).
 */

import { describe, expect, it } from 'vitest';
import { classTargetsFor } from '@/lib/calculators/portfolio/bindings';
import {
  TARGET_PRESET_CHIPS,
  presetWrites,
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
      { assetClass: 'us-stock', label: 'US stocks', fraction: 0.55 },
      { assetClass: 'intl-stock', label: 'Intl stocks', fraction: 0.2 },
      { assetClass: 'bonds', label: 'Bonds', fraction: 0.2 },
      { assetClass: 'reits', label: 'REITs', fraction: 0.05 },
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
