import { describe, it, expect } from 'vitest';
import {
  rebalancePortfolioV2,
  type RebalanceInputsV2,
  type RebalanceResultV2,
  type RebalanceTraceBuy,
  type RebalanceTraceSell,
} from '@/lib/calculations/portfolioRebalancing';

// The trace records the engine's own numbers as it runs. These tests check
// them against hand-worked runs and against the result totals.

const sells = (r: RebalanceResultV2): RebalanceTraceSell[] =>
  r.trace.groups.flatMap(g => g.steps).filter((s): s is RebalanceTraceSell => s.phase === 'sell');
const buys = (r: RebalanceResultV2): RebalanceTraceBuy[] =>
  r.trace.groups.flatMap(g => g.steps).filter((s): s is RebalanceTraceBuy => s.phase === 'buy');
const gapOf = (r: RebalanceResultV2, cls: string) =>
  r.trace.groups[0].classes.find(c => c.assetClass === cls)!;

/** Two accounts, portfolio-wide targets: the example shown to the owner. */
const TWO_ACCOUNTS: RebalanceInputsV2 = {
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
    { id: 'b-vxus', accountId: 'brk', securityId: 'vxus', shares: 0 },
    { id: 'b-bnd', accountId: 'brk', securityId: 'bnd', shares: 0 },
    { id: 'b-vnq', accountId: 'brk', securityId: 'vnq', shares: 5 },
  ],
};

/** One taxable account: VTI 20 @ 375, VXUS 15 @ 85, BND 0 @ 70; 60/20/20; $500. */
function singleAccount(overrides: Partial<RebalanceInputsV2> = {}): RebalanceInputsV2 {
  return {
    setupMode: 'single',
    mode: 'whole',
    allowTaxableSelling: false,
    showPlacementAdvice: false,
    securities: [
      { id: 'vti', ticker: 'VTI', price: 375, assetClass: 'us-stock' },
      { id: 'vxus', ticker: 'VXUS', price: 85, assetClass: 'intl-stock' },
      { id: 'bnd', ticker: 'BND', price: 70, assetClass: 'bonds' },
    ],
    classTargets: [
      { accountId: null, assetClass: 'us-stock', target: 0.6 },
      { accountId: null, assetClass: 'intl-stock', target: 0.2 },
      { accountId: null, assetClass: 'bonds', target: 0.2 },
    ],
    accounts: [{ id: 'a1', name: 'Brokerage', accountType: 'taxable', deposit: 500 }],
    holdings: [
      { id: 'h-vti', accountId: 'a1', securityId: 'vti', shares: 20 },
      { id: 'h-vxus', accountId: 'a1', securityId: 'vxus', shares: 15 },
      { id: 'h-bnd', accountId: 'a1', securityId: 'bnd', shares: 0 },
    ],
    ...overrides,
  };
}

