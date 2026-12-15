/**
 * Server-side KaTeX rendering for the methodology page: the page, a server
 * component, renders every formula to HTML here, so KaTeX stays on the server
 * and the browser receives finished markup. Import only types from a client module.
 */

import katex from 'katex';
import type { FormulaRegistryEntry } from '@/lib/formulas/types';

const KATEX_OPTIONS = {
  throwOnError: false,
  strict: false,
  // Security: don't allow arbitrary commands
  trust: false,
  macros: {
    // Common financial math macros
    '\\FV': '\\text{FV}',
    '\\PV': '\\text{PV}',
    '\\PMT': '\\text{PMT}',
    '\\rate': 'r',
    '\\periods': 't',
    '\\dollars': '\\$',
  },
} as const;

/** The registry fields a page prints; the code-side fields (function name, file path) stay out. */
type ShownFields = 'id' | 'name' | 'category' | 'latex' | 'variables' | 'description' | 'purpose' | 'example' | 'sources' | 'assumptions' | 'limitations';

/** A formula with its LaTeX rendered; null where KaTeX failed (LatexRenderer shows the source). */
export interface RenderedFormula extends Pick<FormulaRegistryEntry, ShownFields> {
  latexHtml: string | null;
  /** Rendered variable symbols, keyed like `variables`. */
  variableHtml: Readonly<Record<string, string | null>>;
}

/** KaTeX markup for one formula, display or inline; null when KaTeX throws. */
export function renderLatex(latex: string, inline: boolean): string | null {
  try {
    // KaTeX writes \gdef definitions into the macros object, so each call gets a copy.
    return katex.renderToString(latex, { ...KATEX_OPTIONS, macros: { ...KATEX_OPTIONS.macros }, displayMode: !inline });
  } catch (error) {
    console.warn('KaTeX rendering error:', error);
    return null;
  }
}

/** Source lines that point into the code ("BufoIndex source: ... (lib/...)"); a page never names code. */
const CODE_SOURCE = /^BufoIndex (source|constants?):/;

/** The formula with its display formula and its variable symbols rendered. */
export function renderFormula(formula: FormulaRegistryEntry): RenderedFormula {
  return {
    id: formula.id,
    name: formula.name,
    category: formula.category,
    latex: formula.latex,
    variables: formula.variables,
    description: formula.description,
    purpose: formula.purpose,
    example: formula.example,
    sources: formula.sources.filter((source) => !CODE_SOURCE.test(source)),
    assumptions: formula.assumptions,
    limitations: formula.limitations,
    latexHtml: renderLatex(formula.latex, false),
    variableHtml: Object.fromEntries(
      Object.entries(formula.variables).map(([key, variable]) => [key, renderLatex(variable.symbol, true)])
    ),
  };
}
