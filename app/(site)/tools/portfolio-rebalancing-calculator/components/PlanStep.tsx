'use client';

import React, { useEffect, useRef, useState } from 'react';
import { FlowStep, InfoPeek, MathPanel, type MathLine } from '@/components/flow';
import type { PlanAccount } from '@/lib/calculators/portfolio/traceLines';
import { cn } from '@/lib/utils';
import { AccountHeading, Pill } from './parts';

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

type CopyState = 'idle' | 'copied' | 'failed';

const COPY_LABEL: Record<CopyState, string> = { idle: 'Copy', copied: 'Copied', failed: 'Copy failed' };

/** Step 5, the yellow result: the trades per account in the trace's order, with each account's cash left. */
export default function PlanStep({ accounts, hasTrades, taxableSales, copyText, mathLines, showMath }: PlanStepProps) {
  const [copy, setCopy] = useState<CopyState>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const onCopy = async () => {
    let next: CopyState = 'copied';
    try {
      await navigator.clipboard.writeText(copyText);
    } catch {
      next = 'failed';
    }
    setCopy(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopy('idle'), 2000);
  };

  return (
    <FlowStep
      number={5}
      title="Do this"
      variant="result"
      right={
        <Pill onClick={onCopy} aria-live="polite">
          {COPY_LABEL[copy]}
        </Pill>
      }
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
                      {trade.ticker} x{trade.shares}
                    </span>
                    {!showMath && <InfoPeek label={`Show the math for ${trade.label}`} lines={trade.lines} side="right" />}
                  </span>
                  <span className="text-right font-mono">{trade.amount}</span>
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