describe('rebalance trace — two accounts, portfolio-wide targets (whole shares)', () => {
  const r = rebalancePortfolioV2(TWO_ACCOUNTS);

  it('still produces the known result', () => {
    expect(r.totalValueBefore).toBe(13300);
    expect(r.totalValueAfter).toBe(14710);
    expect(r.cashLeftover).toBe(90);
    expect(r.totalSpent).toBe(1105 + 2940 + 180 + 935);
    expect(r.totalReceived).toBe(3750);
  });

  it('records one portfolio-wide group: 13,300 held + 1,500 cash = 14,800', () => {
    expect(r.trace.mode).toBe('whole');
    expect(r.trace.shareDecimals).toBe(0);
    expect(r.trace.groups).toHaveLength(1);
    const g = r.trace.groups[0];
    expect(g.groupId).toBeNull();
    expect(g.valueHeld).toBe(13300);
    expect(g.newCash).toBe(1500);
    expect(g.combinedTotal).toBe(14800);
  });

  it('records each class gap in engine order', () => {
    expect(r.trace.groups[0].classes.map(c => c.assetClass))
      .toEqual(['us-stock', 'intl-stock', 'bonds', 'reits']);
    // 0.55 × 14,800 = 8,140 vs 12,000 held (VTI 32 × 375): over by 3,860.
    const us = gapOf(r, 'us-stock');
    expect(us.targetFraction).toBe(0.55);
    expect(us.targetDollars).toBeCloseTo(8140, 9);
    expect(us.held).toBe(12000);
    expect(us.gap).toBeCloseTo(-3860, 9);
    // 0.20 × 14,800 = 2,960 vs 850 held (VXUS 10 × 85): short 2,110.
    expect(gapOf(r, 'intl-stock')).toEqual({
      assetClass: 'intl-stock', targetFraction: 0.2, targetDollars: 2960, held: 850, gap: 2110,
    });
    // 2,960 vs 0: short 2,960.
    expect(gapOf(r, 'bonds')).toEqual({
      assetClass: 'bonds', targetFraction: 0.2, targetDollars: 2960, held: 0, gap: 2960,
    });
    // 0.05 × 14,800 = 740 vs 450 (VNQ 5 × 90): short 290.
    expect(gapOf(r, 'reits')).toEqual({
      assetClass: 'reits', targetFraction: 0.05, targetDollars: 740, held: 450, gap: 290,
    });
  });

  it('records the steps in engine order: one sell, then four buys', () => {
    const steps = r.trace.groups[0].steps;
    expect(steps.map(s => [s.phase, s.accountId, s.ticker, s.shares])).toEqual([
      ['sell', 'roth', 'VTI', 10],
      ['buy', 'brk', 'VXUS', 11],
      ['buy', 'roth', 'VXUS', 13],
      ['buy', 'roth', 'BND', 42],
      ['buy', 'roth', 'VNQ', 2],
    ]);
  });

  it('records the sale: floor(3,860 / 375) = 10 VTI from the Roth, not taxable', () => {
    // us-stock sells tax-advantaged first; the Roth is the only one.
    const [s] = sells(r);
    expect(s.accountId).toBe('roth');
    expect(s.holdingId).toBe('r-vti');
    expect(s.overweight).toBeCloseTo(3860, 9);
    expect(s.price).toBe(375);
    expect(s.rawShares).toBeCloseTo(10.293333, 6);
    expect(s.sharesHeld).toBe(12);
    expect(s.cappedByHolding).toBe(false);
    expect(s.shares).toBe(10);
    expect(s.proceeds).toBe(3750);
    expect(s.taxable).toBe(false);
    expect(s.cashBefore).toBe(500);
    expect(s.cashAfter).toBe(4250);
  });

  it('records each buy with the cash and shortfall it saw', () => {
    const [b1, b2, b3, b4] = buys(r);
    // intl prefers taxable: floor(min(1,000, 2,110) / 85) = 11, cost 935.
    expect(b1).toMatchObject({
      accountId: 'brk', holdingId: 'b-vxus', openedPosition: false,
      cashBefore: 1000, shortfall: 2110, price: 85, shares: 11, cost: 935, cashAfter: 65,
    });
    expect(b1.rawShares).toBeCloseTo(1000 / 85, 12);
    // Then the Roth: shortfall 2,960 − (850 + 935) = 1,175; floor(min(4,250, 1,175) / 85) = 13.
    expect(b2).toMatchObject({
      accountId: 'roth', holdingId: 'r-vxus', openedPosition: false,
      cashBefore: 4250, shortfall: 1175, price: 85, shares: 13, cost: 1105, cashAfter: 3145,
    });
    expect(b2.rawShares).toBeCloseTo(1175 / 85, 12);
    // bonds prefer tax-deferred (none), then tax-free: floor(min(3,145, 2,960) / 70) = 42.
    expect(b3).toMatchObject({
      accountId: 'roth', holdingId: 'r-bnd', openedPosition: false,
      cashBefore: 3145, shortfall: 2960, price: 70, shares: 42, cost: 2940, cashAfter: 205,
    });
    // reits: the Roth holds none, so the engine opens VNQ there: floor(min(205, 290) / 90) = 2.
    expect(b4).toMatchObject({
      accountId: 'roth', holdingId: 'opened:roth:vnq', openedPosition: true,
      cashBefore: 205, shortfall: 290, price: 90, shares: 2, cost: 180, cashAfter: 25,
    });
    expect(b4.sharesByCash).toBeCloseTo(205 / 90, 12);
    expect(b4.sharesByShortfall).toBeCloseTo(290 / 90, 12);
  });

  it('records cash left per account and the allocation after', () => {
    expect(r.trace.accountsEnd).toEqual([
      { accountId: 'roth', deposit: 500, cashLeft: 25 },
      { accountId: 'brk', deposit: 1000, cashLeft: 65 },
    ]);
    const [after] = r.trace.after;
    expect(after.groupId).toBeNull();
    expect(after.investedTotal).toBe(14710);
    expect(after.classes.map(c => [c.assetClass, c.dollars])).toEqual([
      ['us-stock', 8250], ['intl-stock', 2890], ['bonds', 2940], ['reits', 630],
    ]);
    expect(after.classes[0].fraction).toBeCloseTo(8250 / 14710, 12);
    expect(after.classes[3].fraction).toBeCloseTo(630 / 14710, 12);
  });
});

