import { describe, expect, it } from 'vitest';
import {
  ADDABLE_KINDS,
  FULL_RETIREMENT_AGE_LABEL,
  autoLabel,
  ageChipLabel,
  dollarsChipLabel,
  fixLine,
  healthcareFallback,
  payAYear,
  payAYearWrites,
  savedAccounts,
  savedText,
  socialSecurityFallback,
  taxChipLabel,
  titleText,
} from '@/lib/calculators/retirement/pageText';
import { makeGet, setAt } from '@/lib/fields/paths';
import { getDefaultFinancialProfile } from '@/lib/profile/defaults';
import { withDerivedValues } from '@/lib/profile/derived';
import type { FinancialProfile } from '@/lib/profile/types';

function getFor(values: Record<string, unknown> = {}, provided: string[] = []) {
  let profile: FinancialProfile = getDefaultFinancialProfile();
  for (const [path, value] of Object.entries(values)) profile = setAt(profile, path, value);
  return makeGet(withDerivedValues({ ...profile, provided }));
}

describe('retirement page text', () => {
  it('the title and the chips', () => {
    const get = getFor({ 'person.age': 30 });
    expect(titleText(get)).toBe('Can I retire at 65?');
    expect(titleText(getFor({ 'person.retirementAge': 'x' }))).toBe('Can I retire?');
    expect(ageChipLabel(get)).toBe('Age 30');
    expect(taxChipLabel(get)).toBe('Single, CA');
    expect(dollarsChipLabel('today')).toBe("Today's dollars");
    expect(dollarsChipLabel('nominal')).toBe('Future dollars');
    expect(autoLabel(1540)).toBe('Auto $1,540');
    expect(FULL_RETIREMENT_AGE_LABEL).toBe('A year at 67');
  });

  it('the Saved row: the invested accounts, a holdings-valued one, the emergency fund left out', () => {
    const get = getFor();
    expect(savedText(get)).toBe('$25,000 in 2 accounts');
    expect(savedAccounts(get)).toEqual([
      { id: 'acc-401k', name: '401(k) or similar', balance: 16225, holdings: null },
      { id: 'acc-brok', name: 'Brokerage (taxable)', balance: 0, holdings: '$8,775 in holdings' },
    ]);
    const withCash = getFor(
      {
        'portfolio.accounts': [
          { id: 'acc-401k', kind: '401k', name: 'Work', balance: 1000, holdsEmergencyFund: false },
          { id: 'acc-cash', kind: 'cash', name: '', balance: 5000, holdsEmergencyFund: false },
          { id: 'acc-x', kind: 'roth-ira', name: '', balance: Number.NaN, holdsEmergencyFund: false },
        ],
      },
      ['portfolio.accounts']
    );
    expect(savedAccounts(withCash).map((a) => [a.name, a.balance])).toEqual([
      ['Work', 1000],
      ['Roth IRA', 0],
    ]);
    const one = getFor(
      { 'portfolio.accounts': [{ id: 'acc-401k', kind: '401k', name: '', balance: 1000, holdsEmergencyFund: false }] },
      ['portfolio.accounts']
    );
    expect(savedText(one)).toBe('$1,000 in 1 account');
    expect(ADDABLE_KINDS.map((k) => k.kind)).not.toContain('cash');
  });

  it('pay a year, read and written at the pay frequency', () => {
    const get = getFor();
    expect(payAYear(get)).toBe(104000);
    expect(payAYearWrites(get, 130000)).toEqual([{ path: 'income.grossPerPaycheck', value: 5000 }]);
    expect(payAYearWrites(getFor({ 'income.frequency': 'monthly' }), 100000)).toEqual([
      { path: 'income.grossPerPaycheck', value: 8333.33 },
    ]);
    expect(payAYearWrites(getFor({ 'income.frequency': 'nope' }), -5)).toEqual([{ path: 'income.grossPerPaycheck', value: 0 }]);
    expect(payAYear(getFor({ 'income.grossPerPaycheck': Number.NaN }))).toBe(0);
  });

  it('other income without a run', () => {
    expect(socialSecurityFallback(getFor({ 'person.age': 30 }))).toBe('$40,359 a year from 67');
    expect(socialSecurityFallback(getFor({ 'retirementIncome.socialSecurityAge': 65 }))).toBe('from 65');
    expect(socialSecurityFallback(getFor({ 'retirementIncome.socialSecurityAge': null }))).toBe('$40,359 a year from 67');
    expect(healthcareFallback(getFor())).toBe('estimated from age');
    expect(healthcareFallback(getFor({ 'retirementIncome.annualHealthcareCost': 9000 }))).toBe('$9,000 a year');
  });

  it('the line in place of the results', () => {
    expect(fixLine({ 'person.retirementAge': 'x' })).toBe('Set retire at above your age to see the plan.');
    expect(fixLine({ 'person.lifeExpectancy': 'x' })).toBe('Set plan to age at or above retire at to see the plan.');
    expect(fixLine({ calculation: 'Calculation failed' })).toBe('Calculation failed');
    expect(fixLine({})).toBe('');
  });
});
