/**
 * migrateProfile: the seam the persist `migrate` hook calls. Every payload,
 * whatever its version, is normalized against the v4 defaults. The one
 * conversion step is v3 to v4: a profile saved before v4 counted Social
 * Security, so it loads with retirementIncome.includeSocialSecurity on.
 *
 * The older-version fixtures are what the v1 store wrote to localStorage
 * under 'bufo-profile' (the `state.profile` part of `{ state, version: 1 }`):
 * the untouched default, a profile with every v1 field answered, and a
 * hand-edited payload with wrong types, stray keys and junk paths. They must
 * still load without throwing.
 */

import { describe, expect, it } from 'vitest';
import { getDefaultFinancialProfile, normalizeProfile } from '@/lib/profile/defaults';
import { migrateProfile, PROFILE_VERSION } from '@/lib/profile/migrate';
import { defaultProfileAt3bb0132 } from '@/test/factories/profile-3bb0132';

/** v1 getDefaultFinancialProfile(), as JSON.parse returns it. */
const V1_DEFAULT = {
  version: 1,
  updatedAt: 0,
  person: { age: 30, state: 'TX', filingStatus: 'single', retirementAge: 60 },
  income: { grossPerPaycheck: 3500, netPerPaycheck: 2600, frequency: 'bi-weekly' },
  spending: { necessaryMonthly: 3000, funMoneyMin: 300, funMoneyMax: 600, targetRetirementIncome: 80000 },
  cash: { emergencyFundBalance: 5000, emergencyFundApy: 0.04, targetMonths: 3 },
  workplace: { has401k: true, matchPercent: 0.5, matchLimit: 0.06, contributionPercent: 0.06 },
  investing: {
    investedBalance: 25000,
    monthlyContribution: 1500,
    taxableMonthlyContribution: 500,
    targetMix: '80-20',
    newCashThisMonth: 1000,
  },
  strategy: { preset: 'cashflow-investor', leverageRatio: 2 },
  provided: [],
};

/** A v1 profile after the full profile intake: every field answered. */
const V1_ALL_PROVIDED = {
  version: 1,
  updatedAt: 1761000000000,
  person: { age: 38, state: 'CA', filingStatus: 'marriedJoint', retirementAge: 58 },
  income: { grossPerPaycheck: 2100, netPerPaycheck: 1550, frequency: 'weekly' },
  spending: { necessaryMonthly: 4200, funMoneyMin: 250, funMoneyMax: 900, targetRetirementIncome: 110000 },
  cash: { emergencyFundBalance: 12000, emergencyFundApy: 0.045, targetMonths: 1 },
  workplace: { has401k: true, matchPercent: 1, matchLimit: 0.04, contributionPercent: 0.1 },
  investing: {
    investedBalance: 140000,
    monthlyContribution: 2200,
    taxableMonthlyContribution: 900,
    targetMix: '60-40',
    newCashThisMonth: 3000,
  },
  strategy: { preset: 'standard', leverageRatio: 1.5 },
  provided: [
    'person.age', 'person.state', 'person.filingStatus', 'income.grossPerPaycheck', 'income.frequency',
    'income.netPerPaycheck', 'spending.necessaryMonthly', 'person.retirementAge', 'investing.investedBalance',
    'investing.monthlyContribution', 'spending.funMoneyMin', 'spending.funMoneyMax', 'workplace.has401k',
    'workplace.matchPercent', 'workplace.matchLimit', 'investing.newCashThisMonth', 'investing.targetMix',
    'investing.taxableMonthlyContribution', 'cash.emergencyFundBalance', 'cash.emergencyFundApy', 'strategy.preset',
  ],
};

/** Edited by hand in devtools. */
const V1_GARBAGE = {
  version: 1,
  updatedAt: 'yesterday',
  person: { age: '41', state: '', filingStatus: 'headOfHousehold', retirementAge: 62, nickname: 'Bufo' },
  income: null,
  spending: { necessaryMonthly: -200, funMoneyMin: 300, funMoneyMax: null },
  cash: [5000, 0.04, 3],
  workplace: { has401k: 'yes', matchPercent: 0.5 },
  investing: { investedBalance: 1e400, targetMix: '90-10', newCashThisMonth: -250 },
  strategy: { preset: 'yolo', leverageRatio: 3 },
  extras: { theme: 'dark' },
  provided: ['person.age', 'person.age', 42, null, 'person.nickname', 'debts.0.balance', 'strategy.leverageRatio'],
};

