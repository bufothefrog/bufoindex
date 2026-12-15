/**
 * Two formats the leverage dashboard headline and the /demo chart sample
 * share: compact currency and the horizon in years.
 */

/** formatCurrency options shared by the leverage headline: "$1.2M". */
export const COMPACT = { compact: true } as const;

/** The horizon in years as the headline prints it: whole, or to one decimal. */
export function yearsText(months: number): string {
  const years = months / 12;
  return String(years % 1 === 0 ? years : years.toFixed(1));
}
