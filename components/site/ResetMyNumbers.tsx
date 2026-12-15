'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { isDefaultProfile } from '@/lib/profile/defaults';
import { useProfileStore } from '@/lib/store/profileStore';
import { cn } from '@/lib/utils';

export type ResetMyNumbersProps = {
  className?: string;
};

const FOCUS = 'rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink';
// 32px targets that keep the footer at its one-line height.
const TARGET = 'inline-flex min-h-8 -my-1.75 items-center';

/**
 * Home only, once answers are saved: "Reset my numbers", which asks before
 * erasing. Erase restores the default profile; Keep (or Escape) puts the link back.
 */
export default function ResetMyNumbers({ className }: ResetMyNumbersProps) {
  const onHome = usePathname() === '/';
  const hasHydrated = useProfileStore((s) => s.hasHydrated);
  const changed = useProfileStore((s) => !isDefaultProfile(s.profile));
  const [asking, setAsking] = useState(false);
  const [erased, setErased] = useState(false);
  const linkRef = useRef<HTMLButtonElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  // Where focus goes once the swap has rendered.
  const focusNext = useRef<'keep' | 'link' | null>(null);

  useEffect(() => {
    if (focusNext.current === 'keep') keepRef.current?.focus();
    if (focusNext.current === 'link') linkRef.current?.focus();
    focusNext.current = null;
  }, [asking]);

  const ask = () => {
    focusNext.current = 'keep';
    setErased(false);
    setAsking(true);
  };
  const keep = () => {
    focusNext.current = 'link';
    setAsking(false);
  };
  const erase = () => {
    useProfileStore.getState().reset();
    setAsking(false);
    setErased(true);
    // The control is gone, so focus moves to the page's content.
    document.getElementById('main-content')?.focus();
  };

  const shown = onHome && hasHydrated && changed;
  return (
    <div className={cn('flex items-center', className)}>
      <p role="status" className="sr-only">
        {erased && onHome ? 'Saved answers erased.' : ''}
      </p>
      {shown && !asking ? (
        <button
          ref={linkRef}
          type="button"
          onClick={ask}
          className={cn(TARGET, 'text-math underline underline-offset-3 hover:text-foreground', FOCUS)}
        >
          Reset my numbers
        </button>
      ) : null}
      {shown && asking ? (
        <div
          role="group"
          aria-labelledby="reset-my-numbers-ask"
          className="flex flex-wrap items-center gap-x-3 text-math"
          onKeyDown={(event) => {
            if (event.key === 'Escape') keep();
          }}
        >
          <span id="reset-my-numbers-ask" className="text-foreground">
            Erase saved answers?
          </span>
          <button type="button" onClick={erase} className={cn(TARGET, 'font-semibold text-foreground underline underline-offset-3', FOCUS)}>
            Erase
          </button>
          <button ref={keepRef} type="button" onClick={keep} className={cn(TARGET, 'underline underline-offset-3 hover:text-foreground', FOCUS)}>
            Keep
          </button>
        </div>
      ) : null}
    </div>
  );
}