describe('migrateProfile from an older version (normalize only)', () => {
  it('keeps the old example values the v1 default stored; the leaves it lacks take today\'s defaults', () => {
    // The stored leaves are 3bb0132's example (30, TX, $3,500 ...); life
    // expectancy and the portfolio were not in v1, so they come from the
    // PR 3 defaults. Nothing is marked answered, so the stored Social
    // Security benefit (the old 30,000 default) loads as Auto (null).
    // The stored invested balance is no v3 leaf and is dropped; the
    // portfolio lists were not in v1, so they are today's examples.
    const today = getDefaultFinancialProfile();
    const old = defaultProfileAt3bb0132();
    const { investing, ...rest } = migrateProfile(V1_DEFAULT);
    expect(rest).toEqual({
      ...old,
      person: { ...old.person, lifeExpectancy: today.person.lifeExpectancy },
      retirementIncome: { ...old.retirementIncome, socialSecurityBenefit: null },
      investing: undefined,
      portfolio: today.portfolio,
    } as typeof rest);
    expect(investing).not.toHaveProperty('investedBalance');
  });

  it('loads a v1 payload: every v2 leaf it holds is kept, the unknown new-cash and preset leaves are dropped', () => {
    let p: ReturnType<typeof migrateProfile> | undefined;
    expect(() => {
      p = migrateProfile(V1_ALL_PROVIDED);
    }).not.toThrow();
    if (!p) throw new Error('no profile');
    const defaults = getDefaultFinancialProfile();
    expect(p.version).toBe(4);
    expect(p.updatedAt).toBe(1761000000000);
    expect(p.person).toEqual({ age: 38, state: 'CA', filingStatus: 'marriedJoint', retirementAge: 58, lifeExpectancy: 90 });
    expect(p.income).toEqual({ ...defaults.income, grossPerPaycheck: 2100, netPerPaycheck: 1550, frequency: 'weekly' });
    expect(p.spending).toEqual(V1_ALL_PROVIDED.spending);
    // The 1 month was never asked in v1 (not in provided): it loads as the typical 3.
    expect(p.cash).toEqual({ ...V1_ALL_PROVIDED.cash, targetMonths: 3 });
    expect(p.workplace).toEqual({ ...defaults.workplace, ...V1_ALL_PROVIDED.workplace });
    // The answered monthly contribution is the Custom monthly investing figure.
    // Normalization fills the timing leaf (new in PR 5) with its default.
    expect(p.investing).toEqual({
      monthlyContribution: 2200,
      taxableMonthlyContribution: 900,
      taxableTiming: 'monthly',
      targetMix: '60-40',
    });
    expect(p.investing).not.toHaveProperty('newCashThisMonth');
    expect(p.investing).not.toHaveProperty('investedBalance');
    expect(p.strategy).toEqual({ leverageRatio: 1.5 });
    expect(p.provided).toEqual(
      V1_ALL_PROVIDED.provided.filter(
        (path) => !['investing.newCashThisMonth', 'strategy.preset', 'investing.investedBalance'].includes(path)
      )
    );
    // The answered 140,000 is dropped with its leaf (no conversion step), and
    // the v1 new cash is not moved anywhere: the portfolio is today's example.
    for (const key of ['portfolio', 'hsa', 'ira', 'debts', 'leverage', 'assumptions'] as const) {
      expect(p[key]).toEqual(defaults[key]);
    }
    // Saved before v4, so Social Security stays in the plan.
    expect(p.retirementIncome).toEqual({ ...defaults.retirementIncome, includeSocialSecurity: true });
  });

  it('cleans a hand-edited payload: invalid leaves take defaults, unknown keys and paths go', () => {
    const p = migrateProfile(V1_GARBAGE);
    const defaults = getDefaultFinancialProfile();
    expect(p.updatedAt).toBe(0);
    // The widened filing status makes a v1 'headOfHousehold' valid.
    expect(p.person).toEqual({ ...defaults.person, filingStatus: 'headOfHousehold', retirementAge: 62 });
    expect(p.person).not.toHaveProperty('nickname');
    expect(p.income).toEqual(defaults.income);
    expect(p.spending).toEqual({ ...defaults.spending, necessaryMonthly: -200 });
    expect(p.cash).toEqual(defaults.cash);
    // The one valid workplace leaf (a 50% match) is kept.
    expect(p.workplace).toEqual({ ...defaults.workplace, matchPercent: 0.5 });
    expect(p.investing).toEqual(defaults.investing);
    expect(p.strategy).toEqual({ leverageRatio: 3 });
    expect(p).not.toHaveProperty('extras');
    expect(p.portfolio).toEqual(defaults.portfolio);
    // Junk paths are dropped, and so is a row path whose row does not exist
    // (v1 had no debts list, so 'debts.0.balance' was never a real answer).
    expect(p.provided).toEqual(['person.age', 'strategy.leverageRatio']);
  });

  it('loads a v2 profile saved with the removed strategy preset: the leaf and its answer go, unanswered months load as 3', () => {
    // As saved at 3bb0132: the preset answered, and 1 month written by the cash-flow investor preset
    // without being marked provided. The 1 was never the visitor's answer, so it loads as the typical 3.
    const saved = {
      ...getDefaultFinancialProfile(),
      updatedAt: 1762000000000,
      cash: { emergencyFundBalance: 4000, emergencyFundApy: 0.04, targetMonths: 1 },
      strategy: { preset: 'cashflow-investor', leverageRatio: 3 },
      provided: ['person.age', 'strategy.preset', 'strategy.leverageRatio'],
    };
    let p: ReturnType<typeof migrateProfile> | undefined;
    expect(() => {
      p = migrateProfile(saved);
    }).not.toThrow();
    if (!p) throw new Error('no profile');
    expect(p.version).toBe(PROFILE_VERSION);
    expect(p.strategy).toEqual({ leverageRatio: 3 });
    expect(p.strategy).not.toHaveProperty('preset');
    expect(p.cash).toEqual({ emergencyFundBalance: 4000, emergencyFundApy: 0.04, targetMonths: 3 });
    expect(p.provided).toEqual(['person.age', 'strategy.leverageRatio']);
  });

  it('keeps emergency months the visitor entered, 1 included', () => {
    const saved = {
      ...getDefaultFinancialProfile(),
      cash: { emergencyFundBalance: 4000, emergencyFundApy: 0.04, targetMonths: 1 },
      provided: ['cash.targetMonths'],
    };
    expect(migrateProfile(saved).cash.targetMonths).toBe(1);
    // A partial patch normalized over a base is not a stored payload: left alone.
    expect(normalizeProfile({ cash: { targetMonths: 1 } }).cash.targetMonths).toBe(1);
  });

  it('returns normalizeProfile of any older payload, with Social Security counted', () => {
    for (const payload of [V1_DEFAULT, V1_ALL_PROVIDED, V1_GARBAGE]) {
      const normalized = normalizeProfile(payload);
      const expected = { ...normalized, retirementIncome: { ...normalized.retirementIncome, includeSocialSecurity: true } };
      expect(migrateProfile(payload)).toEqual(expected);
    }
  });

  it('returns the defaults for a payload that is not an object', () => {
    expect(migrateProfile(null)).toEqual(getDefaultFinancialProfile());
    expect(migrateProfile('profile')).toEqual(getDefaultFinancialProfile());
  });
});

