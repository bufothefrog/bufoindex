import React from 'react';
import { cn } from '@/lib/utils';

export interface DemoSectionProps {
  title: string;
  intro: string;
  children: React.ReactNode;
}

/** One gallery tab: its heading, a line on what it holds, then its blocks. */
export function DemoSection({ title, intro, children }: DemoSectionProps) {
  return (
    <div className="space-y-8">
      <div className="text-center">
        <h2 className="mb-2 text-tile font-bold">{title}</h2>
        <p className="text-muted-foreground">{intro}</p>
      </div>
      {children}
    </div>
  );
}

export interface DemoBlockProps {
  title: string;
  children: React.ReactNode;
  className?: string;
}

/** A card that groups the entries for one component family; narrower sides below sm keep a 360px screen. */
export function DemoBlock({ title, children, className }: DemoBlockProps) {
  return (
    <section className={cn('min-w-0 rounded-lg border border-border bg-card text-card-foreground', className)}>
      <h3 className="p-6 px-2 pb-4 text-step font-bold leading-none text-foreground sm:px-6">{title}</h3>
      <div className="space-y-8 px-2 pb-3 sm:px-6 sm:pb-6">{children}</div>
    </section>
  );
}

export interface DemoEntryProps {
  /** The component or prop being shown, e.g. "KeyPointChart and KeyPointList". */
  name: string;
  /** Where it is used and what to know before reusing it. */
  description?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

/** One entry: the component's name, a usage note, then the live sample. */
export function DemoEntry({ name, description, children, className }: DemoEntryProps) {
  return (
    <div className={cn('min-w-0 space-y-3', className)}>
      <div className="space-y-1">
        <h4 className="text-sm font-medium">{name}</h4>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </div>
      {children}
    </div>
  );
}

/** Inline code in a usage note; long names may break anywhere so a phone never scrolls sideways. */
export function Code({ children }: { children: React.ReactNode }) {
  return <code className="break-all font-mono text-xs">{children}</code>;
}

export default DemoSection;
