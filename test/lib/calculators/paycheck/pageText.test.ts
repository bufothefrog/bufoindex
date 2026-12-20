/** The paycheck page's title and chip labels. */

import { describe, expect, it } from 'vitest';
import { PAY_FREQUENCY_CHIPS, RISK_TOLERANCE_CHIPS, titleText } from '@/lib/calculators/paycheck/pageText';
import { RISK_TOLERANCE_OPTIONS } from '@/lib/constants/labels';
import { PAY_FREQUENCY } from '@/lib/fields/shared';
import { makeGet } from '@/lib/fields/paths';
import type { Write } from '@/lib/fields/types';
import { applyProfileWrites, getDefaultFinancialProfile } from '@/lib/profile/defaults';

const getFor = (writes: Write[] = []) => makeGet(applyProfileWrites(getDefaultFinancialProfile(), writes).profile);

describe('pageText', () => {
  it('the default profile: $2,550 a paycheck', () => {
    expect(titleText(getFor())).toBe('Where should my $2,550 go?');
  });

  it('no take-home: "my paycheck"', () => {
    expect(titleText(getFor([{ path: 'income.netPerPaycheck', value: 0 }]))).toBe('Where should my paycheck go?');
  });

  it('pay frequency chips: one per option of the spec, in its order', () => {
    const options = PAY_FREQUENCY.options;
    expect(Array.isArray(options) && options.map((o) => o.value)).toEqual(Object.keys(PAY_FREQUENCY_CHIPS));
    expect(Object.values(PAY_FREQUENCY_CHIPS)).toEqual(['Weekly', 'Every 2 weeks', 'Twice a month', 'Monthly']);
  });

  it('risk tolerance chips are the short names, one per option of the spec', () => {
    expect(Object.keys(RISK_TOLERANCE_CHIPS)).toEqual(RISK_TOLERANCE_OPTIONS.map((o) => o.value));
    expect(Object.values(RISK_TOLERANCE_CHIPS)).toEqual(['Conservative', 'Moderate', 'Optimizer']);
  });
});
