/**
 * A calculator laid out as a guided flow: main stages revealed one at a time
 * by Next, then optional stages ("what-ifs") opened one at a time below the
 * last. The state is two counts, kept per calculator in the preferences store.
 */

export interface GuideState {
  /** Main stages shown, 1..stages. */
  reached: number;
  /** Optional stages open, 0..extras. */
  open: number;
}

export interface GuideShape {
  stages: number;
  extras: number;
}

function count(value: unknown, min: number, max: number): number | null {
  return typeof value === 'number' && Number.isInteger(value) ? Math.min(max, Math.max(min, value)) : null;
}

/** A stored guide state, kept only when both counts are whole numbers; clamped to the shape. */
export function readGuide(value: unknown, shape: GuideShape): GuideState | null {
  if (typeof value !== 'object' || value === null) return null;
  const stored = value as { reached?: unknown; open?: unknown };
  const reached = count(stored.reached, 1, shape.stages);
  const open = count(stored.open, 0, shape.extras);
  if (reached === null || open === null) return null;
  // Optional stages open only below the last main stage.
  return { reached, open: reached < shape.stages ? 0 : open };
}

/**
 * Where a visit starts: the stored state; else, for a visitor whose answers
 * were saved before the guide existed, everything shown; else the first stage.
 */
export function startGuide(stored: unknown, returning: boolean, shape: GuideShape): GuideState {
  const read = readGuide(stored, shape);
  if (read) return read;
  return returning ? { reached: shape.stages, open: shape.extras } : { reached: 1, open: 0 };
}

/** One step on: the next main stage, then the next optional one; the last state stays. */
export function advanceGuide(state: GuideState, shape: GuideShape): GuideState {
  if (state.reached < shape.stages) return { reached: state.reached + 1, open: 0 };
  return { reached: state.reached, open: Math.min(shape.extras, state.open + 1) };
}
