import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ControlButton } from '../../../components/controls/ControlButton';
import { SegmentedControl } from '../../../components/controls/SegmentedControl';
import { DepthStage } from '../../../components/visualization/DepthStage';
import {
  nodeTransitionDuration,
  scrollDepthStructure,
  traceNodeIds,
  useDepthMotion,
} from '../../../components/visualization/depthMotion';
import { DepthViewSwitch } from '../../../components/visualization/DepthViewSwitch';
import { useDepthView } from '../../../components/visualization/useDepthView';
import { VisualizerHeading } from '../../../components/layout/VisualizerHeading';
import { ExplanationPanel } from '../../../components/explanation/ExplanationPanel';
import { PseudocodePanel } from '../../../components/explanation/PseudocodePanel';
import { PlaybackControls } from '../../../components/layout/PlaybackControls';
import { Legend } from '../../../components/visualization/Legend';
import { StatusBadge } from '../../../components/visualization/StatusBadge';
import { speedToDelayMs } from '../../../lib/animation/useAnimationController';
import { useStepSequence } from '../../../lib/animation/useStepSequence';
import { parseNumberList } from '../../../lib/utils/arrays';
import {
  finalHeapFromSteps,
  heapExtractRootSteps,
  heapifySteps,
  heapInsertSteps,
  heapPeekSteps,
} from '../algorithms/minHeap';
import type { HeapOrder, HeapStep } from '../heapTypes';

const pseudocode = [
  'insert/extract/heapify operation',
  'compare parent and child nodes',
  'while heap property is violated',
  '  swap parent toward the root',
  'finish with a valid heap',
];

const INITIAL_ARRAY = [42, 15, 23, 8, 16, 4, 31];

