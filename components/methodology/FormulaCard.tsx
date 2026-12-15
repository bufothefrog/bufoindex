import React from 'react';
import { CopyPill } from '@/components/flow/parts';
import type { ExampleData } from '@/lib/formulas/types';
import { formatCount } from '@/lib/format';
import { FormulaChips, type FormulaPanel } from './FormulaChips';
import { DisplayLatex, InlineLatex } from './LatexRenderer';
import type { RenderedFormula } from './renderLatex';

export interface FormulaCardProps {
  formula: RenderedFormula;
}

/** The data's figures as written: grouped, no rounding below seven decimals. */
function figure(value: number): string {
  return formatCount(value, { maxDigits: 7 });
}

function ExamplePanel({ example, formula }: { example: ExampleData; formula: RenderedFormula }) {
  return (
    <>
      <div className="flex flex-wrap gap-x-4 font-mono text-math">
        {Object.entries(example.inputs).map(([key, value]) => {
          // Inputs are keyed like the variables, so each shows the formula's own symbol.
          const variable = formula.variables[key];
          return (
            <span key={key} className="whitespace-nowrap">
              {variable ? <InlineLatex latex={variable.symbol} html={formula.variableHtml[key] ?? null} /> : key}
              {` = ${figure(value)}`}
            </span>
          );
        })}
      </div>
      <div className="mt-2 mb-3 font-mono text-trade font-semibold tracking-[-0.03em]">{figure(example.output)}</div>
      <p className="max-w-160">{example.explanation}</p>
      {example.stepByStep && example.stepByStep.length > 0 && (
        <ol className="mt-2 list-decimal pl-5 font-mono text-math">
          {example.stepByStep.map((step, index) => (
            <li key={index}>{step}</li>
          ))}
        </ol>
      )}
    </>
  );
}

function PlainList({ items }: { items: readonly string[] }) {
  return (
    <ul className="max-w-160 list-disc space-y-1 pl-5">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  );
}

function panelsFor(formula: RenderedFormula): FormulaPanel[] {
  const panels: FormulaPanel[] = [];
  if (formula.purpose.trim()) panels.push({ label: 'Why', content: <p className="max-w-160 text-body">{formula.purpose}</p> });
  if (formula.example) panels.push({ label: 'Example', content: <ExamplePanel example={formula.example} formula={formula} /> });
  if (formula.sources.length > 0) panels.push({ label: 'Sources', content: <PlainList items={formula.sources} /> });
  if (formula.assumptions.length > 0) panels.push({ label: 'Assumptions', content: <PlainList items={formula.assumptions} /> });
  if (formula.limitations.length > 0) panels.push({ label: 'Limitations', content: <PlainList items={formula.limitations} /> });
  return panels;
}

/** One formula: name and Copy, the sentence, the formula, its variables, and the chips. */
export function FormulaCard({ formula }: FormulaCardProps) {
  const variables = Object.entries(formula.variables);
  const panels = panelsFor(formula);
  return (
    <section aria-labelledby={`${formula.id}-name`} className="mb-4 rounded-lg border-2 border-ink p-4 sm:px-[22px] sm:py-5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 id={`${formula.id}-name`} className="text-tile font-bold tracking-[-0.01em]">{formula.name}</h3>
        <CopyPill text={formula.latex} className="shrink-0 text-foreground" />
      </div>
      <p className="mt-1.5 max-w-160">{formula.description}</p>
      <DisplayLatex latex={formula.latex} html={formula.latexHtml} className="mt-4 mb-1" />
      {variables.length > 0 && (
        // One grid for every row, so the symbol column lines up across rows.
        <dl className="grid grid-cols-[minmax(36px,max-content)_1fr] gap-x-3 text-row sm:grid-cols-[minmax(44px,max-content)_1fr_auto]">
          {variables.map(([key, variable]) => {
            const note = [variable.unit, variable.constraints].filter(Boolean).join(', ');
            return (
              <div
                key={key}
                className="col-span-2 grid grid-cols-subgrid items-baseline border-t border-border py-2 sm:col-span-3"
              >
                <dt className="font-bold">
                  <InlineLatex latex={variable.symbol} html={formula.variableHtml[key] ?? null} />
                </dt>
                <dd>{variable.description}</dd>
                {note && <dd className="col-start-2 font-mono text-math text-muted-foreground sm:col-start-3 sm:text-right">{note}</dd>}
              </div>
            );
          })}
        </dl>
      )}
      {panels.length > 0 && <FormulaChips panels={panels} />}
    </section>
  );
}

export default FormulaCard;
