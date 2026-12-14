/**
 * Tax-efficient placement suggestions for the holdings of a rebalance: one
 * per security and account type that placementAdvice
 * (lib/calculations/assetLocation.ts) would move, duplicates collapsed. Pure.
 */

import { placementAdvice } from '@/lib/calculations/assetLocation';
import type { AccountType, AssetClass, RebalanceInputsV2 } from '@/lib/calculations/portfolioRebalancing';

export interface PlacementSuggestionRow {
  /** `${securityId}-${accountType}-${preferredAccount}`, unique per row. */
  key: string;
  ticker: string;
  assetClass: AssetClass;
  accountType: AccountType;
  accountName: string;
  preferredAccount: AccountType;
  reason: string;
}

/**
 * Walks the holdings in order and keeps the first holding of each
 * (security, account type, preferred account); holdings whose security or
 * account is missing are skipped.
 */
export function placementSuggestions(
  inputs: Pick<RebalanceInputsV2, 'securities' | 'accounts' | 'holdings'>
): PlacementSuggestionRow[] {
  const seen = new Set<string>();
  const out: PlacementSuggestionRow[] = [];
  for (const holding of inputs.holdings) {
    const security = inputs.securities.find((s) => s.id === holding.securityId);
    const account = inputs.accounts.find((a) => a.id === holding.accountId);
    if (!security || !account) continue;
    // placementAdvice reads only the class and the account type.
    const advice = placementAdvice({
      id: holding.id,
      ticker: security.ticker,
      currentShares: holding.shares,
      price: security.price,
      targetAllocation: 0,
      accountType: account.accountType,
      assetClass: security.assetClass,
    });
    if (!advice) continue;
    const key = `${security.id}-${account.accountType}-${advice.preferredAccount}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      key,
      ticker: security.ticker,
      assetClass: security.assetClass,
      accountType: account.accountType,
      accountName: account.name,
      preferredAccount: advice.preferredAccount,
      reason: advice.reason,
    });
  }
  return out;
}
