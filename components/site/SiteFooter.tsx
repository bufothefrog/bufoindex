import { cn } from '@/lib/utils';

export type SiteFooterProps = {
  className?: string;
};

export default function SiteFooter({ className }: SiteFooterProps) {
  return (
    <footer
      className={cn('flex flex-wrap justify-between gap-x-5 gap-y-2 border-t border-ink px-7 py-4 text-chip text-muted-foreground', className)}
    >
      <p>Not tax or investment advice.</p>
    </footer>
  );
}
