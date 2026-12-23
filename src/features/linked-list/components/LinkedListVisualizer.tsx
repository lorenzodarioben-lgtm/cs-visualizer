import { ArrowRight } from '../../../components/icons';
import { useCallback, useMemo, useState } from 'react';
import { ControlButton } from '../../../components/controls/ControlButton';
import { Lab } from '../../../components/lab/Lab';
import { Legend } from '../../../components/lab/Legend';
import { Transport } from '../../../components/lab/Transport';
import { traceNodeIds } from '../../../lib/animation/traceIds';
import { speedToDelayMs } from '../../../lib/animation/useAnimationController';
import { useStepSequence } from '../../../lib/animation/useStepSequence';
import type { Tone } from '../../../stage/palette';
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

const PSEUDOCODE: Record<LinkedListOperation, string[]> = {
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

const SIGNS: Record<LinkedListOperation, string> = {
  'insert-head': 'Insert',
  'insert-tail': 'Insert',
  'insert-index': 'Insert',
  'delete-value': 'Delete',
  'delete-index': 'Delete',
  search: 'Search',
  reverse: 'Reverse',
};

const FACTS = {
  concept:
    'A singly linked list stores values in nodes. Each node points to the next node, so inserting and deleting usually means carefully changing links.',
  timeComplexity:
    'Search/delete by value O(n), insert head O(1), insert tail O(n) without tail pointer',
  spaceComplexity: 'O(1) extra for most operations',
  useCases: ['Queues and stacks', 'Frequent head insertions', 'Teaching pointer logic'],
  edgeCases: ['Empty list', 'One-node list', 'Invalid index', 'Missing value'],
};

const LEGEND = [
  { label: 'Current', tone: 'compare' },
  { label: 'Previous', tone: 'active' },
  { label: 'Changed', tone: 'done' },
] as const;

const INITIAL_LIST = [10, 25, 30, 45, 60];
const INITIAL_STEPS = searchSteps(INITIAL_LIST, 45);
const LIMIT = 12;

const toneOf = ({ targetIndex, currentIndex }: LinkedListStep): Tone =>
  targetIndex !== undefined ? 'done' : currentIndex !== undefined ? 'compare' : 'idle';
const pitchOf = ({ currentIndex, targetIndex }: LinkedListStep) =>
  (currentIndex ?? targetIndex ?? 0) / 10;

export function LinkedListVisualizer() {
  const [value, setValue] = useState(20);
  const [position, setPosition] = useState(2);
  const [speed, setSpeed] = useState(38);
  const pace = speedToDelayMs(speed);
  const {
    data: list,
    steps,
    controller,
    run,
  } = useStepSequence<LinkedListStep, number[]>({
    initialData: INITIAL_LIST,
    initialSteps: INITIAL_STEPS,
    deriveData: finalListFromSteps,
    speedMs: pace,
  });
  const index = Math.min(controller.currentStepIndex, steps.length - 1);
  const current = steps[index];
  const ids = useMemo(() => traceNodeIds(steps, (step) => step.list, moveListIds), [steps]);
  const frame = ids[index];
  const shown = current.list;
  const onPick = useCallback(
    (picked: number) => {
      setPosition(picked);
      setValue(shown[picked]);
    },
    [shown],
  );
  const scene = useMemo(
    () => ({ step: current, ids: frame, pace, onPick }),
    [current, frame, onPick, pace],
  );
  const full = list.length >= LIMIT;

  return (
    <Lab
      room="linked-list"
      title="Linked list"
      description="Every arrow is a pointer. Pick a node to fill in its value and index."
      sign={SIGNS[current.operation]}
      scene={scene}
      narration={current.warning ?? current.description}
      pseudocode={PSEUDOCODE[current.operation]}
      activeLine={current.codeLine}
      facts={FACTS}
      picture={`Singly linked list with ${shown.length} nodes: ${shown.join(' to ') || 'empty'}`}
      flat={
        <ol className="flat list-flat" aria-label="Linked list">
          {shown.length === 0 ? <li className="empty">The list is empty.</li> : null}
          {shown.map((item, at) => (
            <li
              key={frame[at]}
              data-node-id={frame[at]}
              data-tone={
                current.targetIndex === at
                  ? 'done'
                  : current.currentIndex === at
                    ? 'compare'
                    : current.previousIndex === at
                      ? 'active'
                      : 'idle'
              }
            >
              <button type="button" className="list-node focus-ring" onClick={() => onPick(at)}>
                {item}
              </button>
              <ArrowRight size={22} weight="bold" aria-hidden="true" />
            </li>
          ))}
          <li className="list-null">null</li>
        </ol>
      }
      overlay={
        <>
          <Legend items={LEGEND} />
          <p className="readout">
            {current.result !== undefined && current.result !== null ? (
              <>
                Result <b>{String(current.result)}</b>
              </>
            ) : (
              <>
                Length <b>{shown.length}</b>
              </>
            )}
          </p>
        </>
      }
      controls={
        <>
          <div className="input-pair">
            <label className="field">
              <span className="label">Value</span>
              <input
                className="input"
                type="number"
                value={value}
                onChange={(event) => setValue(Number(event.target.value))}
              />
            </label>
            <label className="field">
              <span className="label">Index</span>
              <input
                className="input"
                type="number"
                value={position}
                onChange={(event) => setPosition(Number(event.target.value))}
              />
            </label>
          </div>
          <div className="field" role="group" aria-label="Insert">
            <span className="label">Insert value</span>
            <div className="button-row">
              <ControlButton
                variant="primary"
                disabled={full}
                onClick={() => run(insertHeadSteps(list, value))}
              >
                At head
              </ControlButton>
              <ControlButton disabled={full} onClick={() => run(insertTailSteps(list, value))}>
                At tail
              </ControlButton>
              <ControlButton
                disabled={full}
                onClick={() => run(insertAtIndexSteps(list, value, position))}
              >
                At index
              </ControlButton>
            </div>
          </div>
          <div className="field" role="group" aria-label="Delete">
            <span className="label">Delete</span>
            <div className="button-row">
              <ControlButton onClick={() => run(deleteByValueSteps(list, value))}>
                This value
              </ControlButton>
              <ControlButton onClick={() => run(deleteAtIndexSteps(list, position))}>
                This index
              </ControlButton>
            </div>
          </div>
          <div className="button-row">
            <ControlButton onClick={() => run(searchSteps(list, value), { mutate: false })}>
              Search
            </ControlButton>
            <ControlButton onClick={() => run(reverseSteps(list))}>Reverse</ControlButton>
            <ControlButton variant="ghost" onClick={() => run(insertTailSteps([], value))}>
              Start over
            </ControlButton>
          </div>
        </>
      }
      dock={
        <Transport
          room="linked-list"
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