export function HeapVisualizer() {
  const [view, setView] = useDepthView();
  const [order, setOrder] = useState<HeapOrder>('min');
  const [value, setValue] = useState(12);
  const [rawArray, setRawArray] = useState('42, 15, 23, 8, 16, 4, 31');
  const [speed, setSpeed] = useState(52);
  const [inspectedIndex, setInspectedIndex] = useState<number | null>(null);
  const {
    data: heap,
    steps,
    controller,
    run,
  } = useStepSequence<HeapStep, number[]>({
    initialData: finalHeapFromSteps(heapifySteps(INITIAL_ARRAY)),
    initialSteps: heapifySteps(INITIAL_ARRAY),
    deriveData: finalHeapFromSteps,
    speedMs: speedToDelayMs(speed),
  });
  const current = controller.currentStep ?? steps[0];
  const duration = nodeTransitionDuration(speedToDelayMs(speed));
  const motionStage = useDepthMotion(
    steps,
    controller.currentStepIndex,
    view === 'depth',
    duration,
  );
  const ids = useMemo(() => traceNodeIds(steps, (step) => step.heap, moveHeapIds), [steps]);
  const frame = ids[controller.currentStepIndex] ?? ids[0];

  function changeOrder(next: HeapOrder) {
    setOrder(next);
    // Re-heapify the current values under the new ordering so the view stays valid.
    run(heapifySteps(heap, next));
  }

  const displayHeap = current.heap;
  const levelCount = displayHeap.length ? Math.floor(Math.log2(displayHeap.length)) + 1 : 0;
  const heapScroller = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const scroller = heapScroller.current;
    if (view === 'depth' && scroller) {
      scroller.scrollLeft = (scroller.scrollWidth - scroller.clientWidth) / 2;
    }
  }, [levelCount, view]);

  return (
    <section className="viz-section">
      <VisualizerHeading
        title={order === 'min' ? 'Min-heap' : 'Max-heap'}
        description="See how each operation restores the heap property."
      />
      <div className="viz-column">
        <div className="viz-stage">
          <div className="stage-header">
            <h3>Heap structure</h3>
            <DepthViewSwitch view={view} onChange={setView} />
          </div>
          <PlaybackControls controller={controller} speed={speed} onSpeedChange={setSpeed} />
          <div className="stage-body">
            <div className="stage-metrics">
              <Legend
                items={[
                  { label: 'Compared', tone: 'compare' },
                  { label: 'Swapped', tone: 'swap' },
                  { label: 'Normal', tone: 'visit' },
                ]}
              />
              <StatusBadge
                tone={current.valid ? 'done' : 'swap'}
                label={current.valid ? 'Valid heap' : 'Fixing heap'}
              />
            </div>

            <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_12rem]">
              <DepthStage
                role="img"
                aria-label={`${order === 'min' ? 'Min' : 'Max'}-heap binary tree with ${displayHeap.length} nodes`}
                className="heap-depth"
                view={view}
                revision={current}
                selection={inspectedIndex}
                durationMs={duration}
                ref={motionStage}
              >
                <div
                  className="heap-canvas"
                  data-depth-scroll=""
                  ref={heapScroller}
                  tabIndex={displayHeap.length > 7 ? 0 : undefined}
                  onKeyDown={scrollDepthStructure}
                >
                  {displayHeap.length === 0 ? (
                    <p className="text-body p-4 text-sm">
                      The heap is empty. Insert a value or heapify an array.
                    </p>
                  ) : (
                    <HeapTree
                      step={current}
                      ids={frame}
                      inspectedIndex={inspectedIndex}
                      depthView={view === 'depth'}
                    />
                  )}
                </div>
              </DepthStage>
              <div className="viz-card min-w-0">
                <p className="control-label mb-3">Backing array</p>
                {displayHeap.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">Empty</p>
                ) : (
                  <div className="grid grid-cols-4 gap-2">
                    {displayHeap.map((item, index) => (
                      <HeapArrayCell
                        key={`${item}-${index}`}
                        value={item}
                        index={index}
                        step={current}
                        inspected={index === inspectedIndex}
                        onInspect={setInspectedIndex}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        <div className="viz-settings">
          <div className="control-tray sm:grid-cols-2 lg:grid-cols-3">
            <SegmentedControl
              label="Heap order"
              value={order}
              onChange={changeOrder}
              options={[
                { value: 'min', label: 'Min-heap' },
                { value: 'max', label: 'Max-heap' },
              ]}
            />
            <label className="grid min-w-0 gap-2">
              <span className="control-label">Value</span>
              <input
                className="control-input"
                type="number"
                value={value}
                onChange={(event) => setValue(Number(event.target.value))}
              />
            </label>
            <div className="flex flex-wrap items-end gap-2 sm:col-span-2 lg:col-span-3">
              <ControlButton
                variant="primary"
                onClick={() => run(heapInsertSteps(heap, value, order))}
              >
                Insert
              </ControlButton>
              <ControlButton onClick={() => run(heapExtractRootSteps(heap, order))}>
                Extract {order === 'min' ? 'min' : 'max'}
              </ControlButton>
              <ControlButton onClick={() => run(heapPeekSteps(heap, order), { mutate: false })}>
                Peek
              </ControlButton>
            </div>
            <label className="grid min-w-0 gap-2 sm:col-span-2 lg:col-span-2">
              <span className="control-label">Heapify from array</span>
              <input
                className="control-input"
                value={rawArray}
                onChange={(event) => setRawArray(event.target.value)}
              />
            </label>
            <div className="flex items-end">
              <ControlButton
                className="w-full"
                onClick={() => run(heapifySteps(parseNumberList(rawArray), order))}
              >
                Heapify
              </ControlButton>
            </div>
          </div>
        </div>
      </div>

      <ExplanationPanel
        content={{
          title: order === 'min' ? 'Min-heap' : 'Max-heap',
          currentStep: current.description,
          concept:
            order === 'min'
              ? 'A min-heap is a complete binary tree where every parent is less than or equal to its children. The smallest value is always at the root.'
              : 'A max-heap is a complete binary tree where every parent is greater than or equal to its children. The largest value is always at the root.',
          timeComplexity: 'Insert/extract O(log n), peek O(1), heapify O(n)',
          spaceComplexity: 'O(1) extra for array operations',
          useCases: ['Priority queues', 'Schedulers', 'Dijkstra-style algorithms'],
          edgeCases: ['Empty heap', 'One-item heap', 'Duplicate priorities'],
        }}
      >
        <PseudocodePanel lines={pseudocode} activeLine={current.codeLine} />
        {current.result !== undefined && (
          <div className="surface-inset p-3 text-sm font-semibold">
            Returned value: {current.result}
          </div>
        )}
      </ExplanationPanel>
    </section>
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

function HeapTree({
  step,
  ids,
  inspectedIndex,
  depthView,
}: {
  step: HeapStep;
  ids: readonly number[];
  inspectedIndex: number | null;
  depthView: boolean;
}) {
  const depth = Math.floor(Math.log2(step.heap.length));
  const width = depthView ? Math.max(350, 2 ** depth * 68) : Math.max(280, 2 ** depth * 64);
  const pitch = depthView ? 72 : 63;
  const height = Math.max(180, 90 + depth * pitch);
  const positions = step.heap.map((_, index) => {
    const level = Math.floor(Math.log2(index + 1));
    const columns = 2 ** level;
    const column = index + 1 - columns;
    return { x: (width * (column + 0.5)) / columns, y: 44 + level * pitch, level };
  });

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      className={depthView && depth <= 2 ? 'heap-tree-compact' : undefined}
    >
      {positions.slice(1).map((child, index) => {
        const parentIndex = Math.floor(index / 2);
        const parent = positions[parentIndex];
        const tone = heapTone(step, index + 1);
        return (
          <line
            className="trace-edge"
            data-depth-edge=""
            data-depth-from={ids[parentIndex]}
            data-depth-to={ids[index + 1]}
            data-active={
              inspectedIndex === parentIndex || inspectedIndex === index + 1 || undefined
            }
            data-tone={tone !== 'visit' && heapTone(step, parentIndex) === tone ? tone : undefined}
            key={index}
            x1={parent.x}
            y1={parent.y}
            x2={child.x}
            y2={child.y}
            strokeWidth="1.5"
          />
        );
      })}
      {positions.map(({ x, y, level }, index) => (
        <g
          className="graph-node"
          data-tone={heapTone(step, index)}
          data-depth-state={
            step.swappedIndices?.includes(index)
              ? 'swapped'
              : step.comparedIndices?.includes(index)
                ? 'compared'
                : 'default'
          }
          data-inspecting={index === inspectedIndex || undefined}
          data-motion-node={ids[index]}
          key={ids[index]}
        >
          <title>
            Index {index}: {step.heap[index]}
          </title>
          <rect
            className="fill-node"
            x={x - 22}
            y={y - 17}
            width="44"
            height="34"
            rx="4"
            data-depth-shape="heap"
            data-depth-node={ids[index]}
            data-depth-layer={16 - level * 11}
            data-depth={heapTone(step, index) === 'visit' ? (index === 0 ? 0.75 : 0.28) : 1}
          />
          <text
            className="trace-node-text"
            x={x}
            y={y}
            textAnchor="middle"
            dominantBaseline="central"
          >
            {step.heap[index]}
          </text>
        </g>
      ))}
    </svg>
  );
}

function heapTone(step: HeapStep, index: number) {
  if (step.swappedIndices?.includes(index)) return 'swap';
  if (step.comparedIndices?.includes(index)) return 'compare';
  return 'visit';
}

function HeapArrayCell({
  value,
  index,
  step,
  inspected,
  onInspect,
}: {
  value: number;
  index: number;
  step: HeapStep;
  inspected: boolean;
  onInspect: (index: number | null) => void;
}) {
  return (
    <div
      className="heap-cell"
      data-tone={heapTone(step, index)}
      data-inspecting={inspected || undefined}
      tabIndex={0}
      aria-label={`Tree index ${index}, value ${value}`}
      onPointerEnter={() => onInspect(index)}
      onPointerLeave={(event) => {
        if (document.activeElement !== event.currentTarget) onInspect(null);
      }}
      onFocus={() => onInspect(index)}
      onBlur={() => onInspect(null)}
    >
      <span>{index}</span>
      {value}
    </div>
  );
}
