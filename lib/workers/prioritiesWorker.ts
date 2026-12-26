/**
 * Dedicated Web Worker entry for Priorities: answers the runner in
 * lib/store/prioritiesRunner.ts with calculatePriorities, whose saving lever
 * reruns the retirement Monte Carlo several times.
 */

import { calculatePriorities } from '../calculations/priorities';
import { exposeCalculation } from './exposeCalculation';

exposeCalculation(calculatePriorities);
