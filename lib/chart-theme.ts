/**
 * Theme-aware chart colors, read from the CSS custom properties so charts
 * follow light and dark mode.
 */

export interface ChartTheme {
  /** Gridlines (--border). */
  grid: string;
  /** Axis tick labels and the muted line (--muted-foreground). */
  muted: string;
  /** The 2px ink of the flow pages (the foreground; light on the dark page). */
  ink: string;
  /** The page's highlight for key-point markers (--highlight: the marigold yellow, or the calculator's color), the same in both themes. */
  highlight: string;
  /** Text on the highlight, the same in both themes. */
  highlightText: string;
  /** Monospace font stack for axis ticks, labels and legends (--font-mono). */
  fontMono: string;
}

/**
 * Fallback for the --font-mono token in app/globals.css (Tailwind's default
 * mono stack): used on the server and wherever the variable is not emitted.
 */
export const CHART_FONT_MONO_FALLBACK =
  'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';

/**
 * Gets theme-aware colors for charts, read from `scope` (the document root by
 * default). Read from inside a page's [data-calculator], the highlight is that
 * calculator's color.
 */
export const getChartTheme = (scope?: Element | null): ChartTheme => {
  // Check if we're in a browser environment
  if (typeof window === 'undefined') {
    // Server-side fallback colors (light theme)
    return {
      grid: '#e2e8f0',
      muted: '#64748b',
      ink: '#111111', // --ink, light theme
      highlight: '#FFE45C', // --highlight
      highlightText: '#111111', // --highlight-foreground
      fontMono: CHART_FONT_MONO_FALLBACK
    };
  }

  // Get computed CSS custom property values
  const style = getComputedStyle(scope ?? document.documentElement);

  return {
    grid: `hsl(${style.getPropertyValue('--border').trim()})`,
    muted: `hsl(${style.getPropertyValue('--muted-foreground').trim()})`,
    ink: `hsl(${style.getPropertyValue('--ink').trim()})`,
    highlight: `hsl(${style.getPropertyValue('--highlight').trim()})`,
    highlightText: `hsl(${style.getPropertyValue('--highlight-foreground').trim()})`,
    fontMono: style.getPropertyValue('--font-mono').trim() || CHART_FONT_MONO_FALLBACK
  };
};
