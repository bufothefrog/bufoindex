import React from 'react';
import { FlowStep, MathPanel, type MathLine } from '@/components/flow';
import { holdingLine } from '@/lib/calculators/portfolio/traceLines';
import { AccountHeading, Row } from './parts';

export interface HoldingsAccount {
  id: string;
  name: string;
  tag: string;
  holdings: readonly { id: string; ticker: string; shares: number; price: number }[];
}

export interface HoldingsStepProps {
  accounts: readonly HoldingsAccount[];
  /** The step's math (the held total); null while there is no valid run. */
  mathLines: readonly MathLine[] | null;
  showMath: boolean;
}

/** Step 2: what each rebalanced account holds, read only. */
export default function HoldingsStep({ accounts, mathLines, showMath }: HoldingsStepProps) {
  const withHoldings = accounts.filter((a) => a.holdings.length > 0);
  return (
    <FlowStep number={2} title="Holdings">
      {withHoldings.length === 0 ? (
        <p className="text-row text-muted-foreground">No holdings.</p>
      ) : (
        withHoldings.map((account) => (
          <section key={account.id} aria-label={`${account.name} holdings`}>
            <AccountHeading name={account.name} tag={account.tag} />
            {account.holdings.map((h) => (
              <Row key={h.id} label={h.ticker || '?'}>
                {holdingLine(h.shares, h.price)}
              </Row>
            ))}
          </section>
        ))
      )}
      {mathLines && <MathPanel open={showMath} lines={mathLines} />}
    </FlowStep>
  );
}
