'use client';

import { Button } from '@/components/ui/button';

export type ErrorPageProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function ErrorPage({ reset }: ErrorPageProps) {
  return (
    <>
      <h1 className="text-display-sm font-bold tracking-[-0.03em] sm:text-display">Something went wrong</h1>
      <p className="mt-5 max-w-160 text-step">
        Calculator inputs are kept in this browser, so retrying should not lose them.
      </p>
      <p className="mt-7">
        <Button onClick={reset} className="h-auto px-4.5 py-2 text-body font-semibold">
          Try again
        </Button>
      </p>
    </>
  );
}
