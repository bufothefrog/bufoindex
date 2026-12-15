/** Every calculator's FormSpec by id, for tests that loop over the forms. */

import { LEVERAGE_FORM } from '@/lib/calculators/leverage/form';
import { PAYCHECK_FORM } from '@/lib/calculators/paycheck/form';
import { PORTFOLIO_FORM } from '@/lib/calculators/portfolio/form';
import { RETIREMENT_FORM } from '@/lib/calculators/retirement/form';
import type { CalculatorId } from '@/lib/calculators/types';
import type { FormSpec } from '@/lib/fields/types';

export const FORMS: Readonly<Record<CalculatorId, FormSpec>> = {
  paycheck: PAYCHECK_FORM,
  retirement: RETIREMENT_FORM,
  portfolio: PORTFOLIO_FORM,
  leverage: LEVERAGE_FORM,
};
