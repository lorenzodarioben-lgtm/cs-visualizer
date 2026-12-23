import { useCallback, useMemo, useState } from 'react';
import { ControlButton } from '../../../components/controls/ControlButton';
import { HeadlineChoice } from '../../../components/controls/SegmentedControl';
import { Lab } from '../../../components/lab/Lab';
import { Legend } from '../../../components/lab/Legend';
import { Transport } from '../../../components/lab/Transport';
import { traceNodeIds } from '../../../lib/animation/traceIds';
import { speedToDelayMs } from '../../../lib/animation/useAnimationController';
import { useStepSequence } from '../../../lib/animation/useStepSequence';
import { parseNumberList } from '../../../lib/utils/arrays';
import type { Tone } from '../../../stage/palette';
import {
  finalHeapFromSteps,
  heapExtractRootSteps,
  heapifySteps,
  heapInsertSteps,
  heapPeekSteps,
} from '../algorithms/minHeap';
import type { HeapAction, HeapOrder, HeapStep } from '../heapTypes';

const PSEUDOCODE = [
  'insert/extract/heapify operation',
  'compare parent and child nodes',
  'while heap property is violated',
  '  swap parent toward the root',
  'finish with a valid heap',
];

const INITIAL_ARRAY = [42, 15, 23, 8, 16, 4, 31];
const INITIAL_STEPS = heapifySteps(INITIAL_ARRAY);
/** The tree stays readable up to five levels. */
const LIMIT = 31;

const ORDERS = [
  { value: 'min', label: 'Min-heap', note: 'least first' },
  { value: 'max', label: 'Max-heap', note: 'most first' },
] as const satisfies readonly { value: HeapOrder; label: string; note: string }[];

const LEGEND = [
  { label: 'Compared', tone: 'compare' },
  { label: 'Swapped', tone: 'swap' },
] as const;

const ACTION_TONE: Record<HeapAction, Tone> = {
  initial: 'idle',
  heapify: 'idle',
  compare: 'compare',
  swap: 'swap',
  insert: 'visit',
  extract: 'visit',
  peek: 'visit',
  complete: 'done',
  empty: 'idle',
};

const toneOf = (step: HeapStep) => ACTION_TONE[step.action];
const pitchOf = ({ heap, swappedIndices, comparedIndices }: HeapStep) =>
  Math.min(1, Math.abs(heap[(swappedIndices ?? comparedIndices ?? [0])[0]] ?? 0) / 60);

