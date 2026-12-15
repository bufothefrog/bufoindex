'use client';

import React, { useId, useState } from 'react';
import { Chip } from '@/components/flow/parts';

export interface FormulaPanel {
  /** The chip's text, also the open panel's accessible name ("Example"). */
  label: string;
  /** Rendered on the server; shown only while its chip is open. */
  content: React.ReactNode;
}

export interface FormulaChipsProps {
  panels: readonly FormulaPanel[];
}

/** A formula card's chips: each opens its panel under the row, one at a time; a second tap closes it. */
export function FormulaChips({ panels }: FormulaChipsProps) {
  const [open, setOpen] = useState<string | null>(null);
  const panelId = useId();
  const current = panels.find((panel) => panel.label === open);

  return (
    <>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {panels.map((panel) => (
          <Chip
            key={panel.label}
            aria-expanded={open === panel.label}
            aria-controls={open === panel.label ? panelId : undefined}
            filled={open === panel.label}
            onClick={() => setOpen(open === panel.label ? null : panel.label)}
          >
            {panel.label}
          </Chip>
        ))}
      </div>
      {current && (
        <div key={current.label} id={panelId} role="region" aria-label={current.label} className="panel-open mt-3.5 border-t-2 border-ink pt-3.5 text-row">
          {current.content}
        </div>
      )}
    </>
  );
}

export default FormulaChips;
