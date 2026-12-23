import { describe, expect, it } from 'vitest';
import { createRace } from '../algorithms/race';
import type { SortAlgorithm } from '../sortingTypes';

const ALL: SortAlgorithm[] = ['bubble', 'selection', 'insertion', 'merge', 'quick'];

describe('createRace', () => {
  const { lanes, steps } = createRace(ALL, [9, 4, 7, 1, 8, 2, 6]);

  it('sorts every lane and runs until the slowest one is done', () => {
    for (const lane of lanes) expect(lane.steps.at(-1)!.array).toEqual([1, 2, 4, 6, 7, 8, 9]);
    expect(steps).toHaveLength(Math.max(...lanes.map((lane) => lane.steps.length)));
    expect(steps.at(-1)!.finished).toHaveLength(ALL.length);
  });

  it('ranks by step count and lets ties share a rank', () => {
    for (const a of lanes)
      for (const b of lanes)
        expect(Math.sign(a.rank - b.rank)).toBe(Math.sign(a.steps.length - b.steps.length));
    const tied = createRace(['bubble', 'bubble'], [3, 1, 2]);
    expect(tied.lanes.map((lane) => lane.rank)).toEqual([1, 1]);
  });
});
