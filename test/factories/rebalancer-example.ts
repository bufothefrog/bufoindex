/**
 * The approved Round 6 rebalancer artboard's example as profile writes:
 * a Roth IRA (new cash $500; VTI 12, VXUS 10, and BND at 0 shares, which is
 * how the profile knows BND and its price) and a Brokerage (new cash $1,000;
 * VTI 20, VNQ 5); prices VTI $375, VXUS $85, BND $70, VNQ $90; Custom
 * targets US 55, Intl 20, Bonds 20, REITs 5; whole shares, no taxable
 * selling, placement advice on.
 */

import type { Write } from '@/lib/fields/types';

export const EXAMPLE_ROTH_ID = 'acc-roth';
export const EXAMPLE_BROKERAGE_ID = 'acc-brok';

export function rebalancerExampleWrites(): Write[] {
  return [
    {
      path: 'portfolio.accounts',
      value: [
        { id: EXAMPLE_ROTH_ID, kind: 'roth-ira', name: 'Roth IRA', balance: 0, holdsEmergencyFund: false },
        { id: EXAMPLE_BROKERAGE_ID, kind: 'brokerage', name: 'Brokerage', balance: 0, holdsEmergencyFund: false },
      ],
    },
    {
      path: 'portfolio.securities',
      value: [
        { id: 'sec-vti', ticker: 'VTI', price: 375, assetClass: 'us-stock' },
        { id: 'sec-vxus', ticker: 'VXUS', price: 85, assetClass: 'intl-stock' },
        { id: 'sec-bnd', ticker: 'BND', price: 70, assetClass: 'bonds' },
        { id: 'sec-vnq', ticker: 'VNQ', price: 90, assetClass: 'reits' },
      ],
    },
    {
      path: 'portfolio.holdings',
      value: [
        { id: 'hld-roth-vti', accountId: EXAMPLE_ROTH_ID, securityId: 'sec-vti', shares: 12 },
        { id: 'hld-roth-vxus', accountId: EXAMPLE_ROTH_ID, securityId: 'sec-vxus', shares: 10 },
        { id: 'hld-roth-bnd', accountId: EXAMPLE_ROTH_ID, securityId: 'sec-bnd', shares: 0 },
        { id: 'hld-brok-vti', accountId: EXAMPLE_BROKERAGE_ID, securityId: 'sec-vti', shares: 20 },
        { id: 'hld-brok-vnq', accountId: EXAMPLE_BROKERAGE_ID, securityId: 'sec-vnq', shares: 5 },
      ],
    },
    {
      path: 'portfolio.newCash',
      value: [
        { id: EXAMPLE_ROTH_ID, amount: 500 },
        { id: EXAMPLE_BROKERAGE_ID, amount: 1000 },
      ],
    },
    { path: 'investing.targetMix', value: 'custom' },
    {
      path: 'portfolio.classTargets',
      value: [
        { accountId: null, assetClass: 'us-stock', target: 0.55 },
        { accountId: null, assetClass: 'intl-stock', target: 0.2 },
        { accountId: null, assetClass: 'bonds', target: 0.2 },
        { accountId: null, assetClass: 'reits', target: 0.05 },
      ],
    },
    { path: 'assumptions.portfolio.mode', value: 'whole' },
    { path: 'assumptions.portfolio.allowTaxableSelling', value: false },
    { path: 'assumptions.portfolio.showPlacementAdvice', value: true },
  ];
}
