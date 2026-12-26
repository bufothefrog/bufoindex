import type { MetadataRoute } from 'next';
import { CALCULATOR_IDS, CALCULATORS } from '@/lib/calculators/registry';

const BASE_URL = 'https://bufoindex.com';

export default function sitemap(): MetadataRoute.Sitemap {
  // /demo stays publicly reachable as a component catalog, but it is a
  // developer surface rather than a page worth submitting to search engines
  // (it sets robots noindex, nofollow).
  // The retirement methodology page follows its calculator.
  const routes = [
    '/',
    '/tools/priorities',
    ...CALCULATOR_IDS.flatMap((id) => {
      const { path } = CALCULATORS[id];
      return id === 'retirement' ? [path, `${path}/methodology`] : [path];
    }),
  ];

  // `lastModified` is omitted rather than hardcoded: a frozen date goes stale
  // on the first content change, and self-reported values carry little weight.
  return routes.map((route) => ({
    url: `${BASE_URL}${route === '/' ? '' : route}`,
  }));
}
