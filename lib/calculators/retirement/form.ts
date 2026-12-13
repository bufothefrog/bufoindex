/**
 * Retirement calculator form (docs/rebuild-plan.md sections 2.12 and 2.14):
 * every field the retirement engine uses, in topic screens. The calculator
 * page shows them all; the retirement intake asks the profile screens after
 * the core (the shared accounts screen and the target). Monthly investing
 * is a calculator-only control: Auto is the sum of the normal
 * contributions, Custom one run's own figure; on Auto, the IRA and taxable
 * parts may each be paid once a year at the start instead of monthly. The optional Social Security and healthcare
 * screen is asked by the profile form only, the claiming age is a
 * calculator-only control, and the assumptions are a collapsed card on the
 * page. The basics are the core facts the
 * engine reads, with the shared help; take-home pay is not one.
 */

import {
  ACCOUNTS,
  ACCOUNTS_SCREEN,
  CORE_FIELDS,
  CORE_SCREENS,
  MONTHLY_INVESTING,
  NECESSARY_MONTHLY,
  NET_PAY,
  RETIREMENT_AFTER_AGE,
  RETIREMENT_AGE,
  STATE,
  intakeDerivedWrites,
  withOverrides,
} from '@/lib/fields/shared';
import type { FieldSpec, FormSpec, ScreenSpec } from '@/lib/fields/types';
import { formatCurrency } from '@/lib/format';
import { monthlyInvestingAuto } from '@/lib/profile/accounts';
import {
  ACCUMULATION_RETURN,
  ANNUAL_HEALTHCARE_COST,
  EFFECTIVE_TAX_RATE,
  HEALTHCARE_COST_MULTIPLIER,
  INFLATION_RATE,
  IRA_ROTH_TIMING,
  IRA_TRADITIONAL_TIMING,
  LIFE_EXPECTANCY,
  LIFE_EXPECTANCY_AFTER_RETIREMENT,
  RETIREMENT_RETURN,
  RISK_PROFILE,
  SOCIAL_SECURITY_AGE,
  SOCIAL_SECURITY_BENEFIT,
  TARGET_RETIREMENT_INCOME,
  TAXABLE_TIMING,
  VOLATILITY,
} from './fields';

// The basics as the retirement page asks them: the shared help, with the
// old calculator's placeholders. Core screens show on the calculator page
// only (the intake asks the shared core).
const HOME_STATE = withOverrides(STATE, { placeholder: 'Select your state...' });
const MUST_PAY = withOverrides(NECESSARY_MONTHLY, { placeholder: '4,000' });

/**
 * The basics the retirement engine reads: every core fact except take-home
 * pay, which no retirement binding reads (so neither does its relation to
 * gross pay hold results back here).
 */
const BASICS: readonly FieldSpec[] = CORE_FIELDS.filter((spec) => spec !== NET_PAY).map(
  (spec) => [HOME_STATE, MUST_PAY].find((own) => own.path === spec.path) ?? spec
);

const BASICS_SCREENS: readonly ScreenSpec[] = CORE_SCREENS.map((screen) => ({
  ...screen,
  fields: screen.fields.filter((path) => path !== NET_PAY.path),
}));

// The help on the target and Social Security screens stays the intake's,
// word for word: the wizard asks these screens too.
const MONTHLY_SAVINGS = withOverrides(MONTHLY_INVESTING, {
  summary: (value, get) =>
    `saving ${formatCurrency(typeof value === 'number' ? value : monthlyInvestingAuto(get))}/mo`,
});
const RETIRE_AT = withOverrides(RETIREMENT_AGE, { summary: (value) => `retire at ${value as number}` });

export const RETIREMENT_FORM: FormSpec = {
  id: 'retirement',
  fields: [
    ...BASICS,
    ACCOUNTS,
    MONTHLY_SAVINGS,
    IRA_TRADITIONAL_TIMING,
    IRA_ROTH_TIMING,
    TAXABLE_TIMING,
    RETIRE_AT,
    TARGET_RETIREMENT_INCOME,
    LIFE_EXPECTANCY,
    SOCIAL_SECURITY_BENEFIT,
    SOCIAL_SECURITY_AGE,
    ANNUAL_HEALTHCARE_COST,
    RISK_PROFILE,
    ACCUMULATION_RETURN,
    RETIREMENT_RETURN,
    VOLATILITY,
    INFLATION_RATE,
    EFFECTIVE_TAX_RATE,
    HEALTHCARE_COST_MULTIPLIER,
  ],
  screens: [
    ...BASICS_SCREENS,
    ACCOUNTS_SCREEN,
    {
      // Calculator-only: Auto follows the contribution answers, so the
      // profile does not ask it (Surface in lib/fields/types.ts). The timing
      // choices show for the IRA and taxable parts in use while Auto is on.
      id: 'monthly-investing',
      title: 'Monthly investing',
      tier: 'details',
      surface: 'calculator',
      fields: [MONTHLY_SAVINGS.path, IRA_TRADITIONAL_TIMING.path, IRA_ROTH_TIMING.path, TAXABLE_TIMING.path],
    },
    {
      id: 'target',
      title: 'When would you like to retire?',
      description: "Your target income is in today's dollars.",
      tier: 'details',
      fields: [RETIRE_AT.path, TARGET_RETIREMENT_INCOME.path, LIFE_EXPECTANCY.path],
    },
    {
      id: 'ss-healthcare',
      title: 'Social Security and healthcare',
      question: 'What will Social Security and healthcare look like?',
      description: "Amounts are in today's dollars.",
      tier: 'details',
      optional: true,
      fields: [SOCIAL_SECURITY_BENEFIT.path, ANNUAL_HEALTHCARE_COST.path],
    },
    {
      // Calculator-only: when to claim compares one run with another, so
      // only this page asks it (Surface in lib/fields/types.ts).
      id: 'claiming',
      title: 'When to claim Social Security',
      description: "Amounts are in today's dollars.",
      tier: 'details',
      surface: 'calculator',
      fields: [SOCIAL_SECURITY_AGE.path],
    },
    {
      id: 'assumptions',
      title: 'Assumptions',
      question: 'Which assumptions should the projection use?',
      tier: 'assumption',
      fields: [
        RISK_PROFILE.path,
        ACCUMULATION_RETURN.path,
        RETIREMENT_RETURN.path,
        VOLATILITY.path,
        INFLATION_RATE.path,
        EFFECTIVE_TAX_RATE.path,
        HEALTHCARE_COST_MULTIPLIER.path,
      ],
    },
  ],
  relations: [RETIREMENT_AFTER_AGE, LIFE_EXPECTANCY_AFTER_RETIREMENT],
  onSubmit: intakeDerivedWrites,
};
