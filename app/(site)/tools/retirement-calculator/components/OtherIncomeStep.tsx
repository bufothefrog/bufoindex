'use client';

import React, { useState } from 'react';
import { Chip, FlowStep, TextButton, type MathLine } from '@/components/flow';
import { MoneyRow } from '@/components/fields/FlowFields';
import { CLAIMING_AGE_CHOICES, offListClaimingAgeNote } from '@/lib/calculators/retirement/claiming';
import {
  ANNUAL_HEALTHCARE_COST,
  INCLUDE_SOCIAL_SECURITY,
  SOCIAL_SECURITY_AGE,
  SOCIAL_SECURITY_BENEFIT,
} from '@/lib/calculators/retirement/fields';
import { FULL_RETIREMENT_AGE_LABEL, HEALTHCARE_BASE_COST, autoLabel } from '@/lib/calculators/retirement/pageText';
import {
  estimatedSocialSecurityBenefit,
  isSocialSecurityAuto,
  resolveSocialSecurityBenefit,
} from '@/lib/calculators/retirement/socialSecurity';
import type { SocialSecurityChip } from '@/lib/calculators/retirement/traceLines';
import type { Get, Write } from '@/lib/fields/types';
import type { StageProps } from './GoalStep';

export interface OtherIncomeStepProps extends StageProps {
  get: Get;
  write: (writes: Write[]) => void;
  /** The claiming-age chips from the last run; null without one (the ages show alone). */
  chips: readonly SocialSecurityChip[] | null;
  /** "$40,359 a year from 67", or "not included". */
  socialSecurityText: string;
  /** "estimated from age". */
  healthcareText: string;
  mathLines: readonly MathLine[] | null;
}

type RowId = 'social-security' | 'healthcare';

const SS_FLOOR = 100_000;
const HEALTHCARE_FLOOR = 30_000;

/** The small outlined tag a row's heading carries while it runs on an estimate. */
function AutoTag() {
  return (
    <span className="ml-2 rounded-sm border border-muted-foreground px-1.5 py-px align-middle font-mono text-badge leading-normal font-medium text-muted-foreground">
      auto
    </span>
  );
}

function RowHead({ title, auto, extra, onDone }: { title: string; auto: boolean; extra?: React.ReactNode; onDone: () => void }) {
  return (
    <div className="flex items-baseline justify-between gap-3 pb-1.5 font-semibold">
      <span className="min-w-0">
        {title}
        {auto && <AutoTag />}
      </span>
      <span className="flex items-baseline gap-2 font-normal">
        {extra}
        <TextButton onClick={onDone} className="-my-2 -mr-1">
          Done
        </TextButton>
      </span>
    </div>
  );
}

/**
 * What-if 3: Social Security and healthcare, each a row that opens in place.
 * Social Security picks the claiming age from three chips and sets the
 * yearly benefit at full retirement age (Auto: the estimate from pay);
 * healthcare takes a yearly figure or runs on the model's estimate by age.
 */
export default function OtherIncomeStep({ get, write, chips, socialSecurityText, healthcareText, mathLines, ...stage }: OtherIncomeStepProps) {
  const [open, setOpen] = useState<RowId | null>(null);
  const claimingAge = get(SOCIAL_SECURITY_AGE.path);
  const note = offListClaimingAgeNote(claimingAge);
  const ssAuto = isSocialSecurityAuto(get);
  const healthAuto = get(ANNUAL_HEALTHCARE_COST.path) === null;
  const choices = chips ?? CLAIMING_AGE_CHOICES.map((c) => ({ age: c.age, label: String(c.age), selected: false }));
  const included = get(INCLUDE_SOCIAL_SECURITY.path) === true;
  const include = (
    <Chip
      pressed={included}
      filled={included}
      aria-label="Include Social Security"
      onClick={() => write([{ path: INCLUDE_SOCIAL_SECURITY.path, value: !included }])}
    >
      Include
    </Chip>
  );

  const closed = (id: RowId, title: string, text: string, after?: React.ReactNode) => (
    <div key={id} className="flex items-center gap-2.5 border-t border-border">
      <button
        type="button"
        aria-expanded={false}
        onClick={() => setOpen(id)}
        className="flex min-w-0 flex-1 items-baseline justify-between gap-3 py-[9px] text-left hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
      >
        <span className="min-w-0 font-semibold">{title}</span>
        <span className="min-w-0 text-right font-mono text-chip text-muted-foreground sm:text-math">{text}</span>
      </button>
      {after}
    </div>
  );

  return (
    <FlowStep number="+3" title="Social Security and healthcare" math={mathLines} {...stage}>
      {open === 'social-security' ? (
        <section aria-label="Social Security" className="panel-open border-t border-border pt-[9px] pb-3">
          <RowHead
            title="Social Security"
            auto={ssAuto}
            onDone={() => setOpen(null)}
            extra={
              <>
                {!ssAuto && (
                  <TextButton
                    onClick={() => write([{ path: SOCIAL_SECURITY_BENEFIT.path, value: null }])}
                    aria-label={`Social Security: back to ${autoLabel(estimatedSocialSecurityBenefit(get))}`}
                    className="-my-2 font-mono"
                  >
                    {autoLabel(estimatedSocialSecurityBenefit(get))}
                  </TextButton>
                )}
                {include}
              </>
            }
          />
          <div role="group" aria-label="Claiming age" className="mt-0.5 mb-2 flex flex-wrap gap-1.5">
            {choices.map((chip) => {
              const on = chip.age === claimingAge;
              return (
                <Chip key={chip.age} pressed={on} filled={on} onClick={() => write([{ path: SOCIAL_SECURITY_AGE.path, value: chip.age }])}>
                  {chip.label}
                </Chip>
              );
            })}
          </div>
          {note && <p className="pb-1 text-chip text-muted-foreground">{note}</p>}
          <MoneyRow
            spec={SOCIAL_SECURITY_BENEFIT}
            name="social-security"
            label={FULL_RETIREMENT_AGE_LABEL}
            floor={SS_FLOOR}
            get={get}
            write={write}
            fallback={resolveSocialSecurityBenefit(get)}
          />
        </section>
      ) : (
        closed('social-security', 'Social Security', socialSecurityText, include)
      )}
      {open === 'healthcare' ? (
        <section aria-label="Healthcare" className="panel-open border-t border-border pt-[9px] pb-3">
          <RowHead
            title="Healthcare"
            auto={healthAuto}
            onDone={() => setOpen(null)}
            extra={
              !healthAuto && (
                <TextButton
                  onClick={() => write([{ path: ANNUAL_HEALTHCARE_COST.path, value: null }])}
                  aria-label="Healthcare: back to the estimate from age"
                  className="-my-2"
                >
                  Auto
                </TextButton>
              )
            }
          />
          <MoneyRow
            spec={ANNUAL_HEALTHCARE_COST}
            name="healthcare"
            label="A year"
            floor={HEALTHCARE_FLOOR}
            get={get}
            write={write}
            fallback={HEALTHCARE_BASE_COST}
          />
        </section>
      ) : (
        closed('healthcare', 'Healthcare', healthcareText)
      )}
    </FlowStep>
  );
}