describe('rebalance trace — one account', () => {
  it('whole shares: buys 5 VXUS then 1 BND from $500', () => {
    const r = rebalancePortfolioV2(singleAccount());
    const g = r.trace.groups[0];
    // 7,500 + 1,275 held + 500 cash = 9,275.
    expect(g.valueHeld).toBe(8775);
    expect(g.newCash).toBe(500);
    expect(g.combinedTotal).toBe(9275);
    expect(gapOf(r, 'us-stock').gap).toBeCloseTo(-1935, 9); // 5,565 − 7,500
    expect(gapOf(r, 'intl-stock').gap).toBeCloseTo(580, 9);  // 1,855 − 1,275
    expect(gapOf(r, 'bonds').gap).toBeCloseTo(1855, 9);      // 1,855 − 0
    // Taxable selling is off, so the overweight VTI is not sold.
    expect(sells(r)).toEqual([]);
    const [b1, b2] = buys(r);
    expect(buys(r)).toHaveLength(2);
    // floor(min(500, 580) / 85) = 5
    expect(b1).toMatchObject({ ticker: 'VXUS', cashBefore: 500, price: 85, shares: 5, cost: 425, cashAfter: 75 });
    expect(b1.shortfall).toBeCloseTo(580, 9);
    // floor(min(75, 1,855) / 70) = 1
    expect(b2).toMatchObject({ ticker: 'BND', cashBefore: 75, price: 70, shares: 1, cost: 70, cashAfter: 5 });
    expect(b2.shortfall).toBeCloseTo(1855, 9);
    expect(r.trace.accountsEnd).toEqual([{ accountId: 'a1', deposit: 500, cashLeft: 5 }]);
  });

  it('fractional shares: floors to 4 decimals and leaves under a cent', () => {
    const r = rebalancePortfolioV2(singleAccount({ mode: 'fractional' }));
    expect(r.trace.mode).toBe('fractional');
    expect(r.trace.shareDecimals).toBe(4);
    // floor(min(500, 580) / 85, 4 dp) = floor(5.88235…) = 5.8823; cost 499.9955.
    const [b1] = buys(r);
    expect(buys(r)).toHaveLength(1);
    expect(b1.rawShares).toBeCloseTo(500 / 85, 12);
    expect(b1.shares).toBe(5.8823);
    expect(b1.cost).toBeCloseTo(499.9955, 9);
    expect(b1.cashAfter).toBeCloseTo(0.0045, 9);
    // 0.0045 left is under the half-cent floor, so bonds get nothing.
    expect(r.trace.accountsEnd[0].cashLeft).toBeCloseTo(0.0045, 9);
  });

  it('taxable selling: sells 5 VTI as a tax event, then buys 6 VXUS and 26 BND', () => {
    const r = rebalancePortfolioV2(singleAccount({ allowTaxableSelling: true }));
    const [s] = sells(r);
    expect(sells(r)).toHaveLength(1);
    // floor(1,935 / 375) = floor(5.16) = 5, proceeds 1,875.
    expect(s.overweight).toBeCloseTo(1935, 9);
    expect(s.rawShares).toBeCloseTo(5.16, 9);
    expect(s).toMatchObject({
      ticker: 'VTI', price: 375, sharesHeld: 20, cappedByHolding: false,
      shares: 5, proceeds: 1875, taxable: true, cashBefore: 500, cashAfter: 2375,
    });
    const [b1, b2] = buys(r);
    expect(buys(r)).toHaveLength(2);
    // floor(min(2,375, 580) / 85) = 6, cost 510.
    expect(b1).toMatchObject({ ticker: 'VXUS', cashBefore: 2375, shares: 6, cost: 510, cashAfter: 1865 });
    // floor(min(1,865, 1,855) / 70) = 26, cost 1,820.
    expect(b2).toMatchObject({ ticker: 'BND', cashBefore: 1865, shares: 26, cost: 1820, cashAfter: 45 });
    expect(b2.shortfall).toBeCloseTo(1855, 9);
    expect(r.taxEventDollars).toBe(1875);
    expect(r.trace.accountsEnd[0].cashLeft).toBe(45);
  });

  it('marks a sale capped by the shares held', () => {
    // us-stock 0.10 of 1,100 = 110 vs 1,100 held: 990 over. us-stock trims
    // tax-deferred first, where only 1 VTI sits.
    const r = rebalancePortfolioV2({
      setupMode: 'multi-shared', mode: 'whole', allowTaxableSelling: false, showPlacementAdvice: false,
      securities: [
        { id: 'vti', ticker: 'VTI', price: 100, assetClass: 'us-stock' },
        { id: 'bnd', ticker: 'BND', price: 50, assetClass: 'bonds' },
      ],
      classTargets: [
        { accountId: null, assetClass: 'us-stock', target: 0.1 },
        { accountId: null, assetClass: 'bonds', target: 0.9 },
      ],
      accounts: [
        { id: 'roth', name: 'Roth', accountType: 'tax-free', deposit: 0 },
        { id: 'trad', name: 'Trad', accountType: 'tax-deferred', deposit: 0 },
      ],
      holdings: [
        { id: 'r-vti', accountId: 'roth', securityId: 'vti', shares: 10 },
        { id: 'r-bnd', accountId: 'roth', securityId: 'bnd', shares: 0 },
        { id: 't-vti', accountId: 'trad', securityId: 'vti', shares: 1 },
        { id: 't-bnd', accountId: 'trad', securityId: 'bnd', shares: 0 },
      ],
    });
    const [s1, s2] = sells(r);
    expect(sells(r)).toHaveLength(2);
    // Trad: min(990 / 100, 1) = 1.
    expect(s1.accountId).toBe('trad');
    expect(s1.overweight).toBeCloseTo(990, 9);
    expect(s1.rawShares).toBeCloseTo(9.9, 9);
    expect(s1).toMatchObject({ sharesHeld: 1, cappedByHolding: true, shares: 1, proceeds: 100 });
    // Roth: 110 − 1,000 → 890 over; floor(8.9) = 8.
    expect(s2.accountId).toBe('roth');
    expect(s2.overweight).toBeCloseTo(890, 9);
    expect(s2).toMatchObject({ sharesHeld: 10, cappedByHolding: false, shares: 8, proceeds: 800 });
  });
});

