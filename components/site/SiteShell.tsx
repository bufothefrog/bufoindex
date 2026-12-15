import SiteFooter from '@/components/site/SiteFooter';
import SiteHeader from '@/components/site/SiteHeader';

/** The new page chrome: header, main, footer. The root not-found brings it itself. */
export default function SiteShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-background text-body text-foreground">
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[1180px] px-7 pt-9 pb-12 focus:outline-none">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
