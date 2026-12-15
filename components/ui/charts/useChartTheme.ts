'use client';

import { useEffect, useLayoutEffect, useState, type RefObject } from 'react';
import { useTheme } from '@/contexts/ThemeContext';
import { getChartTheme, type ChartTheme } from '@/lib/chart-theme';

interface ThemeSnapshot {
  resolvedTheme: 'light' | 'dark';
  theme: ChartTheme;
}

const sameTheme = (a: ChartTheme, b: ChartTheme) =>
  (Object.keys(a) as (keyof ChartTheme)[]).every((key) => a[key] === b[key]);

/**
 * The chart palette for the current light or dark theme. Re-reads
 * getChartTheme() whenever ThemeContext resolves to a new theme.
 *
 * Given `scopeRef`, an element of the chart, the colors are read there, so the
 * highlight is the page's own ([data-calculator]); read before the first paint.
 *
 * ThemeProvider swaps the <html> class in its own passive effect, and parent
 * effects run after child effects, so the CSS variables are read in a
 * microtask once the whole commit has flushed.
 */
export function useChartTheme(scopeRef?: RefObject<Element | null>): ChartTheme {
  const { resolvedTheme } = useTheme();
  const [snapshot, setSnapshot] = useState<ThemeSnapshot>(() => ({
    resolvedTheme,
    theme: getChartTheme(),
  }));

  useLayoutEffect(() => {
    if (!scopeRef?.current) return;
    const theme = getChartTheme(scopeRef.current);
    setSnapshot((now) => (sameTheme(now.theme, theme) ? now : { ...now, theme }));
  }, [scopeRef]);

  useEffect(() => {
    if (snapshot.resolvedTheme === resolvedTheme) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setSnapshot({ resolvedTheme, theme: getChartTheme(scopeRef?.current) });
    });
    return () => {
      cancelled = true;
    };
  }, [resolvedTheme, snapshot.resolvedTheme, scopeRef]);

  return snapshot.theme;
}

export default useChartTheme;
