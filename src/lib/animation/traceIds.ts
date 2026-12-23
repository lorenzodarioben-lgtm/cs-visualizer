/**
 * Works out which value is which across a timeline, so an object keeps its identity when it
 * moves. Identity is view metadata. Values and results still come from the algorithm steps.
 */
export function traceNodeIds<T>(
  steps: readonly T[],
  values: (step: T) => readonly number[],
  change: (
    previous: readonly number[],
    before: T,
    after: T,
    newId: () => number,
  ) => readonly number[],
  firstId = 0,
): readonly (readonly number[])[] {
  if (!steps.length) return [];
  let nextId = firstId;
  const newId = () => nextId++;
  const frames: (readonly number[])[] = [values(steps[0]).map(newId)];
  for (let index = 1; index < steps.length; index++) {
    frames.push(change(frames[index - 1], steps[index - 1], steps[index], newId));
  }
  return frames;
}
