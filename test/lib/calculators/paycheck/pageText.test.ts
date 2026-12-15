/** The paycheck page's title and setting-chip labels, from the profile. */

import { describe, expect, it } from 'vitest';
import { ageChipLabel, frequencyChipLabel, RISK_TOLERANCE_CHIPS, taxChipLabel, titleText } from '@/lib/calculators/paycheck/pageText';
import { RISK_TOLERANCE_OPTIONS } from '@/lib/constants/labels';
import { makeGet } from '@/lib/fields/paths';
import type { Write } from '@/lib/fields/types';
import { applyProfileWrites, getDefaultFinancialProfile } from '@/lib/profile/defaults';

const getFor = (writes: Write[] = []) => makeGet(applyProfileWrites(getDefaultFinancialProfile(), writes).profile);

describe('pageText', () => {
  it('the default profile: $2,550 every 2 weeks, single in CA', () => {
    const get = getFor([{ path: 'person.age', value: 30 }]);
    expect(titleText(get)).toBe('Where should my $2,550 go?');
    expect(frequencyChipLabel(get)).toBe('Every 2 weeks');
    expect(taxChipLabel(get)).toBe('Single, CA');
    expect(ageChipLabel(get)).toBe('Age 30');
  });

  it('other answers', () => {
    const get = getFor([
      { path: 'income.netPerPaycheck', value: 0 },
      { path: 'income.frequency', value: 'semi-monthly' },
      { path: 'person.filingStatus', value: 'marriedJoint' },
      { path: 'person.state', value: 'TX' },
    ]);
    expect(titleText(get)).toBe('Where should my paycheck go?');
    expect(frequencyChipLabel(get)).toBe('Twice a month');
    expect(taxChipLabel(get)).toBe('Married filing jointly, TX');
  });

  it('risk tolerance chips are the short names, one per option of the spec', () => {
    expect(Object.keys(RISK_TOLERANCE_CHIPS)).toEqual(RISK_TOLERANCE_OPTIONS.map((o) => o.value));
    expect(Object.values(RISK_TOLERANCE_CHIPS)).toEqual(['Conservative', 'Moderate', 'Optimizer']);
  });
});
