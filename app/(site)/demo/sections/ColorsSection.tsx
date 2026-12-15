'use client';

import React, { useCallback, useState } from 'react';
import { DemoBlock, DemoSection } from './DemoBlock';

/** Every semantic token in app/globals.css: its CSS variable and what it is for. */
const TOKENS = [
  { name: 'background', use: 'The page' },
  { name: 'foreground', use: 'Ink text; the page text in both themes' },
  { name: 'ink', use: 'Strong 2px borders and the hard shadow' },
  { name: 'muted-foreground', use: 'Secondary text' },
  { name: 'border', use: 'Hairlines' },
  { name: 'highlight', use: "The page's highlight: result step, wire labels, step badge; marigold outside a calculator" },
  { name: 'highlight-foreground', use: 'Text on the highlight and on each calculator color' },
  { name: 'calc-paycheck', use: 'Paycheck: the marigold' },
  { name: 'calc-portfolio', use: 'Rebalance: green' },
  { name: 'calc-leverage', use: 'Leverage: coral' },
  { name: 'calc-retirement', use: 'Retirement: lilac' },
  { name: 'warning', use: 'Warning text' },
  { name: 'negative', use: 'Red words and figures' },
  { name: 'card', use: 'Card backgrounds' },
  { name: 'card-foreground', use: 'Text on a card' },
  { name: 'popover', use: 'Popover backgrounds' },
  { name: 'primary', use: 'Primary fills' },
  { name: 'secondary', use: 'Secondary fills' },
  { name: 'secondary-foreground', use: 'Text on a secondary fill' },
  { name: 'muted', use: 'Subdued fills and hover' },
  { name: 'accent', use: 'Accent fills' },
  { name: 'accent-foreground', use: 'Text on an accent fill' },
  { name: 'destructive', use: 'Error fills' },
  { name: 'destructive-foreground', use: 'Text on an error fill' },
  { name: 'input', use: 'Input borders' },
  { name: 'ring', use: 'Focus ring' },
] as const;

type Values = Record<string, string>;

/** Reads each token's HSL triplet from a probe sitting inside a `.light` or `.dark` block. */
function readValues(probe: HTMLElement): Values {
  const style = getComputedStyle(probe);
  return Object.fromEntries(TOKENS.map(({ name }) => [name, style.getPropertyValue(`--${name}`).trim()]));
}

export function ColorsSection() {
  const [light, setLight] = useState<Values | null>(null);
  const [dark, setDark] = useState<Values | null>(null);
  const lightProbe = useCallback((el: HTMLElement | null) => {
    if (el) setLight(readValues(el));
  }, []);
  const darkProbe = useCallback((el: HTMLElement | null) => {
    if (el) setDark(readValues(el));
  }, []);

  return (
    <DemoSection title="Colors" intro="Semantic tokens from app/globals.css; no component hardcodes a color.">
      <span hidden className="light" ref={lightProbe} />
      <span hidden className="dark" ref={darkProbe} />
      <DemoBlock title="Tokens">
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {TOKENS.map(({ name, use }) => (
            <li key={name} className="min-w-0 space-y-2">
              <div
                className="h-12 rounded-md border border-border"
                style={{ backgroundColor: `hsl(var(--${name}))` }}
                aria-hidden="true"
              />
              <p className="font-mono text-row font-bold">{name}</p>
              <p className="text-xs text-muted-foreground">{use}</p>
              <dl className="space-y-0.5 font-mono text-chip">
                <div className="flex gap-2">
                  <dt className="w-10 shrink-0 text-muted-foreground">light</dt>
                  <dd className="min-w-0 break-all">{light ? `hsl(${light[name]})` : ''}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="w-10 shrink-0 text-muted-foreground">dark</dt>
                  <dd className="min-w-0 break-all">{dark ? `hsl(${dark[name]})` : ''}</dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      </DemoBlock>
    </DemoSection>
  );
}

export default ColorsSection;
