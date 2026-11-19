import { useMemo, useState } from 'react';
import { ControlButton } from '../../../components/controls/ControlButton';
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
import { speedToDelayMs } from '../../../lib/animation/useAnimationController';
import { useStepSequence } from '../../../lib/animation/useStepSequence';
import {
  deleteAtIndexSteps,
  deleteByValueSteps,
  finalListFromSteps,
  insertAtIndexSteps,
  insertHeadSteps,
  insertTailSteps,
  reverseSteps,
  searchSteps,
} from '../algorithms/linkedListOperations';
import type { LinkedListOperation, LinkedListStep } from '../linkedListTypes';

const pseudocode: Record<LinkedListOperation, string[]> = {
  'insert-head': ['new.next = head', 'head = new', 'if tail is null: tail = new'],
  'insert-tail': ['current = head', 'walk until current.next is null', 'current.next = new tail'],
  'insert-index': ['walk to previous node', 'new.next = previous.next', 'previous.next = new'],
  'delete-value': [
    'walk until value matches',
    'track previous node',
    'if missing: stop',
    'previous.next = current.next',
  ],
  'delete-index': ['walk to index', 'track previous node', 'unlink target node'],
  search: ['current = head', 'compare current.value', 'if match: return index', 'return -1'],
  reverse: [
    'previous = null',
    'current = head',
    'next = current.next; current.next = previous',
    'advance pointers',
    'head = previous',
  ],
};

const INITIAL_LIST = [10, 25, 30, 45];

