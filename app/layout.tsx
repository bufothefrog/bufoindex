import type { Metadata } from 'next'
import { IBM_Plex_Mono, Instrument_Sans } from 'next/font/google'
import './globals.css'
import { ThemeProvider } from '@/contexts/ThemeContext'

// The variables feed --font-sans and --font-mono in app/globals.css.
const instrumentSans = Instrument_Sans({
  subsets: ['latin'],
  variable: '--font-instrument-sans',
})

const plexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-plex-mono',
})

// Applies the persisted theme (same localStorage key as contexts/ThemeContext.tsx)
// before first paint so dark-preference users don't get a white flash.
const themeInitScript = `(function(){try{var t=localStorage.getItem('bufo-theme');var d=t==='dark'||(t!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var c=document.documentElement.classList;c.remove('light','dark');c.add(d?'dark':'light');}catch(e){}try{var p=JSON.parse(localStorage.getItem('bufo-preferences')||'null');if(p&&p.state&&p.state.motion===false)document.documentElement.setAttribute('data-motion','paused');}catch(e){}})();`

export const metadata: Metadata = {
  metadataBase: new URL('https://bufoindex.com'),
  title: {
    template: '%s | BufoIndex',
    default: 'BufoIndex',
  },
  description:
    'Interactive personal-finance calculators: paycheck allocation, Monte Carlo retirement modeling, and portfolio rebalancing. Client-side.',
  openGraph: {
    siteName: 'BufoIndex',
    type: 'website',
    url: 'https://bufoindex.com',
  },
  twitter: {
    card: 'summary_large_image',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={`${instrumentSans.variable} ${plexMono.variable}`} suppressHydrationWarning>
      <body className="font-sans">
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:text-foreground focus:ring-2 focus:ring-ring"
        >
          Skip to content
        </a>
        <ThemeProvider>
          {children}
        </ThemeProvider>
      </body>
    </html>
  )
}
