/**
 * The rebalancer page's target mix: the preset chips, one slider per asset
 * class in use, and the profile writes a chip or a slider makes. Pure; the
 * writes go through the same TARGET_MIX field spec (and its switch from a
 * preset to Custom) and the setClassTarget reducer the rest of the site uses.
 */

import { BUILTIN_ASSET_CLASSES, type AssetClass, type ClassTarget } from '@/lib/calculations/portfolioRebalancing';
import { fieldWrites } from '@/lib/fields/runtime';
import type { Get, Write } from '@/lib/fields/types';
import type { TargetMixPreset } from '@/lib/profile/types';
import { CLASS_TARGETS_PATH, TARGET_MIX_PATH, classTargetsFor, engineHoldings, engineSecurities } from './bindings';
import { TARGET_MIX } from './fields';
import {
  addCustomAssetClass,
  ensureAssetClassVisible,
  portfolioWrites,
  readPortfolio,
  removeClassTarget,
  setClassTarget,
  type Portfolio,
} from './reducers';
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
  /** False while a rebalanced holding belongs to the class (removing it would hide where that holding counts). */
  removable: boolean;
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
  const held = new Set<AssetClass>();
  for (const t of targets) if (t.target > 0 || custom) used.add(t.assetClass);
  for (const h of engineHoldings(get)) {
    const cls = classOfSecurity.get(h.securityId);
    if (cls) held.add(cls);
  }
  for (const cls of held) used.add(cls);
  const customs = readPortfolio(get).customAssetClasses;
  return classOrder(Array.from(used), customs).map((assetClass) => ({
    assetClass,
    label: classLabel(assetClass, customs),
    fraction: targets.find((t) => t.assetClass === assetClass)?.target ?? 0,
    removable: !held.has(assetClass),
  }));
}

/** The writes for a preset chip (Custom starts from the preset in use, as on every other form). */
export function presetWrites(get: Get, mix: TargetMixPreset): Write[] {
  return fieldWrites(TARGET_MIX, mix, get);
}

/**
 * The writes for one change to the portfolio-wide targets. On a preset, the
 * mix becomes Custom first, starting from the preset's weights, so only what
 * `reduce` changes differs from the targets in use.
 */
function customTargetWrites(get: Get, reduce: (portfolio: Portfolio) => Portfolio): Write[] {
  const switchToCustom = targetMixOf(get) === 'custom' ? [] : presetWrites(get, 'custom');
  const switched = switchToCustom.find((w) => w.path === CLASS_TARGETS_PATH)?.value as ClassTarget[] | undefined;
  const before = readPortfolio(get);
  const after = reduce({ ...before, classTargets: switched ?? before.classTargets });
  return [...switchToCustom.filter((w) => w.path !== CLASS_TARGETS_PATH), ...portfolioWrites(before, after)];
}

/** The writes for moving one class's slider. */
export function targetWrites(get: Get, assetClass: AssetClass, fraction: number): Write[] {
  return customTargetWrites(get, (p) => setClassTarget(p, assetClass, fraction));
}

export interface AddableClass {
  assetClass: AssetClass;
  label: string;
}

/** The classes "Add class" offers: built-ins without a slider, then registered custom classes without one. */
export function addableClasses(get: Get): AddableClass[] {
  const shown = new Set(targetSliders(get).map((s) => s.assetClass));
  const customs = readPortfolio(get).customAssetClasses;
  return [...BUILTIN_ASSET_CLASSES, ...customs.map((c) => c.id)]
    .filter((cls) => !shown.has(cls))
    .map((assetClass) => ({ assetClass, label: classLabel(assetClass, customs) }));
}

/** The writes for adding a class at 0% (a slider appears for it). */
export function addClassWrites(get: Get, assetClass: AssetClass): Write[] {
  return customTargetWrites(get, (p) => ensureAssetClassVisible(p, assetClass));
}

/** The writes for registering a custom class at 0%; [] for a blank name. A name already registered reuses that class. */
export function addCustomClassWrites(get: Get, label: string): Write[] {
  if (!label.trim()) return [];
  return customTargetWrites(get, (p) => addCustomAssetClass(p, label)[0]);
}

/** The writes for removing a class's target (a custom class is unregistered too). */
export function removeClassWrites(get: Get, assetClass: AssetClass): Write[] {
  return customTargetWrites(get, (p) => removeClassTarget(p, assetClass));
}