// ----------------------------------------------------------------------------
// Consistency: the trace adds up to the result, for a spread of inputs.
// ----------------------------------------------------------------------------

const VARIED: Array<[string, RebalanceInputsV2]> = [
  ['two accounts, whole', TWO_ACCOUNTS],
  ['two accounts, fractional', { ...TWO_ACCOUNTS, mode: 'fractional' }],
  ['two accounts, taxable selling', { ...TWO_ACCOUNTS, allowTaxableSelling: true }],
  ['single, whole', singleAccount()],
  ['single, fractional, taxable selling', singleAccount({ mode: 'fractional', allowTaxableSelling: true })],
  ['multi-shared, trim from trad before taxable', {
    setupMode: 'multi-shared', mode: 'whole', allowTaxableSelling: true, showPlacementAdvice: false,
    securities: [
      { id: 'vti', ticker: 'VTI', price: 100, assetClass: 'us-stock' },
      { id: 'bnd', ticker: 'BND', price: 100, assetClass: 'bonds' },
    ],
    classTargets: [
      { accountId: null, assetClass: 'us-stock', target: 0.3 },
      { accountId: null, assetClass: 'bonds', target: 0.7 },
    ],
    accounts: [
      { id: 'taxable', name: 'Taxable', accountType: 'taxable', deposit: 0 },
      { id: 'trad', name: 'Trad IRA', accountType: 'tax-deferred', deposit: 0 },
    ],
    holdings: [
      { id: 'h1', accountId: 'taxable', securityId: 'vti', shares: 9 },
      { id: 'h2', accountId: 'trad', securityId: 'vti', shares: 3 },
      { id: 'h3', accountId: 'taxable', securityId: 'bnd', shares: 0 },
      { id: 'h4', accountId: 'trad', securityId: 'bnd', shares: 1 },
    ],
  }],
  ['multi-shared, fresh account opens a position', {
    setupMode: 'multi-shared', mode: 'whole', allowTaxableSelling: false, showPlacementAdvice: false,
    securities: [
      { id: 'vti', ticker: 'VTI', price: 100, assetClass: 'us-stock' },
      { id: 'bnd', ticker: 'BND', price: 80, assetClass: 'bonds' },
    ],
    classTargets: [
      { accountId: null, assetClass: 'us-stock', target: 0.5 },
      { accountId: null, assetClass: 'bonds', target: 0.5 },
    ],
    accounts: [
      { id: 'brokerage', name: 'Brokerage', accountType: 'taxable', deposit: 0 },
      { id: 'roth', name: 'Fresh Roth IRA', accountType: 'tax-free', deposit: 7000 },
    ],
    holdings: [{ id: 'h1', accountId: 'brokerage', securityId: 'vti', shares: 70 }],
  }],
  ['multi-unique, fractional', {
    setupMode: 'multi-unique', mode: 'fractional', allowTaxableSelling: true, showPlacementAdvice: false,
    securities: [
      { id: 'vti', ticker: 'VTI', price: 101.37, assetClass: 'us-stock' },
      { id: 'bnd', ticker: 'BND', price: 72.13, assetClass: 'bonds' },
    ],
    classTargets: [
      { accountId: 'a1', assetClass: 'us-stock', target: 0.7 },
      { accountId: 'a1', assetClass: 'bonds', target: 0.3 },
      { accountId: 'a2', assetClass: 'bonds', target: 1 },
    ],
    accounts: [
      { id: 'a1', name: 'A', accountType: 'taxable', deposit: 333.33 },
      { id: 'a2', name: 'B', accountType: 'tax-free', deposit: 517.5 },
    ],
    holdings: [
      { id: 'h1', accountId: 'a1', securityId: 'vti', shares: 3.5 },
      { id: 'h2', accountId: 'a1', securityId: 'bnd', shares: 9 },
      { id: 'h3', accountId: 'a2', securityId: 'vti', shares: 5 },
      { id: 'h4', accountId: 'a2', securityId: 'bnd', shares: 2.25 },
    ],
  }],
];

