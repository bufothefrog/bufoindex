import React from 'react';
import CalculatorScope from '@/components/calculators/shared/CalculatorScope';
import { ChipLink, PillLink } from '@/components/flow/parts';
import type { FormulaCategory } from '@/lib/formulas/types';
import { FormulaCard } from './FormulaCard';
import type { RenderedFormula } from './renderLatex';

export interface MethodologyProps {
  /** The retirement formulas, rendered on the server, in the registry's order. */
  formulas: readonly RenderedFormula[];
}

const SECTIONS: readonly { category: FormulaCategory; title: string }[] = [
  { category: 'core', title: 'Core' },
  { category: 'intermediate', title: 'Intermediate' },
  { category: 'advanced', title: 'Advanced' },
  { category: 'assumptions', title: 'Assumptions' },
];

/** The methodology page, in the retirement calculator's color: a jump chip per category, then each category's formula cards. */
export function Methodology({ formulas }: MethodologyProps) {
  const sections = SECTIONS.map((section) => ({
    ...section,
    formulas: formulas.filter((formula) => formula.category === section.category),
  })).filter((section) => section.formulas.length > 0);

  return (
    <CalculatorScope id="retirement">
      <PillLink href="/tools/retirement-calculator" className="border-[1.5px] text-math leading-normal font-medium text-foreground">
        Retirement calculator
      </PillLink>
      <h1 className="mt-[18px] text-title-sm font-bold tracking-[-0.03em] sm:text-title">Retirement methodology</h1>
      <nav aria-label="Sections" className="mt-5.5 flex flex-wrap gap-2">
        {sections.map((section) => (
          <ChipLink key={section.category} href={`#${section.category}`}>
            {`${section.title} ${section.formulas.length}`}
          </ChipLink>
        ))}
      </nav>
      <div className="max-w-[860px]">
        {sections.map((section) => (
          <section key={section.category} id={section.category} aria-labelledby={`${section.category}-heading`}>
            <div className="mt-10 mb-3.5 flex items-baseline gap-2.5">
              <h2 id={`${section.category}-heading`} className="text-answer font-bold tracking-[-0.02em]">
                {section.title}
              </h2>
              <span className="font-mono text-math font-medium text-muted-foreground">
                {`${section.formulas.length} ${section.formulas.length === 1 ? 'formula' : 'formulas'}`}
              </span>
            </div>
            {section.formulas.map((formula) => (
              <FormulaCard key={formula.id} formula={formula} />
            ))}
          </section>
        ))}
      </div>
    </CalculatorScope>
  );
}

export default Methodology;
