import type { AlgorithmStep } from '../../../lib/animation/step';
import type { SortAlgorithm, SortStep } from '../sortingTypes';
import { generateSortSteps } from './sortingAlgorithms';

export type RaceLane = { algorithm: SortAlgorithm; steps: SortStep[]; rank: number };
export type RaceStep = AlgorithmStep & { finished: SortAlgorithm[] };

/** Every algorithm on the same array, one step per tick. Fewest steps wins; ties share a rank. */
export function createRace(
  algorithms: readonly SortAlgorithm[],
  array: number[],
): { lanes: RaceLane[]; steps: RaceStep[] } {
  const runs = algorithms.map((algorithm) => ({
    algorithm,
    steps: generateSortSteps(algorithm, array),
  }));
  const lanes = runs.map((run) => ({
    ...run,
    rank: 1 + runs.filter((other) => other.steps.length < run.steps.length).length,
  }));
  const total = Math.max(...lanes.map(({ steps }) => steps.length));
  const steps = Array.from({ length: total }, (_, index): RaceStep => {
    const finished = lanes
      .filter((lane) => index >= lane.steps.length - 1)
      .sort((a, b) => a.steps.length - b.steps.length)
      .map(({ algorithm }) => algorithm);
    return { id: `race-${index}`, description: '', finished };
  });
  return { lanes, steps };
}
