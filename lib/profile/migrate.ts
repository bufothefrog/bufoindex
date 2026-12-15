/**
 * Migration of persisted profiles to the current version (4).
 *
 * Every payload is normalized against the v4 defaults: leaves that still
 * exist keep their values, missing leaves and lists get their defaults, and
 * anything that is not a v4 profile path is dropped. `provided` paths carry
 * over. Production never stored a profile older than version 3.
 *
 * v3 to v4 adds retirementIncome.includeSocialSecurity, off by default. A
 * profile saved before it counted Social Security, so it loads with the leaf
 * on and its retirement answer does not change under the visitor.
 *
 * This is the seam the persist `migrate` hook calls (lib/store/profileStore.ts),
 * with the stored version.
 */

import { normalizeProfile } from './defaults';
import type { FinancialProfile } from './types';

export const PROFILE_VERSION: FinancialProfile['version'] = 4;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** A v3 payload with Social Security counted, as v3 always did. */
function fromV3(raw: Record<string, unknown>): Record<string, unknown> {
  const income = isRecord(raw.retirementIncome) ? raw.retirementIncome : {};
  if (typeof income.includeSocialSecurity === 'boolean') return raw;
  return { ...raw, retirementIncome: { ...income, includeSocialSecurity: true } };
}

/**
 * Brings a persisted profile, saved under `fromVersion` (the stored version;
 * unknown counts as before v4), to the current one. Untrusted input is
 * normalized, so garbage yields the defaults rather than an error.
 */
export function migrateProfile(persisted: unknown, fromVersion = 0): FinancialProfile {
  if (!isRecord(persisted)) return normalizeProfile(persisted);
  return normalizeProfile(fromVersion < 4 ? fromV3(persisted) : persisted);
}
