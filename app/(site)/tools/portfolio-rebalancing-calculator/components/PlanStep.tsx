'use client';

import React from 'react';
import { AccountHeading, CopyPill, FlowStep, InfoPeek, MathPanel, RollingText, type MathLine } from '@/components/flow';
import type { PlanAccount } from '@/lib/calculators/portfolio/traceLines';
import { cn } from '@/lib/utils';

export interface PlanStepProps {
  accounts: readonly PlanAccount[];
  hasTrades: boolean;
  /** "$3,750 of sales in taxable", or null. */
  taxableSales: string | null;
  /** The plan as plain text, for Copy. */
  copyText: string;
  mathLines: readonly MathLine[];
  showMath: boolean;
}

/** Step 5, the yellow result: the trades per account in the trace's order, with each account's cash left. */
export default function PlanStep({ accounts, hasTrades, taxableSales, copyText, mathLines, showMath }: PlanStepProps) {
  return (
    <FlowStep
      number={5}
      title="Do this"
      variant="result"
      right={<CopyPill text={copyText} />}
    >
      {!hasTrades ? (
        <p className="text-row">Nothing to trade.</p>
      ) : (
        accounts.map((account) => (
          <section key={account.accountId} aria-label={`${account.name} trades`}>
            <AccountHeading name={account.name} tag={account.tag} onResult />
            <ul className="m-0 list-none p-0">
              {account.trades.map((trade) => (
                <li
                  key={trade.key}
                  className="grid grid-cols-[48px_minmax(0,1fr)_auto] items-baseline gap-2.5 border-t border-highlight-foreground/20 py-[9px]"
                >
                  <span
                    className={cn(
                      'justify-self-start rounded-[4px] py-0.5 font-mono text-badge leading-normal font-semibold tracking-[0.05em] uppercase',
                      trade.action === 'sell' ? 'bg-highlight-foreground px-[5px] text-highlight' : 'px-2'
                    )}
                  >
                    {trade.action}
                  </span>
                  <span className="flex min-w-0 items-center font-mono text-trade-sm font-semibold tracking-[-0.03em] sm:text-trade">
                    <span className="min-w-0 break-words">
                      <RollingText text={`${trade.ticker} x${trade.shares}`} />
                    </span>
                    {!showMath && <InfoPeek label={`Show the math for ${trade.label}`} lines={trade.lines} side="right" />}
                  </span>
                  <span className="text-right font-mono">
                    <RollingText text={trade.amount} />
                  </span>
                </li>
              ))}
            </ul>
            <p className="pt-1.5 pb-0.5 text-right font-mono text-math leading-normal font-medium">{account.cashLeft} left</p>
          </section>
        ))
      )}
      {taxableSales && <p className="mt-2 border-t border-highlight-foreground/20 pt-2 font-mono text-math leading-normal">{taxableSales}</p>}
      <MathPanel open={showMath} lines={mathLines} />
    </FlowStep>
  );
}
