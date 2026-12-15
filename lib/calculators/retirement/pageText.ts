/**
 * The retirement page's own words and rows that come from the profile rather
 * than the engine: the title, the setting chips, the Saved row and its
 * accounts, the pay a year, the Auto labels and the line that stands in for
 * the results while an input rule fails. Pure, plain ASCII.
 */

import { PAY_FREQUENCY_META, type PayFrequency } from '@/lib/constants/frequency';
import { RetirementConstants } from '@/lib/constants/retirement';
import { GROSS_PAY, PAY_FREQUENCY, RETIREMENT_AGE } from '@/lib/fields/shared';
import { isFiniteNumber } from '@/lib/fields/runtime';
import type { FieldErrors, Get, Write } from '@/lib/fields/types';
import { formatCurrency } from '@/lib/format';
import {
  accountLabels,
  accountsInEffect,
  holdingsValue,
  investedBalance,
  isEmergencyFundAccount,
  type AccountKind,
} from '@/lib/profile/accounts';
import { ACCOUNT_KIND_LABELS } from '@/lib/constants/labels';
import type { DollarDisplayMode } from '@/lib/utils/displayDollars';
import { claimingAgeBenefits } from './claiming';
import { LIFE_EXPECTANCY_AFTER_RETIREMENT } from './fields';
import { yearlyGrossPay } from './income';
import { resolveSocialSecurityBenefit } from './socialSecurity';

export { ageChipLabel, taxChipLabel } from '@/lib/calculators/paycheck/pageText';

/** "Can I retire at 65?", the age as the profile holds it. */
export function titleText(get: Get): string {
  const age = get(RETIREMENT_AGE.path);
  return isFiniteNumber(age) ? `Can I retire at ${age}?` : 'Can I retire?';
}

/** The dollars chip: "Today's dollars" or "Future dollars". */
export function dollarsChipLabel(mode: DollarDisplayMode): string {
  return mode === 'today' ? "Today's dollars" : 'Future dollars';
}

/** "Auto $1,540": the button that drops a typed figure for the computed one. */
export function autoLabel(amount: number): string {
  return `Auto ${formatCurrency(amount)}`;
}

/** The Social Security slider's label: "A year at 67", the full retirement age. */
export const FULL_RETIREMENT_AGE_LABEL = `A year at ${RetirementConstants.SS_FULL_RETIREMENT_AGE}`;

/** The healthcare slider starts from the model's base cost while the row is on its estimate. */
export const HEALTHCARE_BASE_COST = RetirementConstants.HEALTHCARE_BASE_COST;

// ---------------------------------------------------------------------------
// Saved
// ---------------------------------------------------------------------------

export interface SavedAccount {
  id: string;
  /** The name every page shows for the account ("401(k)", "Brokerage"). */
  name: string;
  /** The typed balance, edited while the account lists no holdings worth anything. */
  balance: number;
  /** "$8,775 in holdings": set while the holdings give the value, so the balance is not the one in use. */
  holdings: string | null;
}

/** The accounts the engine adds up: the rows in effect that do not hold the emergency fund. */
export function savedAccounts(get: Get): SavedAccount[] {
  const labels = accountLabels(get);
  return accountsInEffect(get)
    .rows.filter((row) => !isEmergencyFundAccount(row))
    .map((row) => {
      const held = holdingsValue(get, row.id);
      return {
        id: row.id,
        name: labels.get(row.id) ?? ACCOUNT_KIND_LABELS[row.kind],
        balance: isFiniteNumber(row.balance) ? Math.max(0, row.balance) : 0,
        holdings: held > 0 ? `${formatCurrency(held)} in holdings` : null,
      };
    });
}

/** The Saved row's note: "$25,000 in 2 accounts". */
export function savedText(get: Get): string {
  const n = savedAccounts(get).length;
  return `${formatCurrency(investedBalance(get))} in ${n} ${n === 1 ? 'account' : 'accounts'}`;
}

/** The kinds "+ Add account" offers: every invested kind (cash holds the emergency fund). */
export const ADDABLE_KINDS: readonly { kind: AccountKind; label: string }[] = (
  ['401k', 'roth-401k', 'traditional-ira', 'roth-ira', 'hsa', 'brokerage'] as const
).map((kind) => ({ kind, label: ACCOUNT_KIND_LABELS[kind] }));

// ---------------------------------------------------------------------------
// Pay a year
// ---------------------------------------------------------------------------

/** The pay a year the engine reads (the gross per paycheck over a year). */
export function payAYear(get: Get): number {
  const pay = yearlyGrossPay(get);
  return isFiniteNumber(pay) ? pay : 0;
}

/** The gross per paycheck, to the cent, that gives `yearly` at the profile's pay frequency. */
export function payAYearWrites(get: Get, yearly: number): Write[] {
  const meta = PAY_FREQUENCY_META[get(PAY_FREQUENCY.path) as PayFrequency] ?? PAY_FREQUENCY_META['bi-weekly'];
  const perPaycheck = Math.round((Math.max(0, yearly) / meta.perYear) * 100) / 100;
  return [{ path: GROSS_PAY.path, value: perPaycheck }];
}

// ---------------------------------------------------------------------------
// Other income, without a run
// ---------------------------------------------------------------------------

/**
 * The Social Security row's note from the profile, for the moments with no
 * valid run: the benefit claimed at the saved age through the engine's own
 * claiming-age adjustment ("$40,359 a year from 67").
 */
export function socialSecurityFallback(get: Get): string {
  const stored = get('retirementIncome.socialSecurityAge');
  const age = isFiniteNumber(stored) ? stored : RetirementConstants.SS_FULL_RETIREMENT_AGE;
  const choice = claimingAgeBenefits(resolveSocialSecurityBenefit(get)).find((c) => c.age === age);
  return choice ? `${formatCurrency(choice.yearlyBenefit)} a year from ${age}` : `from ${age}`;
}

/** The healthcare row's note from the profile: "estimated from age" or "$9,000 a year". */
export function healthcareFallback(get: Get): string {
  const own = get('retirementIncome.annualHealthcareCost');
  return isFiniteNumber(own) ? `${formatCurrency(own)} a year` : 'estimated from age';
}

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

/** The line that stands in for steps 4 to 8 while an input rule fails. */
export function fixLine(errors: FieldErrors): string {
  if (RETIREMENT_AGE.path in errors) return 'Set retire at above your age to see the plan.';
  if (LIFE_EXPECTANCY_AFTER_RETIREMENT.checkOn in errors) return 'Set plan to age at or above retire at to see the plan.';
  return Object.values(errors)[0] ?? '';
}
