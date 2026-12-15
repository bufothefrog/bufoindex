'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { Chip } from './parts';

export interface SettingPanel {
  id: string;
  /** The chip's text ("Age 30"). */
  chip: string;
  /** The open panel's accessible name ("Age"). */
  name: string;
  /** The panel's fields, rendered only while it is open. */
  content: () => React.ReactNode;
}

export interface SettingChipsProps {
  panels: readonly SettingPanel[];
  /** Chips after the panel chips that act at once (the dollars chip). */
  after?: React.ReactNode;
}

/** A small label over a group of chips or a select inside a panel. */
export function PanelLabel({ children }: { children: React.ReactNode }) {
  return <div className="pb-1.5 text-row">{children}</div>;
}

/**
 * The setting chips under a flow page's title. A chip opens one panel under
 * the row (one at a time; the open chip is filled; Escape or a second tap
 * closes it and focus returns to the chip).
 */
export function SettingChips({ panels, after }: SettingChipsProps) {
  const [open, setOpen] = useState<string | null>(null);
  const panelId = useId();
  const row = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      // An open select or peek handles its own Escape first.
      if (event.defaultPrevented) return;
      setOpen(null);
      row.current?.querySelector<HTMLButtonElement>(`[data-panel="${open}"] button`)?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const current = panels.find((panel) => panel.id === open);

  return (
    <>
      <div ref={row} role="group" aria-label="Settings" className="mt-3.5 mb-6 flex flex-wrap gap-2">
        {panels.map((panel) => (
          <span key={panel.id} data-panel={panel.id} className="contents">
            <Chip
              aria-expanded={open === panel.id}
              aria-controls={open === panel.id ? panelId : undefined}
              filled={open === panel.id}
              onClick={() => setOpen(open === panel.id ? null : panel.id)}
            >
              {panel.chip}
            </Chip>
          </span>
        ))}
        {after}
      </div>
      {current && (
        <div
          key={current.id}
          id={panelId}
          role="region"
          aria-label={current.name}
          className="panel-open -mt-3 mb-6 max-w-[720px] space-y-3 rounded-lg border-2 border-ink px-5 py-4"
        >
          {current.content()}
        </div>
      )}
    </>
  );
}

export default SettingChips;