describe('rebalance trace — consistency with the result', () => {
  it.each(VARIED)('%s', (_name, inputs) => {
    const r = rebalancePortfolioV2(inputs);
    const b = buys(r);
    const s = sells(r);

    // Summed in engine order, the traced trades equal the totals exactly.
    expect(b.reduce((t, x) => t + x.cost, 0)).toBe(r.totalSpent);
    expect(s.reduce((t, x) => t + x.proceeds, 0)).toBe(r.totalReceived);
    expect(s.filter(x => x.taxable).reduce((t, x) => t + x.proceeds, 0)).toBe(r.taxEventDollars);

    for (const a of r.accounts) {
      expect(r.trace.accountsEnd.find(e => e.accountId === a.accountId)!.cashLeft).toBe(a.depositLeftover);
    }
    for (const x of b) {
      expect(x.shares * x.price).toBe(x.cost);
      expect(x.cashBefore - x.cost).toBe(x.cashAfter);
      expect(x.rawShares).toBe(Math.min(x.sharesByCash, x.sharesByShortfall));
    }
    for (const x of s) {
      expect(x.shares * x.price).toBe(x.proceeds);
      expect(x.cashBefore + x.proceeds).toBe(x.cashAfter);
    }

    // Each holding's traded shares equal the sum of its traced steps.
    for (const a of r.accounts) {
      for (const h of a.holdings) {
        const bought = b.filter(x => x.holdingId === h.holdingId).reduce((t, x) => t + x.shares, 0);
        const sold = s.filter(x => x.holdingId === h.holdingId).reduce((t, x) => t + x.shares, 0);
        expect(h.newShares).toBeCloseTo(h.currentShares + bought - sold, 9);
      }
    }

    // A group's combined total is its holdings plus its cash.
    for (const g of r.trace.groups) {
      expect(g.combinedTotal).toBe(g.valueHeld + g.newCash);
    }
    // The after section is the classDrift rows, field for field.
    const afterRows = r.trace.after.flatMap(g => g.classes.map(c => ({ groupId: g.groupId, ...c })));
    expect(afterRows).toEqual(r.classDrift.map(d => ({
      groupId: d.accountId, assetClass: d.assetClass, targetFraction: d.target,
      dollars: d.newValue, fraction: d.newAllocation,
    })));
  });

  it('records one group per account in multi-unique mode', () => {
    const [, inputs] = VARIED.find(([name]) => name === 'multi-unique, fractional')!;
    const r = rebalancePortfolioV2(inputs);
    expect(r.trace.groups.map(g => g.groupId)).toEqual(['a1', 'a2']);
    // A: 3.5 × 101.37 + 9 × 72.13 = 354.795 + 649.17 held, plus 333.33 cash.
    expect(r.trace.groups[0].valueHeld).toBeCloseTo(1003.965, 9);
    expect(r.trace.groups[0].newCash).toBe(333.33);
    expect(r.trace.after.map(g => g.groupId)).toEqual(['a1', 'a2']);
  });

  it('is plain serializable data', () => {
    const r = rebalancePortfolioV2(TWO_ACCOUNTS);
    expect(JSON.parse(JSON.stringify(r.trace))).toEqual(r.trace);
  });
});
