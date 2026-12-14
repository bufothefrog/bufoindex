/** Placement suggestions: one per security and account type that placementAdvice would move, duplicates collapsed. */

import { describe, expect, it } from 'vitest';
import { placementSuggestions } from '@/lib/calculators/portfolio/placement';

const securities = [
  { id: 'vti', ticker: 'VTI', price: 375, assetClass: 'us-stock' },
  { id: 'bnd', ticker: 'BND', price: 70, assetClass: 'bonds' },
  { id: 'vxus', ticker: 'VXUS', price: 85, assetClass: 'intl-stock' },
];
const accounts = [
  { id: 'roth', name: 'Roth IRA', accountType: 'tax-free' as const, deposit: 0 },
  { id: 'brk', name: 'Brokerage', accountType: 'taxable' as const, deposit: 0 },
  { id: 'brk2', name: 'Brokerage 2', accountType: 'taxable' as const, deposit: 0 },
];

describe('placementSuggestions', () => {
  it('suggests a move for each misplaced holding, first holding of a duplicate kept', () => {
    const rows = placementSuggestions({
      securities,
      accounts,
      holdings: [
        { id: 'h1', accountId: 'roth', securityId: 'vti', shares: 1 },
        { id: 'h2', accountId: 'brk', securityId: 'vti', shares: 1 },
        { id: 'h3', accountId: 'brk2', securityId: 'vti', shares: 1 },
        { id: 'h4', accountId: 'brk', securityId: 'bnd', shares: 0 },
        { id: 'h5', accountId: 'brk', securityId: 'vxus', shares: 1 },
        { id: 'h6', accountId: 'gone', securityId: 'vti', shares: 1 },
        { id: 'h7', accountId: 'brk', securityId: 'gone', shares: 1 },
      ],
    });
    expect(rows).toEqual([
      {
        key: 'vti-taxable-tax-free',
        ticker: 'VTI',
        assetClass: 'us-stock',
        accountType: 'taxable',
        accountName: 'Brokerage',
        preferredAccount: 'tax-free',
        reason: 'US stocks grow best in a tax-free account where qualified gains and growth are untaxed.',
      },
      {
        key: 'bnd-taxable-tax-deferred',
        ticker: 'BND',
        assetClass: 'bonds',
        accountType: 'taxable',
        accountName: 'Brokerage',
        preferredAccount: 'tax-deferred',
        reason: 'Bonds generate ordinary-income distributions; shelter them in a tax-deferred account.',
      },
    ]);
  });

  it('is empty when every holding sits where it is preferred', () => {
    expect(
      placementSuggestions({ securities, accounts, holdings: [{ id: 'h1', accountId: 'roth', securityId: 'vti', shares: 1 }] })
    ).toEqual([]);
  });
});
