/**
 * The rebalancer page's math lines, read from the engine's trace. The
 * artboard example (Roth IRA $500, Brokerage $1,000; US 55, Intl 20, Bonds
 * 20, REITs 5) is worked by hand in the comments; every string is exact.
 */

import { describe, expect, it } from 'vitest';
import {
  rebalancePortfolioV2,
  type RebalanceInputsV2,
  type RebalanceResultV2,
  type RebalanceTraceBuy,
  type RebalanceTraceSell,
} from '@/lib/calculations/portfolioRebalancing';
import {
  afterRows,
  allocationPercent,
  buyLines,
  cashSumLine,
  classLabel,
  classOrder,
  classShortLabel,
  combinedLabel,
  driftLabel,
  driftLine,
  gapRows,
  hasTrades,
  heldLabel,
  heldSumLine,
  holdingLine,
  investedLabel,
  labelled,
  money,
  plain,
  planAccounts,
  planMathLines,
  planText,
  sellLines,
  shareCount,
  targetsSumLine,
  targetsTotal,
  taxTag,
  taxableSalesText,
} from '@/lib/calculators/portfolio/traceLines';

const EXAMPLE: RebalanceInputsV2 = {
  setupMode: 'multi-shared',
  mode: 'whole',
  allowTaxableSelling: false,
  showPlacementAdvice: true,
  securities: [
    { id: 'vti', ticker: 'VTI', price: 375, assetClass: 'us-stock' },
    { id: 'vxus', ticker: 'VXUS', price: 85, assetClass: 'intl-stock' },
    { id: 'bnd', ticker: 'BND', price: 70, assetClass: 'bonds' },
    { id: 'vnq', ticker: 'VNQ', price: 90, assetClass: 'reits' },
  ],
  classTargets: [
    { accountId: null, assetClass: 'us-stock', target: 0.55 },
    { accountId: null, assetClass: 'intl-stock', target: 0.2 },
    { accountId: null, assetClass: 'bonds', target: 0.2 },
    { accountId: null, assetClass: 'reits', target: 0.05 },
  ],
  accounts: [
    { id: 'roth', name: 'Roth IRA', accountType: 'tax-free', deposit: 500 },
    { id: 'brk', name: 'Brokerage', accountType: 'taxable', deposit: 1000 },
  ],
  holdings: [
    { id: 'r-vti', accountId: 'roth', securityId: 'vti', shares: 12 },
    { id: 'r-vxus', accountId: 'roth', securityId: 'vxus', shares: 10 },
    { id: 'r-bnd', accountId: 'roth', securityId: 'bnd', shares: 0 },
    { id: 'b-vti', accountId: 'brk', securityId: 'vti', shares: 20 },
    { id: 'b-vnq', accountId: 'brk', securityId: 'vnq', shares: 5 },
  ],
};

const run = (patch: Partial<RebalanceInputsV2> = {}): RebalanceResultV2 => rebalancePortfolioV2({ ...EXAMPLE, ...patch });
const steps = (r: RebalanceResultV2) => r.trace.groups.flatMap((g) => g.steps);

describe('formats', () => {
  it('prints money in whole dollars unless it has cents', () => {
    expect(money(8140.000000000001)).toBe('$8,140');
    expect(money(3759.62)).toBe('$3,759.62');
    expect(money(0)).toBe('$0');
  });

  it('prints formula numbers with at most two decimals, and shares at the trace precision', () => {
    expect(plain(3860.0000001)).toBe('3,860');
    expect(plain(70.5)).toBe('70.5');
    expect(shareCount(10, 0)).toBe('10');
    expect(shareCount(10.29331, 4)).toBe('10.2933');
    expect(allocationPercent(0.2)).toBe('20.0%');
  });

  it('labels classes long, short and custom, and orders them canonically', () => {
    expect(classLabel('us-stock')).toBe('US stocks');
    expect(classShortLabel('intl-stock')).toBe('Intl');
    expect(classLabel('cac-1', [{ id: 'cac-1', label: 'Crypto' }])).toBe('Crypto');
    expect(classShortLabel('cac-1', [{ id: 'cac-1', label: 'Crypto' }])).toBe('Crypto');
    expect(classOrder(['zzz', 'cac-1', 'reits', 'us-stock'], [{ id: 'cac-1', label: 'Crypto' }])).toEqual([
      'us-stock',
      'reits',
      'cac-1',
      'zzz',
    ]);
  });

  it('labels the first line of a row for the panel', () => {
    expect(labelled('US', [{ expression: '55% x $14,800', result: '$8,140' }, 'next'])).toEqual([
      { expression: 'US: 55% x $14,800', result: '$8,140' },
      'next',
    ]);
    expect(labelled('REITs', ['nothing invested'])).toEqual(['REITs: nothing invested']);
  });

  it('tags accounts by tax type in lower case', () => {
    expect(taxTag('tax-free')).toBe('tax-free');
    expect(taxTag('taxable')).toBe('taxable');
    expect(taxTag('tax-deferred')).toBe('tax-deferred');
  });
});

