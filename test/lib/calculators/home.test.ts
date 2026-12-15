/**
 * The home page's words, from the real engines run on the default profile
 * (retirement and leverage are seeded, so every string is exact), plus the
 * edge states: a profile that cannot run, a run on its way, a rebalance with
 * nothing to buy or more than two trades.
 */

import { describe, expect, it } from 'vitest';
import type { RebalanceResultV2, RebalanceTraceStep } from '@/lib/calculations/portfolioRebalancing';
import {
  flowValues,
  leverageTile,
  paycheckTile,
  portfolioTile,
  retirementTile,
  TILE_BLANK,
  TILE_FAILED,
  TILE_NEEDS_ANSWERS,
  TILE_UPDATING,
  tileQuestions,
  tileText,
  TRADES_LINE_BUDGET,
} from '@/lib/calculators/home';
import { LEVERAGE_CALCULATOR } from '@/lib/calculators/leverage/definition';
import { PAYCHECK_CALCULATOR } from '@/lib/calculators/paycheck/definition';
import { PORTFOLIO_CALCULATOR } from '@/lib/calculators/portfolio/definition';
import { RETIREMENT_CALCULATOR } from '@/lib/calculators/retirement/definition';
import { prepareRun } from '@/lib/calculators/runtime';
import type { CalculatorDefinition } from '@/lib/calculators/types';
import { makeGet } from '@/lib/fields/paths';
import type { Write } from '@/lib/fields/types';
import { applyProfileWrites, getDefaultFinancialProfile, isDefaultProfile } from '@/lib/profile/defaults';
import { withDerivedValues } from '@/lib/profile/derived';
import type { FinancialProfile } from '@/lib/profile/types';

function run<E, R>(def: CalculatorDefinition<E, R>, profile: FinancialProfile = getDefaultFinancialProfile()): R {
  const { inputs, errors } = prepareRun(def, profile);
  expect(errors).toEqual({});
  return def.calculate(inputs);
}

const profileWith = (writes: Write[]) => applyProfileWrites(getDefaultFinancialProfile(), writes).profile;
const getOf = (profile: FinancialProfile) => makeGet(withDerivedValues(profile));

const paycheck = run(PAYCHECK_CALCULATOR);
const portfolio = run(PORTFOLIO_CALCULATOR);
const leverage = run(LEVERAGE_CALCULATOR);
const retirement = run(RETIREMENT_CALCULATOR);

describe('the tiles on the default profile', () => {
  it('reads each engine as the drawing does', () => {
    expect(paycheckTile(paycheck.trace)).toEqual({ answer: 'save $1,027', detail: 'of each $2,550' });
    expect(portfolioTile(portfolio)).toEqual({ answer: 'VXUS x5, BND x1', detail: 'with the next $500' });
    expect(leverageTile(leverage.trace)).toEqual({ answer: '202 of 500', detail: 'markets end behind' });
    // A new profile leaves Social Security out: 931 of 1,000 runs (1,000 with it).
    expect(retirementTile(retirement.trace)).toEqual({ answer: '931 of 1,000', detail: 'runs last to 90' });
  });

  it('asks the four questions in the order money moves', () => {
    expect(tileQuestions(getOf(getDefaultFinancialProfile()))).toEqual([
      { id: 'paycheck', question: 'Where should each paycheck go?' },
      { id: 'portfolio', question: 'What should my deposit buy?' },
      { id: 'leverage', question: 'Is a 2x fund worth it?' },
      { id: 'retirement', question: 'Am I on track to retire?' },
    ]);
  });

  it("names the profile's own leverage ratio, and the default's before hydration", () => {
    expect(tileQuestions(getOf(profileWith([{ path: 'strategy.leverageRatio', value: 3 }])))[2].question).toBe(
      'Is a 3x fund worth it?'
    );
    expect(tileQuestions(null)[2].question).toBe('Is a 2x fund worth it?');
  });
});

describe('a changed profile', () => {
  it('follows the take-home and the deposit', () => {
    const changed = profileWith([
      { path: 'income.netPerPaycheck', value: 3000 },
      // The example brokerage account's new cash.
      { path: 'portfolio.newCash', value: [{ id: 'acc-brok', amount: 1000 }] },
    ]);
    const tile = paycheckTile(run(PAYCHECK_CALCULATOR, changed).trace);
    expect(tile.detail).toBe('of each $3,000');
    expect(tile.answer).not.toBe('save $1,027');
    expect(portfolioTile(run(PORTFOLIO_CALCULATOR, changed)).detail).toBe('with the next $1,000');
  });
});

