'use client';

import React, { useMemo } from 'react';
import { Lightbulb } from 'lucide-react';
import { ResultCard } from '@/components/ui/cards/BaseCard';
import {
  AccountType,
  RebalanceInputsV2,
  getAssetClassLabel,
} from '@/lib/calculations/portfolioRebalancing';
import { placementSuggestions } from '@/lib/calculators/portfolio/placement';
import { ACCOUNT_TYPE_LABELS } from '@/lib/constants/labels';
import { MISSING_VALUE } from '@/lib/design-system/stat';

/** In-sentence account type: "in taxable", "moving to tax-deferred". */
function accountPhrase(type: AccountType): string {
  return ACCOUNT_TYPE_LABELS[type].toLowerCase();
}

export interface PlacementAdviceCardProps {
  /** The inputs of the rebalance on display. */
  inputs: RebalanceInputsV2;
}

/** Tax-efficient placement suggestions (placementSuggestions in lib/calculators/portfolio/placement.ts). */
export function PlacementAdviceCard({ inputs }: PlacementAdviceCardProps) {
  const { securities, accounts, holdings, customAssetClasses } = inputs;

  const suggestions = useMemo(
    () => placementSuggestions({ securities, accounts, holdings }),
    [holdings, securities, accounts]
  );

  return (
    <div data-testid="placement-advice-card">
      <ResultCard title="Tax-Efficient Placement" icon={Lightbulb} tone="info">
        {suggestions.length === 0 ? (
          <div className="text-sm text-muted-foreground">
            Your holdings are already in tax-efficient accounts.
          </div>
        ) : (
          <ul className="space-y-3">
            {suggestions.map(s => (
              <li
                key={s.key}
                className="text-sm"
                data-testid={`placement-advice-${s.key}`}
              >
                <div className="text-foreground">
                  <span className="font-semibold">{s.ticker || MISSING_VALUE}</span>
                  <span className="text-muted-foreground">
                    {' '}
                    ({getAssetClassLabel(s.assetClass, customAssetClasses)}, in {accountPhrase(s.accountType)})
                  </span>{' '}
                  {'\u2192'} consider moving to {accountPhrase(s.preferredAccount)}.
                </div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  {s.reason}
                </div>
              </li>
            ))}
          </ul>
        )}
      </ResultCard>
    </div>
  );
}

export default PlacementAdviceCard;