describe('input echoes', () => {
  it('writes a holding as shares x price = value', () => {
    expect(holdingLine(12, 375)).toBe('12 x $375 = $4,500');
    expect(holdingLine(0, 70)).toBe('0 x $70 = $0');
    expect(holdingLine(1.5, 10.25)).toBe('1.5 x $10.25 = $15.38');
  });

  it('sums the targets, in the warning tone when they miss 100%', () => {
    expect(targetsTotal([0.55, 0.2, 0.2, 0.05])).toBeCloseTo(1, 10);
    expect(targetsSumLine([0.55, 0.2, 0.2, 0.05], true)).toEqual({
      expression: '55% + 20% + 20% + 5%',
      result: '100%',
      tone: 'default',
    });
    expect(targetsSumLine([0.9, 0.2, 0.2], false)).toEqual({ expression: '90% + 20% + 20%', result: '130%', tone: 'warning' });
    expect(targetsSumLine([], false)).toMatchObject({ expression: '0%' });
  });
});

describe('the artboard example', () => {
  const result = run();
  const group = result.trace.groups[0];

  it('carries $13,300 held and $14,800 combined on the wires', () => {
    // Held: 12 x 375 + 10 x 85 + 20 x 375 + 5 x 90 = 13,300; cash 500 + 1,000.
    expect(heldLabel(group)).toBe('$13,300');
    expect(combinedLabel(group)).toBe('$13,300 + $1,500 = $14,800');
    expect(heldSumLine([4500, 850, 0, 7500, 450], group)).toEqual({
      expression: '$4,500 + $850 + $0 + $7,500 + $450',
      result: '$13,300',
    });
    expect(heldSumLine([], group)).toMatchObject({ expression: '$0' });
    expect(cashSumLine(result.trace, group)).toEqual({ expression: '$500 + $1,000', result: '$1,500' });
  });

  it('gives each class its gap: US over $3,860, the rest short', () => {
    const rows = gapRows(group);
    expect(rows.map((r) => [r.label, r.status, r.text])).toEqual([
      ['US', 'over', 'over $3,860'],
      ['Intl', 'short', 'short $2,110'],
      ['Bonds', 'short', 'short $2,960'],
      ['REITs', 'short', 'short $290'],
    ]);
    // 55% of 14,800 = 8,140; 8,140 - 12,000 = -3,860.
    expect(rows[0].lines).toEqual([
      { expression: '55% x $14,800', result: '$8,140' },
      { expression: '$8,140 - $12,000 held', result: 'over $3,860', tone: 'warning' },
    ]);
    // 20% of 14,800 = 2,960; 2,960 - 850 = 2,110.
    expect(rows[1].lines[1]).toEqual({ expression: '$2,960 - $850 held', result: 'short $2,110', tone: 'default' });
  });

  it('lists the trades per account in trace order with their amounts', () => {
    const accounts = planAccounts(result);
    expect(accounts.map((a) => [a.name, a.tag, a.cashLeft])).toEqual([
      ['Roth IRA', 'tax-free', '$25'],
      ['Brokerage', 'taxable', '$65'],
    ]);
    expect(accounts[0].trades.map((t) => [t.label, t.amount])).toEqual([
      ['Sell VTI x10', '+$3,750'],
      ['Buy VXUS x13', '$1,105'],
      ['Buy BND x42', '$2,940'],
      ['Buy VNQ x2', '$180'],
    ]);
    expect(accounts[1].trades.map((t) => [t.label, t.amount, t.openedPosition])).toEqual([['Buy VXUS x11', '$935', true]]);
    expect(hasTrades(result)).toBe(true);
    expect(taxableSalesText(result)).toBeNull();
  });

  it('explains the sale: floor( 3,860 / 375 ) = 10, no tax in the Roth', () => {
    expect(planAccounts(result)[0].trades[0].lines).toEqual([
      { expression: 'US over', result: '$3,860', equals: false },
      { expression: 'floor( 3,860 / 375 )', result: '10' },
      { expression: '10 x $375', result: '$3,750', after: 'freed' },
      'Roth IRA: no tax on a sale',
    ]);
  });

  it('explains the purchase: floor( min(1,000, 2,110) / 85 ) = 11, a new position', () => {
    expect(planAccounts(result)[1].trades[0].lines).toEqual([
      { expression: 'Intl short', result: '$2,110', equals: false },
      { expression: 'floor( min(1,000, 2,110) / 85 )', result: '11' },
      { expression: '11 x $85', result: '$935' },
      'new VXUS position in Brokerage',
      { expression: 'cash left', result: '$65', equals: false },
    ]);
    // The Roth's VXUS: 3,750 + 500 = 4,250 cash; 2,110 - 935 = 1,175 short; 13 x 85 = 1,105.
    expect(planAccounts(result)[0].trades[1].lines[1]).toEqual({
      expression: 'floor( min(4,250, 1,175) / 85 )',
      result: '13',
    });
  });

  it('carries $14,710 invested and $90 cash, and the shares after', () => {
    expect(investedLabel(result)).toBe('$14,710 invested, $90 cash');
    const rows = afterRows(result.trace);
    expect(rows.map((r) => [r.label, r.share, r.targetText])).toEqual([
      ['US', '56.1%', '55%'],
      ['Intl', '19.6%', '20%'],
      ['Bonds', '20.0%', '20%'],
      ['REITs', '4.3%', '5%'],
    ]);
    // US: 22 x 375 = 8,250 of 14,710.
    expect(rows[0].lines).toEqual([{ expression: '$8,250 / $14,710', result: '56.1%' }]);
    expect(rows[0].target).toBe(0.55);
  });

  it('leaves a heading line alone when labelling', () => {
    expect(labelled('US', [{ heading: 'h' }, 'x'])).toEqual([{ heading: 'h' }, 'x']);
  });

  it('prints the drift header and its math', () => {
    expect(driftLabel(result)).toBe('off target 70.5% -> 2.2%');
    expect(driftLine(result)).toEqual({ expression: 'off target = sum of |share - target|', result: '70.5% -> 2.2%' });
  });

  it('groups the math per trade in the order the engine made them, numbered', () => {
    const lines = planMathLines(result, planAccounts(result));
    const headings = lines.filter((l): l is { heading: string } => typeof l === 'object' && 'heading' in l).map((l) => l.heading);
    // The trace's order: the sell phase, then the buys, the brokerage's VXUS between the Roth's.
    expect(headings).toEqual([
      '1  Roth IRA  sell VTI',
      '2  Brokerage  buy VXUS',
      '3  Roth IRA  buy VXUS',
      '4  Roth IRA  buy BND',
      '5  Roth IRA  buy VNQ',
    ]);
    expect(headings[0]).toBe('1  Roth IRA  sell VTI');
    expect(lines.slice(0, 5)).toEqual([
      { heading: '1  Roth IRA  sell VTI' },
      { expression: 'US over', result: '$3,860', equals: false },
      { expression: 'floor( 3,860 / 375 )', result: '10' },
      { expression: '10 x $375', result: '$3,750', after: 'freed' },
      'Roth IRA: no tax on a sale',
    ]);
  });

  it('copies the plan as plain text', () => {
    expect(planText(planAccounts(result), result)).toBe(
      [
        'Roth IRA (tax-free)',
        'SELL VTI x10  +$3,750',
        'BUY VXUS x13  $1,105',
        'BUY BND x42  $2,940',
        'BUY VNQ x2  $180',
        '$25 left',
        'Brokerage (taxable)',
        'BUY VXUS x11  $935',
        '$65 left',
      ].join('\n')
    );
  });
});

