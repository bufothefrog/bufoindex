/**
 * The calculator-only flag (surface 'calculator' on a ScreenSpec, see Surface
 * in lib/fields/types.ts): such a screen is shown on its calculator page. The
 * four calculator-only screens with profile leaves are the retirement monthly
 * investing (Auto from the contribution answers, with the timing of its IRA
 * and taxable parts) and claiming age, the
 * rebalancer's new cash for this run, and the leverage comparison (the
 * leverage ratio and the three overrides).
 */

import { describe, expect, it } from 'vitest';
import { CALCULATOR_IDS } from '@/lib/calculators/registry';
import { makeGet } from '@/lib/fields/paths';
import { screensFor } from '@/lib/fields/runtime';
import { getDefaultFinancialProfile } from '@/lib/profile/defaults';
import type { FinancialProfile } from '@/lib/profile/types';
import { FORMS } from '@/test/utils/forms';

/** Every calculator-only screen, with its calculator. */
const CALCULATOR_ONLY = CALCULATOR_IDS.flatMap((id) =>
  FORMS[id].screens.filter((screen) => screen.surface === 'calculator').map((screen) => ({ id, screen }))
);

const CALCULATOR_ONLY_PATHS = CALCULATOR_ONLY.flatMap(({ screen }) => screen.fields);

describe('calculator-only screens', () => {
  it('are the retirement monthly investing and claiming age, the new cash and the leverage comparison', () => {
    expect(CALCULATOR_ONLY.map(({ id, screen }) => [id, screen.id])).toEqual([
      ['portfolio', 'new-cash'],
      ['leverage', 'comparison'],
      ['retirement', 'monthly-investing'],
      ['retirement', 'claiming'],
    ]);
    expect(CALCULATOR_ONLY_PATHS).toEqual([
      'portfolio.newCash',
      'leverage.monthlyContribution',
      'leverage.years',
      'leverage.startingBalance',
      'strategy.leverageRatio',
      'investing.monthlyContribution',
      'ira.traditionalTiming',
      'ira.rothTiming',
      'investing.taxableTiming',
      'retirementIncome.socialSecurityAge',
    ]);
  });

  it('are shown on their calculator page', () => {
    for (const { id, screen } of CALCULATOR_ONLY) {
      const page = screensFor(FORMS[id], makeGet(getDefaultFinancialProfile()), { mode: 'all', surface: 'calculator' });
      expect(page.map((s) => s.id), id).toContain(screen.id);
    }
  });

  it('keep their values in the stored profile, so the browser remembers them', () => {
    const profile = getDefaultFinancialProfile();
    expect(profile.strategy.leverageRatio).toBe(2);
    expect(profile.retirementIncome.socialSecurityAge).toBe(67);
    expect(profile.ira.traditionalTiming).toBe('monthly');
    expect(profile.ira.rothTiming).toBe('monthly');
    expect(profile.investing.taxableTiming).toBe('monthly');
  });
});

describe('a Custom new cash on the rebalancer page', () => {
  const EMPTY_BROKERAGE = { id: 'acc-b', kind: 'brokerage' as const, name: '', balance: 0, holdsEmergencyFund: false };

  /** One stored (answered) empty brokerage, no 401(k), no taxable contribution. */
  function emptyBrokerage(): FinancialProfile {
    const profile = getDefaultFinancialProfile();
    profile.workplace.has401k = false;
    profile.investing.taxableMonthlyContribution = 0;
    profile.portfolio.accounts = [EMPTY_BROKERAGE];
    profile.portfolio.holdings = [];
    profile.portfolio.securities = [];
    profile.provided = ['workplace.has401k', 'investing.taxableMonthlyContribution', 'portfolio.accounts'];
    return profile;
  }

  it('the targets screen follows a Custom new cash', () => {
    const before = emptyBrokerage();
    const withNewCash: FinancialProfile = { ...before, portfolio: { ...before.portfolio, newCash: [{ id: 'acc-b', amount: 300 }] } };
    const page = (profile: FinancialProfile) =>
      screensFor(FORMS.portfolio, makeGet(profile), { mode: 'all', surface: 'calculator' }).map((s) => s.id);
    expect(page(before)).not.toContain('targets');
    expect(page(withNewCash)).toContain('targets');
  });
});
