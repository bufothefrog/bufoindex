'use client';

import React, { useState } from 'react';
import { Chip } from '@/components/flow';
import { cn } from '@/lib/utils';
import ChartsSection from './sections/ChartsSection';
import ColorsSection from './sections/ColorsSection';
import ControlsSection from './sections/ControlsSection';
import FlowSection from './sections/FlowSection';
import TypographySection from './sections/TypographySection';

type SectionKey = 'flow' | 'controls' | 'charts' | 'colors' | 'typography';

const SECTIONS: readonly { key: SectionKey; label: string }[] = [
  { key: 'flow', label: 'Flow' },
  { key: 'controls', label: 'Controls' },
  { key: 'charts', label: 'Charts' },
  { key: 'colors', label: 'Colors' },
  { key: 'typography', label: 'Typography' },
];

/** The active tab; idPrefix keeps control ids unique when it renders once per theme. */
function Section({ section, idPrefix }: { section: SectionKey; idPrefix: string }) {
  switch (section) {
    case 'controls':
      return <ControlsSection idPrefix={idPrefix} />;
    case 'charts':
      return <ChartsSection />;
    case 'flow':
      return <FlowSection idPrefix={idPrefix} />;
    case 'colors':
      return <ColorsSection />;
    case 'typography':
      return <TypographySection />;
  }
}

/** One theme's copy of the active tab, forced light or dark whatever the site theme is. */
function ThemePanel({ theme, section }: { theme: 'light' | 'dark'; section: SectionKey }) {
  return (
    <div className={cn(theme, 'min-w-0')} style={{ colorScheme: theme }}>
      <div className="rounded-lg border border-border bg-background text-foreground">
        <p className="border-b border-border px-4 py-3 text-step font-bold">
          {theme === 'light' ? 'Light theme' : 'Dark theme'}
        </p>
        <div className="p-2 sm:p-4 lg:p-6">
          <Section section={section} idPrefix={theme} />
        </div>
      </div>
    </div>
  );
}

/**
 * The public component gallery: what the site is built from, one tab per
 * family, shown in the light and dark theme side by side or once in the
 * site's theme.
 */
export function DemoClient() {
  const [sideBySide, setSideBySide] = useState(true);
  const [section, setSection] = useState<SectionKey>('flow');

  return (
    // The site shell's main sets the width and the padding.
    <div className={cn('mx-auto', !sideBySide && 'max-w-5xl')}>
      <div className="mb-8 space-y-4 text-center">
        <h1 className="text-title-sm font-bold tracking-[-0.03em] sm:text-title">Components</h1>

        <div className="flex items-center justify-center gap-2">
          <span className="text-row font-medium">View:</span>
          <Chip pressed={sideBySide} filled={sideBySide} onClick={() => setSideBySide(!sideBySide)}>
            {sideBySide ? 'Side by side' : 'Single view'}
          </Chip>
        </div>

        <nav aria-label="Gallery sections" className="flex flex-wrap justify-center gap-2">
          {SECTIONS.map(({ key, label }) => (
            <Chip key={key} pressed={section === key} filled={section === key} onClick={() => setSection(key)}>
              {label}
            </Chip>
          ))}
        </nav>
      </div>

      {sideBySide ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6 xl:gap-8">
          <ThemePanel theme="light" section={section} />
          <ThemePanel theme="dark" section={section} />
        </div>
      ) : (
        <Section section={section} idPrefix="single" />
      )}
    </div>
  );
}