describe('other runs', () => {
  it('words a capped sale and a taxable one', () => {
    // US at 100% held entirely in the brokerage, targets 10/90: the sale is capped at the 4 shares held.
    const result = run({
      allowTaxableSelling: true,
      classTargets: [
        { accountId: null, assetClass: 'us-stock', target: 0.1 },
        { accountId: null, assetClass: 'bonds', target: 0.9 },
      ],
      accounts: [{ id: 'brk', name: 'Brokerage', accountType: 'taxable', deposit: 0 }],
      holdings: [
        { id: 'b-vti', accountId: 'brk', securityId: 'vti', shares: 4 },
        { id: 'b-bnd', accountId: 'brk', securityId: 'bnd', shares: 0 },
      ],
    });
    const sell = steps(result).find((s): s is RebalanceTraceSell => s.phase === 'sell')!;
    expect(sell.cappedByHolding).toBe(false);
    const capped: RebalanceTraceSell = { ...sell, cappedByHolding: true, sharesHeld: 3, shares: 3, proceeds: 1125 };
    expect(sellLines(capped, 'Brokerage', 0)[1]).toEqual({ expression: 'floor( min(1,350 / 375, 3 held) )', result: '3' });
    expect(sellLines(sell, 'Brokerage', 0)[3]).toBe('Brokerage: taxable sale');
    expect(taxableSalesText(result)).toBe('$1,125 of sales in taxable');
    expect(planText(planAccounts(result), result).split('\n').pop()).toBe('$1,125 of sales in taxable');
    expect(planMathLines(result, planAccounts(result)).pop()).toEqual({ heading: '$1,125 of sales in taxable' });
  });

  it('words fractional rounding to four places', () => {
    const result = run({ mode: 'fractional' });
    const sell = steps(result).find((s): s is RebalanceTraceSell => s.phase === 'sell')!;
    // 3,860 / 375 = 10.29333...
    expect(sellLines(sell, 'Roth IRA', 4)[1]).toEqual({ expression: '3,860 / 375 rounded down to 4 places', result: '10.2933' });
    const buy = steps(result).find((s): s is RebalanceTraceBuy => s.phase === 'buy')!;
    expect(buyLines(buy, 'Brokerage', 4)[1].valueOf()).toMatchObject({ result: shareCount(buy.shares, 4) });
    expect((buyLines(buy, 'Brokerage', 4)[1] as { expression: string }).expression).toMatch(/rounded down to 4 places$/);
    expect(planAccounts(result)[0].trades[0].amount).toBe('+$3,859.99');
  });

  it('shows a held class with no target as "no target" and leaves out one with nothing held', () => {
    const result = run({
      classTargets: [
        { accountId: null, assetClass: 'us-stock', target: 0.6 },
        { accountId: null, assetClass: 'intl-stock', target: 0.4 },
        { accountId: null, assetClass: 'cash', target: 0 },
      ],
    });
    const rows = gapRows(result.trace.groups[0]);
    expect(rows.map((r) => r.assetClass)).toEqual(['us-stock', 'intl-stock', 'reits']);
    const reits = rows.find((r) => r.assetClass === 'reits')!;
    expect(reits).toMatchObject({ status: 'none', text: 'no target' });
    expect(reits.lines).toEqual([
      { expression: 'REITs held', result: '$450', equals: false, after: 'with no target, not traded' },
    ]);
    expect(afterRows(result.trace).find((r) => r.assetClass === 'reits')?.targetText).toBe('no target');
  });

  it('reads "on target" for a class whose gap rounds to $0', () => {
    const result = run({
      classTargets: [
        { accountId: null, assetClass: 'us-stock', target: 1 },
      ],
      accounts: [{ id: 'roth', name: 'Roth IRA', accountType: 'tax-free', deposit: 0 }],
      holdings: [{ id: 'r-vti', accountId: 'roth', securityId: 'vti', shares: 2 }],
    });
    const [row] = gapRows(result.trace.groups[0]);
    expect(row).toMatchObject({ status: 'even', text: 'on target' });
    expect(hasTrades(result)).toBe(false);
    expect(planText(planAccounts(result), result)).toBe('Nothing to trade.');
    expect(planAccounts(result)).toEqual([]);
  });

  it('keeps an account with new cash but no trades, and says nothing was invested', () => {
    // $50 cannot buy one $375 share.
    const result = run({
      classTargets: [{ accountId: null, assetClass: 'us-stock', target: 1 }],
      accounts: [{ id: 'roth', name: 'Roth IRA', accountType: 'tax-free', deposit: 50 }],
      holdings: [{ id: 'r-vti', accountId: 'roth', securityId: 'vti', shares: 0 }],
    });
    const accounts = planAccounts(result);
    expect(accounts).toEqual([{ accountId: 'roth', name: 'Roth IRA', tag: 'tax-free', trades: [], cashLeft: '$50' }]);
    expect(planMathLines(result, accounts)).toEqual([{ heading: 'Roth IRA  no trades, $50 left' }]);
    expect(afterRows(result.trace)[0].lines).toEqual(['nothing invested']);
    expect(investedLabel(result)).toBe('$0 invested, $50 cash');
  });

  it('prints a blank ticker as a question mark', () => {
    const result = run({
      securities: EXAMPLE.securities.map((s) => (s.id === 'vxus' ? { ...s, ticker: '' } : s)),
    });
    const brokerage = planAccounts(result)[1];
    expect(brokerage.trades[0].label).toBe('Buy ? x11');
    expect(brokerage.trades[0].lines).toContain('new ? position in Brokerage');
  });
});
