import { UtilityBar } from '@/components/shared/UtilityBar';

export type LegacyShellProps = {
  children: React.ReactNode;
};

/** The previous page chrome, kept for the pages not yet rebuilt and for not-found. */
export default function LegacyShell({ children }: LegacyShellProps) {
  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 pt-3">
        <UtilityBar />
      </div>

      <main id="main-content" className="container mx-auto px-4 pt-2 pb-8">
        {children}
      </main>

      <footer className="container mx-auto px-4 pb-8 text-center text-xs text-muted-foreground">
        <a
          href="https://github.com/bufothefrog/bufoindex"
          className="underline underline-offset-4 hover:text-foreground"
          target="_blank"
          rel="noreferrer"
        >
          Source
        </a>
        <span className="mx-2" aria-hidden="true">·</span>
        <span>AGPL-3.0</span>
      </footer>
    </div>
  );
}
