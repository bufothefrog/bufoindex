/**
 * Priorities runs off-thread: the saving lever reruns the retirement engine
 * up to about eight times. There is no run store yet (no CalculatorDefinition:
 * the on-track share is the page's own setting); the page debounces and keeps
 * the latest result.
 *
 * The worker literal stays in this module: Turbopack bundles a worker only
 * from `new Worker(new URL(...))` written at the call site.
 */

import { calculatePriorities, type PrioritiesInputs, type PrioritiesTrace } from '@/lib/calculations/priorities';
import { createWorkerRunner } from '@/lib/workers/createWorkerRunner';

export const prioritiesRunner = createWorkerRunner<PrioritiesInputs, PrioritiesTrace>({
  create: () => new Worker(new URL('../workers/prioritiesWorker.ts', import.meta.url)),
  fallback: calculatePriorities,
});