export function LinkedListVisualizer() {
  const [view, setView] = useDepthView();
  const [value, setValue] = useState(20);
  const [index, setIndex] = useState(2);
  const [speed, setSpeed] = useState(50);
  const {
    data: list,
    steps,
    controller,
    run,
  } = useStepSequence<LinkedListStep, number[]>({
    initialData: INITIAL_LIST,
    initialSteps: searchSteps(INITIAL_LIST, 30),
    deriveData: finalListFromSteps,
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
  const ids = useMemo(() => traceNodeIds(steps, (step) => step.list, moveListIds), [steps]);
  const frame = ids[controller.currentStepIndex] ?? ids[0];

  return (
    <section className="viz-section">
      <VisualizerHeading
        title="Linked list"
        description="Follow the pointers as nodes are inserted, removed, or found."
      />
      <div className="viz-column">
        <div className="viz-stage">
          <div className="stage-header">
            <h3>Node chain</h3>
            <DepthViewSwitch view={view} onChange={setView} />
          </div>
          <PlaybackControls controller={controller} speed={speed} onSpeedChange={setSpeed} />
          <div className="stage-body">
            <div className="stage-metrics">
              <span className="pill">Head: {current.list[0] ?? 'null'}</span>
              <span className="pill">Tail: {current.list.at(-1) ?? 'null'}</span>
              <span className="pill">Length: {current.list.length}</span>
              {current.warning && (
                <span className="inline-flex items-center rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">
                  {current.warning}
                </span>
              )}
            </div>
            <DepthStage
              role="img"
              aria-label={`Singly linked list with ${current.list.length} node${current.list.length === 1 ? '' : 's'}`}
              className="list-depth"
              view={view}
              revision={current}
              durationMs={duration}
              ref={motionStage}
            >
              <div
                className="list-canvas flex min-h-[14rem] items-center gap-0 overflow-x-auto px-5 py-10"
                data-depth-scroll=""
                tabIndex={current.list.length > 1 ? 0 : undefined}
                onKeyDown={scrollDepthStructure}
              >
                {current.list.length === 0 ? (
                  <div className="w-full text-center text-sm font-semibold text-slate-500 dark:text-slate-400">
                    Empty list
                  </div>
                ) : (
                  <div className="list-track">
                    {current.list.map((item, nodeIndex) => (
                      <ListNode
                        key={frame[nodeIndex]}
                        ids={frame}
                        value={item}
                        index={nodeIndex}
                        step={current}
                      />
                    ))}
                  </div>
                )}
              </div>
            </DepthStage>
          </div>
        </div>
        <div className="viz-settings">
          <div className="control-tray max-sm:grid-cols-2 sm:grid-cols-[8rem_8rem_minmax(0,1fr)]">
            <label className="grid gap-2">
              <span className="control-label">Value</span>
              <input
                className="control-input"
                type="number"
                value={value}
                onChange={(event) => setValue(Number(event.target.value))}
              />
            </label>
            <label className="grid gap-2">
              <span className="control-label">Index</span>
              <input
                className="control-input"
                type="number"
                value={index}
                onChange={(event) => setIndex(Number(event.target.value))}
              />
            </label>
            <div className="flex flex-wrap gap-2 lg:col-span-3">
              <ControlButton variant="primary" onClick={() => run(insertHeadSteps(list, value))}>
                Insert head
              </ControlButton>
              <ControlButton onClick={() => run(insertTailSteps(list, value))}>
                Insert tail
              </ControlButton>
              <ControlButton onClick={() => run(insertAtIndexSteps(list, value, index))}>
                Insert at index
              </ControlButton>
              <ControlButton variant="danger" onClick={() => run(deleteByValueSteps(list, value))}>
                Delete value
              </ControlButton>
              <ControlButton variant="danger" onClick={() => run(deleteAtIndexSteps(list, index))}>
                Delete index
              </ControlButton>
              <ControlButton onClick={() => run(searchSteps(list, value), { mutate: false })}>
                Search
              </ControlButton>
              <ControlButton onClick={() => run(reverseSteps(list))}>Reverse</ControlButton>
              <ControlButton variant="ghost" onClick={() => run(insertTailSteps([], value))}>
                Clear + add
              </ControlButton>
            </div>
          </div>
        </div>
      </div>

      <ExplanationPanel
        content={{
          title: 'Singly linked list',
          currentStep: current.description,
          concept:
            'A singly linked list stores values in nodes. Each node points to the next node, so inserting and deleting usually means carefully changing links.',
          timeComplexity:
            'Search/delete by value O(n), insert head O(1), insert tail O(n) without tail pointer',
          spaceComplexity: 'O(1) extra for most operations',
          useCases: ['Queues and stacks', 'Frequent head insertions', 'Teaching pointer logic'],
          edgeCases: ['Empty list', 'One-node list', 'Invalid index', 'Missing value'],
        }}
      >
        <PseudocodePanel lines={pseudocode[current.operation]} activeLine={current.codeLine} />
        {current.result !== undefined && (
          <div className="rounded-2xl surface-inset p-3 text-sm font-semibold text-slate-700 dark:text-slate-200">
            Result: {String(current.result)}
          </div>
        )}
      </ExplanationPanel>
    </section>
  );
}

function moveListIds(
  ids: readonly number[],
  before: LinkedListStep,
  after: LinkedListStep,
  newId: () => number,
) {
  const position = after.targetIndex ?? 0;
  if (after.list.length > before.list.length)
    return [...ids.slice(0, position), newId(), ...ids.slice(position)];
  if (after.list.length < before.list.length)
    return [...ids.slice(0, position), ...ids.slice(position + 1)];
  if (after.operation === 'reverse' && after.result === true) return [...ids].reverse();
  return ids;
}

function ListNode({
  value,
  index,
  step,
  ids,
}: {
  value: number;
  index: number;
  step: LinkedListStep;
  ids: readonly number[];
}) {
  const active = step.currentIndex === index;
  const previous = step.previousIndex === index;
  const target = step.targetIndex === index;
  const hasNext = index < step.list.length - 1;
  const edgeActive = previous && step.currentIndex === index + 1;
  const isReversing = step.operation === 'reverse' && step.currentIndex !== undefined;
  const pointsBack = isReversing && index <= step.currentIndex!;
  const rewired =
    step.targetIndex !== undefined &&
    ((step.operation.startsWith('insert-') && (target || index === step.targetIndex - 1)) ||
      (step.operation.startsWith('delete-') && index === step.targetIndex - 1));
  const signal = isReversing
    ? pointsBack && index > 0 && active
    : step.currentIndex === index + 1 || rewired;
  return (
    <div className="flex shrink-0 items-center" data-motion-node={ids[index]}>
      <div
        className="list-node"
        data-tone={target ? 'done' : active ? 'neutral' : previous ? 'compare' : undefined}
        data-depth-shape="module"
        data-depth-state={
          target ? 'completed' : active ? 'current' : previous ? 'compared' : 'default'
        }
        data-depth-node={ids[index]}
        data-depth-layer={index % 2 ? -7 : 6}
        data-depth={active || target ? 1 : previous ? 0.7 : 0.38}
      >
        <span className="list-address">[{index}]</span>
        <span className="list-value">{value}</span>
        {index === 0 && <span className="list-end list-head">Head</span>}
        {index === step.list.length - 1 && <span className="list-end list-tail">Tail</span>}
      </div>
      <svg
        className="list-cable"
        data-active={edgeActive || undefined}
        viewBox="0 0 43 18"
        aria-hidden="true"
      >
        <line
          className="trace-edge"
          data-depth-edge=""
          data-depth-arrow=""
          data-depth-from={ids[index]}
          data-depth-to={ids[index + (pointsBack ? -1 : 1)]}
          data-depth-hide={(pointsBack && index === 0) || undefined}
          data-depth-signal={signal ? 'forward' : undefined}
          data-active={edgeActive || undefined}
          x1="1"
          x2="38"
          y1="9"
          y2="9"
        />
        <path className="list-arrowhead" d="m31 4 7 5-7 5" />
        <circle className="list-port" cx="3.5" cy="9" r="2.6" />
      </svg>
      {!hasNext && (
        <span className="list-null" aria-hidden="true">
          null
        </span>
      )}
    </div>
  );
}
