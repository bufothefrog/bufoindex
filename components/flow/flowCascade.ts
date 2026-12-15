/**
 * The wires' run after an edit: the wires below the edited step flow one
 * after another, each for the same whole number of cycles so its dots stop
 * where they rest, all of it within the pulse; the wires above stay still.
 * With no edited step every wire flows as long as the Flow says.
 */

export type FlowItemKind = 'step' | 'wire';

export interface CascadeTimings {
  staggerMs: number;
  cycleMs: number;
  pulseMs: number;
}

/** One wire's run: a start delay and a cycle count (0 still, null for as long as the Flow flows). */
export interface WireRun {
  delayMs: number;
  runs: number | null;
}

/** One run per wire, in order, given the Flow's items and the index of the edited step (null: none known). */
export function cascadeRuns(items: readonly FlowItemKind[], from: number | null, { staggerMs, cycleMs, pulseMs }: CascadeTimings): WireRun[] {
  const wires = items.map((kind, index) => ({ kind, index })).filter((item) => item.kind === 'wire');
  if (from === null || from < 0 || from >= items.length) return wires.map(() => ({ delayMs: 0, runs: null }));
  const below = wires.filter((wire) => wire.index > from).length;
  // The delays shrink when there are many wires, so at least one whole cycle fits after the last start.
  const room = Math.max(0, pulseMs - cycleMs);
  const stagger = below > 1 ? Math.min(staggerMs, room / (below - 1)) : 0;
  const lastDelay = stagger * Math.max(0, below - 1);
  const runs = Math.max(1, Math.floor((pulseMs - lastDelay) / cycleMs));
  let k = 0;
  return wires.map((wire) => (wire.index > from ? { delayMs: Math.round(stagger * k++), runs } : { delayMs: 0, runs: 0 }));
}

/** The direct child of `list` that holds `node`, or null. */
export function itemOf(list: Element, node: EventTarget | null): Element | null {
  let current = node instanceof Element ? node : null;
  while (current && current.parentElement !== list) current = current.parentElement;
  return current;
}

/** Writes each wire's run onto its dots (custom properties the wave animation reads). */
export function applyCascade(list: Element, step: Element | null, timings: CascadeTimings): void {
  const items = Array.from(list.children);
  const kinds = items.map((item): FlowItemKind => (item.querySelector('[data-wire]') ? 'wire' : 'step'));
  const from = step ? items.indexOf(step) : null;
  const runs = cascadeRuns(kinds, from === -1 ? null : from, timings);
  const dots = items.flatMap((item) => {
    const dot = item.querySelector<HTMLElement>('[data-wire]');
    return dot ? [dot] : [];
  });
  dots.forEach((dot, i) => {
    const run = runs[i];
    if (run.runs === null) {
      dot.style.removeProperty('--wire-delay');
      dot.style.removeProperty('--wire-runs');
    } else {
      dot.style.setProperty('--wire-delay', `${run.delayMs}ms`);
      dot.style.setProperty('--wire-runs', String(run.runs));
    }
  });
}