describe('the rebalance tile', () => {
  const steps = portfolio.trace.groups[0].steps;
  const withSteps = (next: RebalanceTraceStep[], deposit = portfolio.totalDeposit): RebalanceResultV2 => ({
    ...portfolio,
    totalDeposit: deposit,
    trace: { ...portfolio.trace, groups: [{ ...portfolio.trace.groups[0], steps: next }] },
  });
  const buy = (ticker: string, shares: number): RebalanceTraceStep => ({ ...steps[0], ticker, shares });

  it('has two buys to start from', () => {
    expect(steps.map((s) => s.phase)).toEqual(['buy', 'buy']);
  });

  it('says nothing to buy, with the deposit, or alone when there is none', () => {
    expect(portfolioTile(withSteps([]))).toEqual({ answer: 'nothing to buy', detail: 'with the next $500' });
    expect(portfolioTile(withSteps([], 0))).toEqual({ answer: 'nothing to buy', detail: '' });
  });

  it('shows one trade alone', () => {
    expect(portfolioTile(withSteps([buy('VXUS', 5)]))).toEqual({ answer: 'VXUS x5', detail: 'with the next $500' });
  });

  it('past two trades, keeps two on the big line and counts the rest in the small one', () => {
    const four = [buy('VXUS', 5), buy('BND', 1), buy('VTI', 2), buy('VNQ', 3)];
    expect(portfolioTile(withSteps(four))).toEqual({ answer: 'VXUS x5, BND x1', detail: '+2 more with the next $500' });
    expect(portfolioTile(withSteps(four, 0))).toEqual({ answer: 'VXUS x5, BND x1', detail: '+2 more' });
  });

  it(`moves the second trade into the count when two would pass ${TRADES_LINE_BUDGET} characters`, () => {
    const long = [buy('VTSAX', 12), buy('VTIAX', 3)];
    expect('VTSAX x12, VTIAX x3'.length).toBeGreaterThan(TRADES_LINE_BUDGET);
    expect(portfolioTile(withSteps(long))).toEqual({ answer: 'VTSAX x12', detail: '+1 more with the next $500' });
  });

  it('marks a sale', () => {
    const sale: RebalanceTraceStep = { ...steps[0], phase: 'sell', ticker: 'VT', shares: 2, proceeds: 750 } as RebalanceTraceStep;
    expect(portfolioTile(withSteps([sale, buy('BND', 1)])).answer).toBe('sell VT x2, BND x1');
  });
});

describe('tileText', () => {
  const answer = () => ({ answer: 'a', detail: 'b' });

  it('shows nothing before the profile has been submitted', () => {
    expect(tileText(null, answer)).toBe(TILE_BLANK);
  });

  it("shows '--' when the profile cannot run, and when the run failed", () => {
    expect(tileText({ errors: { 'person.retirementAge': 'x' }, pending: false, results: 1 }, answer)).toEqual({
      answer: '--',
      detail: 'needs your answers',
    });
    expect(tileText({ errors: { calculation: 'x' }, pending: false, results: 1 }, answer)).toEqual({
      answer: '--',
      detail: 'could not run',
    });
    expect(tileText({ errors: { calculation: 'x', 'person.age': 'y' }, pending: false, results: 1 }, answer)).toBe(
      TILE_NEEDS_ANSWERS
    );
    expect(TILE_FAILED.answer).toBe('--');
  });

  it("says 'updating' while a run is on its way, never the older answer", () => {
    expect(tileText({ errors: {}, pending: true, results: 1 }, answer)).toEqual({ answer: '', detail: 'updating' });
    expect(tileText({ errors: {}, pending: false, results: null }, answer)).toBe(TILE_UPDATING);
  });

  it('shows the answer once the run has landed', () => {
    expect(tileText({ errors: {}, pending: false, results: 1 }, answer)).toEqual({ answer: 'a', detail: 'b' });
  });
});

describe('the flow values', () => {
  it('reads the default profile as the drawing does', () => {
    expect(
      flowValues({
        paycheck: paycheck.trace,
        leverage: leverage.trace,
        retirement: retirement.trace,
        get: getOf(getDefaultFinancialProfile()),
      })
    ).toEqual({
      paycheck: '$2,550 take-home',
      invest: '$1,540 a month',
      rebalance: '$25,000 in 2 accounts',
      leverage: '2x, 40 years',
      retirement: 'retire at 65',
    });
  });

  it('leaves a value out until its source is there', () => {
    expect(flowValues({ paycheck: null, leverage: null, retirement: null, get: null })).toEqual({
      paycheck: null,
      invest: null,
      rebalance: null,
      leverage: null,
      retirement: null,
    });
  });
});

describe('a profile that cannot run', () => {
  it('fails the retirement rule when the age passes the retirement age', () => {
    const late = profileWith([{ path: 'person.age', value: 70 }]);
    expect(Object.keys(prepareRun(RETIREMENT_CALCULATOR, late).errors).length).toBeGreaterThan(0);
  });
});

describe('isDefaultProfile', () => {
  it('is true for the default, also once saved, and false once anything is changed or answered', () => {
    const fresh = getDefaultFinancialProfile();
    expect(isDefaultProfile(fresh)).toBe(true);
    expect(isDefaultProfile({ ...fresh, updatedAt: 123 })).toBe(true);
    expect(isDefaultProfile(profileWith([{ path: 'income.netPerPaycheck', value: 3000 }]))).toBe(false);
    // Answered at the default value: the answer itself is saved.
    expect(isDefaultProfile({ ...fresh, provided: ['person.age'] })).toBe(false);
  });
});
