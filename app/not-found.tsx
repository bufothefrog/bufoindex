import type { Route } from 'next';
import Link from 'next/link';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { CALCULATOR_IDS, CALCULATORS } from '@/lib/calculators/registry';
import LegacyShell from '@/app/(legacy)/LegacyShell';

export default function NotFound() {
  // A root not-found renders under the root layout only, so it brings its own chrome.
  return (
    <LegacyShell>
      <div className="mx-auto max-w-lg py-16">
        <Card>
          <CardHeader>
            <CardTitle>Page not found</CardTitle>
            <CardDescription>
              The page you requested does not exist. It may have moved, or the URL may be mistyped.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <nav aria-label="Site pages">
              <ul className="space-y-2 text-sm">
                <li>
                  <Link href="/" className="text-primary underline-offset-4 hover:underline">
                    Home
                  </Link>
                </li>
                {CALCULATOR_IDS.map((id) => (
                  <li key={id}>
                    <Link
                      href={CALCULATORS[id].path as Route}
                      className="text-primary underline-offset-4 hover:underline"
                    >
                      {CALCULATORS[id].shortTitle}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </CardContent>
        </Card>
      </div>
    </LegacyShell>
  );
}
