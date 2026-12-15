import React from 'react';
import { FlowStep, MathPanel, MoneySliderRow, SliderRow, TextButton, type MathLine } from '@/components/flow';
import { derivedMonthlyContribution, derivedStartingBalance, derivedYears } from '@/lib/calculators/leverage/bindings';
import { MONTHLY_CONTRIBUTION, STARTING_BALANCE, YEARS } from '@/lib/calculators/leverage/fields';
import { OVERRIDE_PATHS, autoMoneyLabel, autoYearsLabel, isAuto } from '@/lib/calculators/leverage/pageText';
import type { Get, Write } from '@/lib/fields/types';
import { LEVERAGE_INPUT_BOUNDS } from '@/lib/constants/leverage';

export interface InputsStepProps {
  get: Get;
  write: (writes: Write[]) => void;
  /** "What goes in". */
  title: string;
  /** A failing rule on these inputs, shown on the header. */
  error?: string;
  mathLines: readonly MathLine[] | null;
  showMath: boolean;
}

const MONTHLY_FLOOR = 5_000;
const STARTING_FLOOR = 200_000;

/** The small outlined tag a row carries while it runs on the profile's value. */
function AutoTag() {
  return (
    <span className="mt-0.5 inline-block rounded-sm border border-muted-foreground px-1.5 py-px font-mono text-badge leading-normal font-medium text-muted-foreground">
      auto
    </span>
  );
}

interface OverrideRowProps {
  get: Get;
  write: InputsStepProps['write'];
  path: string;
  label: string;
  /** The value Auto stands for. */
  auto: number;
  autoText: string;
  row: (value: number, onChange: (value: number) => void, tag: React.ReactNode) => React.ReactNode;
}

/** One of the three overrides: the slider shows Auto's value with an "auto" tag; a typed value gets an "Auto $X" way back. */
function OverrideRow({ get, write, path, label, auto, autoText, row }: OverrideRowProps) {
  const onAuto = isAuto(get, path);
  const stored = get(path);
  const value = onAuto || typeof stored !== 'number' ? auto : stored;
  return (
    <>
      {row(value, (next) => write([{ path, value: next }]), onAuto ? <AutoTag /> : undefined)}
      {!onAuto && (
        <div className="-mt-1.5 flex justify-end">
          <TextButton onClick={() => write([{ path, value: null }])} aria-label={`${label}: back to ${autoText}`} className="-mr-1 font-mono">
            {autoText}
          </TextButton>
        </div>
      )}
    </>
  );
}

/**
 * Step 1: the monthly amount, the years and the starting balance. Each is
 * Auto (the profile's figure) until moved; a text button goes back to Auto.
 */
export default function InputsStep({ get, write, title, error, mathLines, showMath }: InputsStepProps) {
  const monthlyAuto = derivedMonthlyContribution(get);
  const yearsAuto = derivedYears(get);
  const startingAuto = derivedStartingBalance(get);
  const right = error ? (
    <span role="alert" className="text-chip text-warning">
      {error}
    </span>
  ) : undefined;
  return (
    <FlowStep number={1} title={title} right={right}>
      <OverrideRow
        get={get}
        write={write}
        path={OVERRIDE_PATHS.monthly}
        label="Each month"
        auto={monthlyAuto}
        autoText={autoMoneyLabel(monthlyAuto)}
        row={(value, onChange, tag) => (
          <MoneySliderRow
            labelWidth="wide"
            name="monthly"
            label="Each month"
            value={value}
            onChange={onChange}
            min={MONTHLY_CONTRIBUTION.min ?? 0}
            floor={MONTHLY_FLOOR}
            inputMax={LEVERAGE_INPUT_BOUNDS.maxMonthlyContribution}
            invalid={Boolean(error)}
            labelTag={tag}
          />
        )}
      />
      <OverrideRow
        get={get}
        write={write}
        path={OVERRIDE_PATHS.years}
        label="For years"
        auto={yearsAuto}
        autoText={autoYearsLabel(yearsAuto)}
        row={(value, onChange, tag) => (
          <SliderRow
            labelWidth="wide"
            name="years"
            label="For years"
            value={value}
            onChange={onChange}
            min={YEARS.min ?? 1}
            max={YEARS.max ?? 60}
            step={1}
            labelTag={tag}
          />
        )}
      />
      <OverrideRow
        get={get}
        write={write}
        path={OVERRIDE_PATHS.starting}
        label="Starting with"
        auto={startingAuto}
        autoText={autoMoneyLabel(startingAuto)}
        row={(value, onChange, tag) => (
          <MoneySliderRow
            labelWidth="wide"
            name="starting"
            label="Starting with"
            value={value}
            onChange={onChange}
            min={STARTING_BALANCE.min ?? 0}
            floor={STARTING_FLOOR}
            step={500}
            inputMax={LEVERAGE_INPUT_BOUNDS.maxStartingBalance}
            invalid={Boolean(error)}
            labelTag={tag}
          />
        )}
      />
      {mathLines && <MathPanel open={showMath} lines={mathLines} />}
    </FlowStep>
  );
}
