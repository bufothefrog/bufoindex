import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Large, full-width radio card for ChoiceGroup. It expects a parent with
 * role="radiogroup" that handles arrow-key navigation.
 */

interface OptionCardBaseProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
  className?: string;
}

export interface OptionCardProps extends OptionCardBaseProps {
  selected: boolean;
  onSelect: () => void;
  /** Roving tabindex, managed by the parent radiogroup. */
  tabIndex?: number;
  /**
   * A small tag after the title ("Typical"). It is the card's accessible
   * description, not part of its name; `id` must be unique on the page.
   */
  tag?: { id: string; text: string };
}

const SURFACE =
  'group flex w-full min-h-[64px] items-center gap-4 rounded-xl border p-4 text-left transition-colors ' +
  'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

const TONE = {
  default: 'border-border bg-card text-card-foreground hover:border-sage-400 dark:hover:border-sage-500',
  selected: 'border-sage-400 bg-sage-50 text-foreground dark:border-sage-500 dark:bg-sage-800/50',
} as const;

function CardBody({
  title,
  description,
  icon: Icon,
  selected,
  tag,
}: OptionCardBaseProps & { selected?: boolean; tag?: OptionCardProps['tag'] }) {
  return (
    <>
      {Icon && (
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sage-100 dark:bg-sage-700"
          aria-hidden="true"
        >
          <Icon className="h-5 w-5 text-sage-600 dark:text-sage-300" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            'block font-semibold leading-snug',
            selected ? 'text-sage-700 dark:text-sage-200' : 'text-foreground'
          )}
        >
          {title}
          {tag && (
            <span
              id={tag.id}
              aria-hidden="true"
              className="ml-2 inline-block rounded-full border border-border px-2 py-0.5 align-middle text-xs font-medium text-muted-foreground"
            >
              {tag.text}
            </span>
          )}
        </span>
        {description && (
          <span className="mt-0.5 block text-sm text-muted-foreground">{description}</span>
        )}
      </span>
    </>
  );
}

export function OptionCard(props: OptionCardProps) {
  const { title, description, icon, className, selected, onSelect, tabIndex, tag } = props;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-describedby={tag?.id}
      tabIndex={tabIndex}
      onClick={onSelect}
      className={cn(SURFACE, selected ? TONE.selected : TONE.default, className)}
    >
      <CardBody title={title} description={description} icon={icon} selected={selected} tag={tag} />
      <span
        className={cn(
          'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
          selected
            ? 'border-sage-600 bg-sage-600 text-white dark:border-sage-400 dark:bg-sage-400 dark:text-sage-900'
            : 'border-muted-foreground/40'
        )}
        aria-hidden="true"
      >
        {selected && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
      </span>
    </button>
  );
}

export default OptionCard;
