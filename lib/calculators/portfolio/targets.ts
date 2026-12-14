/**
 * The rebalancer page's target mix: the preset chips, one slider per asset
 * class in use, and the profile writes a chip or a slider makes. Pure; the
 * writes go through the same TARGET_MIX field spec (and its switch from a
 * preset to Custom) and the setClassTarget reducer the rest of the site uses.
 */

import type { AssetClass, ClassTarget } from '@/lib/calculations/portfolioRebalancing';
import { fieldWrites } from '@/lib/fields/runtime';
import type { Get, Write } from '@/lib/fields/types';
import type { TargetMixPreset } from '@/lib/profile/types';
import { CLASS_TARGETS_PATH, TARGET_MIX_PATH, classTargetsFor, engineHoldings, engineSecurities } from './bindings';
import { TARGET_MIX } from './fields';
import { readPortfolio, setClassTarget } from './reducers';
import { classLabel, classOrder } from './traceLines';

/** The preset chips, in order, with their short labels. */
export const TARGET_PRESET_CHIPS: readonly { value: TargetMixPreset; label: string }[] = [
  { value: '100-0', label: '100% stocks' },
  { value: '80-20', label: '80 / 20' },
  { value: '60-40', label: '60 / 40' },
  { value: 'custom', label: 'Custom' },
];

export interface TargetSlider {
  assetClass: AssetClass;
  label: string;
  /** The portfolio-wide target, 0..1. */
  fraction: number;
}

/** The target mix in effect ('80-20' when the stored value is not a known preset). */
export function targetMixOf(get: Get): TargetMixPreset {
  const mix = get(TARGET_MIX_PATH);
  return TARGET_PRESET_CHIPS.some((chip) => chip.value === mix) ? (mix as TargetMixPreset) : '80-20';
}

function portfolioTargets(get: Get): ClassTarget[] {
  return (classTargetsFor(get) ?? []).filter((t) => t.accountId === null);
}

/**
 * One slider per class in use, in canonical class order: a class with a
 * target above 0, a class a rebalanced holding belongs to, and with the
 * Custom mix every class that has a target row (so a class set to 0% stays
 * on screen to be raised again).
 */
export function targetSliders(get: Get): TargetSlider[] {
  const targets = portfolioTargets(get);
  const custom = targetMixOf(get) === 'custom';
  const classOfSecurity = new Map(engineSecurities(get).map((s) => [s.id, s.assetClass]));
  const used = new Set<AssetClass>();
  for (const t of targets) if (t.target > 0 || custom) used.add(t.assetClass);
  for (const h of engineHoldings(get)) {
    const cls = classOfSecurity.get(h.securityId);
    if (cls) used.add(cls);
  }
  const customs = readPortfolio(get).customAssetClasses;
  return classOrder(Array.from(used), customs).map((assetClass) => ({
    assetClass,
    label: classLabel(assetClass, customs),
    fraction: targets.find((t) => t.assetClass === assetClass)?.target ?? 0,
  }));
}

/** The writes for a preset chip (Custom starts from the preset in use, as on every other form). */
export function presetWrites(get: Get, mix: TargetMixPreset): Write[] {
  return fieldWrites(TARGET_MIX, mix, get);
}

/**
 * The writes for moving one class's slider. On a preset, the mix becomes
 * Custom first, starting from the preset's weights, so only the moved class
 * changes.
 */
export function targetWrites(get: Get, assetClass: AssetClass, fraction: number): Write[] {
  const switchToCustom = targetMixOf(get) === 'custom' ? [] : presetWrites(get, 'custom');
  const switched = switchToCustom.find((w) => w.path === CLASS_TARGETS_PATH)?.value as ClassTarget[] | undefined;
  const portfolio = readPortfolio(get);
  const next = setClassTarget({ ...portfolio, classTargets: switched ?? portfolio.classTargets }, assetClass, fraction);
  return [...switchToCustom, { path: CLASS_TARGETS_PATH, value: next.classTargets }];
}