export function HeapVisualizer() {
  const [order, setOrder] = useState<HeapOrder>('min');
  const [value, setValue] = useState(12);
  const [rawArray, setRawArray] = useState(INITIAL_ARRAY.join(', '));
  const [speed, setSpeed] = useState(42);
  const [inspected, setInspected] = useState<number | null>(null);
  const pace = speedToDelayMs(speed);
  const {
    data: heap,
    steps,
    controller,
    run,
  } = useStepSequence<HeapStep, number[]>({
    initialData: finalHeapFromSteps(INITIAL_STEPS),
    initialSteps: INITIAL_STEPS,
    deriveData: finalHeapFromSteps,
    speedMs: pace,
  });
  const index = Math.min(controller.currentStepIndex, steps.length - 1);
  const current = steps[index];
  const ids = useMemo(() => traceNodeIds(steps, (step) => step.heap, moveHeapIds), [steps]);
  const frame = ids[index];
  const onInspect = useCallback((next: number | null) => setInspected(next), []);
  const scene = useMemo(
    () => ({ step: current, ids: frame, pace, inspected, onInspect }),
    [current, frame, inspected, onInspect, pace],
  );
  const full = heap.length >= LIMIT;
  const root = order === 'min' ? 'min' : 'max';
  const kind = order === 'min' ? 'Min-heap' : 'Max-heap';

  return (
    <Lab
      room="heap"
      title={kind}
      description="One heap, two views: the tree in the air and the array it lives in on the floor."
      sign={root}
      scene={scene}
      narration={current.description}
      pseudocode={PSEUDOCODE}
      activeLine={current.codeLine}
      facts={{
        concept:
          order === 'min'
            ? 'A min-heap is a complete binary tree where every parent is less than or equal to its children. The smallest value is always at the root.'
            : 'A max-heap is a complete binary tree where every parent is greater than or equal to its children. The largest value is always at the root.',
        timeComplexity: 'Insert/extract O(log n), peek O(1), heapify O(n)',
        spaceComplexity: 'O(1) extra for array operations',
        useCases: ['Priority queues', 'Schedulers', 'Dijkstra-style algorithms'],
        edgeCases: ['Empty heap', 'One-item heap', 'Duplicate priorities'],
      }}
      picture={`${kind} binary tree with ${current.heap.length} nodes: ${current.heap.join(', ')}`}
      flat={
        <div className="flat heap-flat">
          <HeapTree step={current} ids={frame} label={`${kind} binary tree`} />
          <ol className="heap-array" aria-label="Backing array">
            {current.heap.map((item, position) => (
              <li key={position} data-tone={heapTone(current, position)}>
                {item}
              </li>
            ))}
          </ol>
        </div>
      }
      overlay={
        <>
          <Legend items={LEGEND} />
          <p className="readout">
            {current.result !== undefined ? (
              <>
                Returned <b>{current.result}</b>
              </>
            ) : current.heap.length === 0 ? (
              'Empty heap'
            ) : current.valid ? (
              'Valid heap'
            ) : (
              'Repairing heap'
            )}
          </p>
        </>
      }
      controls={
        <>
          <HeadlineChoice
            label="Heap order"
            value={order}
            options={ORDERS}
            onChange={(next) => {
              setOrder(next);
              // Rebuild the current values under the new order, so the heap stays valid.
              run(heapifySteps(heap, next));
            }}
          />
          <form
            className="field"
            onSubmit={(event) => {
              event.preventDefault();
              if (!full) run(heapInsertSteps(heap, value, order));
            }}
          >
            <label className="label" htmlFor="heap-value">
              Value
            </label>
            <div className="input-row">
              <input
                id="heap-value"
                className="input"
                type="number"
                value={value}
                onChange={(event) => setValue(Number(event.target.value))}
              />
              <ControlButton type="submit" variant="primary" disabled={full}>
                Insert
              </ControlButton>
            </div>
          </form>
          <div className="button-row">
            <ControlButton onClick={() => run(heapExtractRootSteps(heap, order))}>
              Extract {root}
            </ControlButton>
            <ControlButton onClick={() => run(heapPeekSteps(heap, order), { mutate: false })}>
              Peek
            </ControlButton>
          </div>
          <form
            className="field"
            onSubmit={(event) => {
              event.preventDefault();
              run(heapifySteps(parseNumberList(rawArray).slice(0, LIMIT), order));
            }}
          >
            <label className="label" htmlFor="heap-array">
              Build from an array
            </label>
            <div className="input-row">
              <input
                id="heap-array"
                className="input"
                value={rawArray}
                onChange={(event) => setRawArray(event.target.value)}
              />
              <ControlButton type="submit">Heapify</ControlButton>
            </div>
          </form>
        </>
      }
      dock={
        <Transport
          room="heap"
          controller={controller}
          steps={steps}
          toneOf={toneOf}
          pitchOf={pitchOf}
          speed={speed}
          onSpeedChange={setSpeed}
        />
      }
    />
  );
}

function moveHeapIds(
  ids: readonly number[],
  before: HeapStep,
  after: HeapStep,
  newId: () => number,
) {
  if (after.heap.length > before.heap.length) return [...ids, newId()];
  if (after.heap.length < before.heap.length)
    return after.heap.length ? [ids.at(-1)!, ...ids.slice(1, -1)] : [];
  if (after.action === 'swap' && after.swappedIndices?.length === 2) {
    const [parent, child] = after.swappedIndices;
    const next = [...ids];
    [next[parent], next[child]] = [next[child], next[parent]];
    return next;
  }
  return ids;
}

function heapTone(step: HeapStep, index: number): Tone {
  if (step.swappedIndices?.includes(index)) return 'swap';
  if (step.comparedIndices?.includes(index)) return 'compare';
  return 'idle';
}

function HeapTree({ step, ids, label }: { step: HeapStep; ids: readonly number[]; label: string }) {
  if (step.heap.length === 0)
    return <p className="empty">The heap is empty. Insert a value to start.</p>;
  const depth = Math.floor(Math.log2(step.heap.length));
  const width = Math.max(280, 2 ** depth * 58);
  const height = 60 + depth * 66;
  const spot = (index: number) => {
    const level = Math.floor(Math.log2(index + 1));
    const columns = 2 ** level;
    return { x: (width * (index + 1.5 - columns)) / columns, y: 30 + level * 66 };
  };
  return (
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="heap-tree">
      {step.heap.slice(1).map((_, index) => {
        const child = spot(index + 1);
        const parent = spot(index >> 1);
        return (
          <line
            key={index}
            className="edge"
            x1={parent.x}
            y1={parent.y}
            x2={child.x}
            y2={child.y}
          />
        );
      })}
      {step.heap.map((item, index) => {
        const { x, y } = spot(index);
        return (
          <g
            key={ids[index]}
            className="node"
            data-node-id={ids[index]}
            data-tone={heapTone(step, index)}
            style={{ transform: `translate(${x}px, ${y}px)` }}
          >
            <rect x="-23" y="-19" width="46" height="38" rx="9" />
            <text textAnchor="middle" dominantBaseline="central">
              {item}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
