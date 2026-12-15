/**
 * Retirement Calculator Methodology Page
 * Displays the mathematical formulas and assumptions used in retirement calculations
 */

import 'katex/dist/katex.min.css';
import { MethodologyLayout } from '@/components/methodology/MethodologyLayout';
import { renderFormula } from '@/components/methodology/renderLatex';
import { formulaRegistry } from '@/lib/formulas/registry';
import '@/lib/formulas/retirement-formulas'; // Ensure formulas are registered

export default function RetirementMethodologyPage() {
  // Get retirement formulas from the registry, with their LaTeX rendered
  // here on the server so the browser gets no KaTeX code (audit H8).
  const retirementFormulas = formulaRegistry.getFormulasByCalculator('retirement').map(renderFormula);
  
  // Group formulas by category
  const groupedFormulas = {
    core: retirementFormulas.filter(f => f.category === 'core'),
    intermediate: retirementFormulas.filter(f => f.category === 'intermediate'),
    advanced: retirementFormulas.filter(f => f.category === 'advanced'),
    assumptions: retirementFormulas.filter(f => f.category === 'assumptions')
  };

  const metadata = {
    totalFormulas: retirementFormulas.length,
    lastUpdated: '2026-08-12',
  };

  return (
    // The site shell pads the page; the formulas read best at a measured width.
    <div className="max-w-[960px]">
      <MethodologyLayout
        calculatorName="retirement-calculator"
        title="Retirement Calculator Methodology"
        description="Explore the mathematical formulas, assumptions, and data sources behind our retirement planning calculations. This methodology ensures transparency and enables you to verify the accuracy of your retirement projections."
        formulas={groupedFormulas}
        metadata={metadata}
      />
    </div>
  );
}

export const metadata = {
  title: 'Retirement Calculator Methodology',
  description: 'Mathematical formulas and assumptions used in retirement planning calculations. Transparent methodology with interactive examples and source citations.',
};