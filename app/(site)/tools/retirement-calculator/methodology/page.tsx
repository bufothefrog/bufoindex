import 'katex/dist/katex.min.css';
import type { Metadata } from 'next';
import { Methodology } from '@/components/methodology/Methodology';
import { renderFormula } from '@/components/methodology/renderLatex';
import { formulaRegistry } from '@/lib/formulas/registry';
import '@/lib/formulas/retirement-formulas'; // registers the retirement formulas

export const metadata: Metadata = {
  title: 'Retirement methodology',
  description: 'The formulas behind the retirement calculator, each with its variables, a worked example, sources, assumptions and limitations.',
};

export default function RetirementMethodologyPage() {
  // Rendered here on the server, so the browser gets KaTeX markup and no KaTeX code.
  const formulas = formulaRegistry.getFormulasByCalculator('retirement').map(renderFormula);
  return <Methodology formulas={formulas} />;
}
