'use client';

import { useEffect } from 'react';
import { usePreferencesStore } from '@/lib/store/preferencesStore';
import { cn } from '@/lib/utils';

export type MotionToggleProps = {
  className?: string;
};

/**
 * The footer's one motion control: pauses the wires site-wide (WCAG 2.2.2) by
 * setting data-motion="paused" on the root, which the wire-run variant reads.
 * It shows the default until the store has hydrated, so the markup matches the server's.
 */
export default function MotionToggle({ className }: MotionToggleProps) {
  const hasHydrated = usePreferencesStore((s) => s.hasHydrated);
  const stored = usePreferencesStore((s) => s.motion);
  const setMotion = usePreferencesStore((s) => s.setMotion);
  const moving = hasHydrated ? stored : true;

  useEffect(() => {
    // Until then the inline script in the root layout has set it from storage.
    if (!hasHydrated) return;
    const root = document.documentElement;
    if (moving) root.removeAttribute('data-motion');
    else root.setAttribute('data-motion', 'paused');
  }, [hasHydrated, moving]);

  return (
    <button
      type="button"
      aria-pressed={!moving}
      onClick={() => setMotion(!moving)}
      className={cn(
        'inline-flex min-h-8 -my-1.75 items-center rounded-sm text-math underline underline-offset-3 hover:text-foreground',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
        className
      )}
    >
      {moving ? 'Pause motion' : 'Play motion'}
    </button>
  );
}
