'use client';

import type { Route } from 'next';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { RollingText } from '@/components/flow/RollingText';
import { UpdatingDots } from '@/components/flow/UpdatingDots';
import { FRONT_DOOR } from '@/components/site/siteNav';
import type { PrioritiesInputs } from '@/lib/calculations/priorities';
import { profilePrioritiesInputs, readValues, valuesError } from '@/lib/calculators/priorities/inputs';
import { startHere, type StartHere } from '@/lib/calculators/priorities/traceLines';
import { RETIREMENT_CALCULATOR } from '@/lib/calculators/retirement/definition';
import { prepareRun } from '@/lib/calculators/runtime';
import type { Get } from '@/lib/fields/types';
import { useProfileStore } from '@/lib/store/profileStore';
import { prioritiesRunner } from '@/lib/store/prioritiesRunner';
import { cn } from '@/lib/utils';

export type PrioritiesTileProps = {
  get: Get | null;
  className?: string;
};

const NBSP = '\u00a0';

/** Home's front-door tile: the first lever worth working on for the saved profile, from the Priorities engine. */
export default function PrioritiesTile({ get, className }: PrioritiesTileProps) {
  const profile = useProfileStore((s) => s.profile);
  const inputs = useMemo<PrioritiesInputs | null>(() => {
    if (!get || valuesError(readValues(get))) return null;
    return profilePrioritiesInputs(get, prepareRun(RETIREMENT_CALCULATOR, profile).inputs);
  }, [get, profile]);
  const [run, setRun] = useState<{ for: PrioritiesInputs; start: StartHere } | null>(null);

  useEffect(() => prioritiesRunner.prewarm(), []);
  useEffect(() => {
    if (!inputs) return;
    let live = true;
    prioritiesRunner(inputs).then(
      (trace) => live && setRun({ for: inputs, start: startHere(trace) }),
      () => undefined
    );
    return () => {
      live = false;
    };
  }, [inputs]);

  const current = run && run.for === inputs ? run.start : null;
  const answer = !inputs && get ? '--' : current?.figure ?? '';
  const detail = !inputs && get ? 'needs your answers' : current?.title ?? null;

  return (
    <Link
      href={FRONT_DOOR.href as Route}
      className={cn(
        'key-press flex w-full flex-col justify-between rounded-lg border-2 border-ink bg-card px-5 py-4.5 text-card-foreground shadow-hard',
        'motion-safe:transition-colors hover:bg-highlight hover:text-highlight-foreground focus-visible:bg-highlight focus-visible:text-highlight-foreground',
        'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink',
        className
      )}
    >
      <span className="mb-4.5 block text-body font-semibold tracking-[-0.01em]">What should I work on first?</span>
      <span className="block font-mono tabular-nums">
        <span className="block truncate text-answer-sm font-semibold tracking-[-0.03em] sm:text-answer">
          <RollingText text={answer || NBSP} />
        </span>
        <span className="block pt-1.25 text-math leading-normal font-medium">{detail === null ? <UpdatingDots /> : detail}</span>
      </span>
    </Link>
  );
}
