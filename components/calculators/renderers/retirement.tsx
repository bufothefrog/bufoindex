/**
 * The retirement form's custom renderers and intake hooks: the shared account
 * list (./accounts.tsx). The claiming age is a calculator-only control, drawn
 * by the retirement page itself (its step 3). The wizard picks these up
 * through RENDERERS in ./index.ts.
 */

import type { CustomRenderers } from '@/components/fields/types';
import { calculatorHref } from '@/lib/calculators/registry';
import type { FinancialProfile } from '@/lib/profile/types';
import { retirementRunner } from '@/lib/store/retirementStore';
import { ACCOUNTS_RENDERERS } from './accounts';

export const RETIREMENT_RENDERERS: CustomRenderers = {
  ...ACCOUNTS_RENDERERS,
};

/**
 * Called once while the visitor answers the retirement intake, when the
 * browser is idle (audit H5): starts the retirement worker, so the first run
 * on the calculator does not wait for it to load.
 */
export const RETIREMENT_INTAKE_PREWARM = (): void => retirementRunner.prewarm();

/** Where the retirement intake leads once finished: the calculator, which reads the saved profile. */
export const RETIREMENT_INTAKE_DESTINATION: (profile: FinancialProfile) => string = () =>
  calculatorHref('retirement', { fromProfile: true });