describe('v3 to v4: Social Security', () => {
  /** A v3 payload as stored: the leaf did not exist yet. */
  const storedV3 = () => {
    const raw = JSON.parse(JSON.stringify({ ...getDefaultFinancialProfile(), version: 3, provided: ['person.age'] }));
    delete raw.retirementIncome.includeSocialSecurity;
    return raw;
  };

  it('is off for a new profile', () => {
    expect(getDefaultFinancialProfile().retirementIncome.includeSocialSecurity).toBe(false);
    expect(migrateProfile(null).retirementIncome.includeSocialSecurity).toBe(false);
  });

  it('turns on for a profile saved under version 3, and keeps everything else', () => {
    const p = migrateProfile(storedV3(), 3);
    expect(p.retirementIncome.includeSocialSecurity).toBe(true);
    expect(p.version).toBe(4);
    expect(p.provided).toEqual(['person.age']);
    expect({ ...p, retirementIncome: { ...p.retirementIncome, includeSocialSecurity: false } }).toEqual(
      normalizeProfile(storedV3())
    );
    // A v3 payload without a retirementIncome section at all is counted too.
    const bare = storedV3();
    delete bare.retirementIncome;
    expect(migrateProfile(bare, 3).retirementIncome.includeSocialSecurity).toBe(true);
  });

  it('keeps a stored choice, and leaves a version 4 payload without the leaf at the default', () => {
    const off = storedV3();
    off.retirementIncome.includeSocialSecurity = false;
    expect(migrateProfile(off, 3).retirementIncome.includeSocialSecurity).toBe(false);
    expect(migrateProfile(storedV3(), 4).retirementIncome.includeSocialSecurity).toBe(false);
    const on = { ...getDefaultFinancialProfile(), retirementIncome: { ...getDefaultFinancialProfile().retirementIncome, includeSocialSecurity: true } };
    expect(migrateProfile(on, 4).retirementIncome.includeSocialSecurity).toBe(true);
  });
});

describe('migrateProfile at the current version', () => {
  it('is version 4', () => {
    expect(PROFILE_VERSION).toBe(4);
  });

  it('normalizes only: a stored v3 profile that holds removed v2 leaves loses those leaves and nothing else', () => {
    const saved = getDefaultFinancialProfile();
    saved.person.age = 44;
    saved.portfolio.newCash = [{ id: 'acc-brok', amount: 400 }];
    saved.provided = ['person.age', 'portfolio.accounts', 'investing.newCashThisMonth'];
    const stored = JSON.parse(JSON.stringify(saved));
    stored.investing.newCashThisMonth = 9000;
    stored.investing.investedBalance = 70000;
    const expected = { ...saved, provided: ['person.age', 'portfolio.accounts'] };

    let p: ReturnType<typeof migrateProfile> | undefined;
    expect(() => {
      p = migrateProfile(stored);
    }).not.toThrow();
    expect(p).toEqual(expected);
    expect(p?.investing).not.toHaveProperty('newCashThisMonth');
    expect(p?.investing).not.toHaveProperty('investedBalance');
    expect(p?.portfolio.newCash).toEqual([{ id: 'acc-brok', amount: 400 }]);
    expect(migrateProfile(stored)).toEqual(expected);
  });

  it('is idempotent across a v1 load and a later load', () => {
    const once = migrateProfile(V1_ALL_PROVIDED);
    expect(migrateProfile(JSON.parse(JSON.stringify(once)))).toEqual(once);
  });
});
