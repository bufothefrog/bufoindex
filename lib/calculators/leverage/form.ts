/**
 * Leverage comparison form:
 * every field the comparison uses.
 *
 * - comparison (calculator only): the contribution, the horizon and the
 *   starting balance as nullable overrides whose auto values come from the
 *   profile, and the leverage ratio. The leverage ratio is a parameter of
 *   one comparison run, not a fact about the person, so this is the only
 *   screen that asks it.
 * - The age, the stop age and the taxable monthly contribution those
 *   overrides derive from are form fields on no screen: the bindings read
 *   them, and no screen of this form asks them.
 * - accounts: the shared account list, whose invested total is the auto
 *   starting balance.
 * - market (assumptions): the five rates, with Restore defaults.
 */

import {
  ACCOUNTS,
  ACCOUNTS_SCREEN,
  AGE,
  RETIREMENT_AFTER_AGE,
  RETIREMENT_AGE,
  TAXABLE_MONTHLY,
  withOverrides,
} from '@/lib/fields/shared';
import type { FieldSpec, FormSpec } from '@/lib/fields/types';
import {
  LEVERAGE_RATIO,
  MARKET_FIELDS,
  MONTHLY_CONTRIBUTION,
  STARTING_BALANCE,
  YEARS,
} from './fields';

const STOP_AGE: FieldSpec = withOverrides(RETIREMENT_AGE, { label: 'Age you plan to stop contributing' });

export const LEVERAGE_FORM: FormSpec = {
  id: 'leverage',
  fields: [
    MONTHLY_CONTRIBUTION,
    YEARS,
    STARTING_BALANCE,
    LEVERAGE_RATIO,
    AGE,
    STOP_AGE,
    TAXABLE_MONTHLY,
    ACCOUNTS,
    ...MARKET_FIELDS,
  ],
  screens: [
    {
      id: 'comparison',
      title: 'Contributions',
      tier: 'details',
      surface: 'calculator',
      fields: [MONTHLY_CONTRIBUTION.path, YEARS.path, STARTING_BALANCE.path, LEVERAGE_RATIO.path],
    },
    ACCOUNTS_SCREEN,
    {
      id: 'market',
      title: 'Assumptions',
      question: 'Which market assumptions should the comparison use?',
      tier: 'assumption',
      fields: MARKET_FIELDS.map((spec) => spec.path),
    },
  ],
  relations: [RETIREMENT_AFTER_AGE],
};
