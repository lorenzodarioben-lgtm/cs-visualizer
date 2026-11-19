import {
  ArrowCounterClockwise,
  ArrowLeft,
  ArrowRight,
  Coin,
  HandPalm,
  LockKey,
  LockKeyOpen,
} from '@phosphor-icons/react';
import { useState } from 'react';
import { ControlButton } from '../../../components/controls/ControlButton';
import { SelectControl } from '../../../components/controls/SelectControl';
import { DepthStage } from '../../../components/visualization/DepthStage';
import { DepthViewSwitch } from '../../../components/visualization/DepthViewSwitch';
import { useDepthView, type DepthView } from '../../../components/visualization/useDepthView';
import { VisualizerHeading } from '../../../components/layout/VisualizerHeading';
import { ExplanationPanel } from '../../../components/explanation/ExplanationPanel';
import { PseudocodePanel } from '../../../components/explanation/PseudocodePanel';
import { generateStateMachineSteps, transitionTable } from '../algorithms/turnstileMachine';
import type { StateMachineStep, TurnstileInput, TurnstileState } from '../stateMachineTypes';

const pseudocode = [
  'state = Locked',
  'on input',
  '  if transition changes state: move to next state',
  '  else stay in current state',
  'record transition in history',
];

export function StateMachineVisualizer() {
  const [view, setView] = useDepthView();
  const [inputs, setInputs] = useState<(TurnstileInput | string)[]>([]);
  const [initialState, setInitialState] = useState<TurnstileState>('Locked');
  const steps = generateStateMachineSteps(initialState, inputs);
  const current = steps.at(-1)!;

  function trigger(input: TurnstileInput) {
    setInputs((items) => [...items, input]);
  }

  return (
    <section className="viz-section">
      <VisualizerHeading
        title="Turnstile"
        description="Send a coin or push the gate to trace its state transitions."
      />
      <div className="viz-column">
        <div className="viz-stage">
          <div className="stage-header">
            <div className="sort-stage-title">
              <h3>State diagram</h3>
              <span
                className="stage-status"
                data-tone={current.currentState === 'Locked' ? 'compare' : 'done'}
              >
                {current.currentState}
              </span>
            </div>
            <DepthViewSwitch view={view} onChange={setView} />
          </div>
          <div className="state-inputs" role="group" aria-label="Turnstile controls">
            <ControlButton variant="primary" onClick={() => trigger('coin')}>
              <Coin size={20} aria-hidden="true" /> Insert coin
            </ControlButton>
            <ControlButton onClick={() => trigger('push')}>
              <HandPalm size={20} aria-hidden="true" /> Push turnstile
            </ControlButton>
            <ControlButton
              variant="ghost"
              onClick={() => setInputs([])}
              disabled={inputs.length === 0}
            >
              <ArrowCounterClockwise size={18} aria-hidden="true" /> Reset history
            </ControlButton>
          </div>
          <div className="stage-body">
            <StateDiagram current={current} view={view} />
          </div>
        </div>
        <div className="viz-settings">
          <div className="control-tray state-settings">
            <SelectControl
              label="Initial state"
              value={initialState}
              onChange={(state) => {
                setInitialState(state);
                setInputs([]);
              }}
              options={[
                { value: 'Locked', label: 'Locked' },
                { value: 'Unlocked', label: 'Unlocked' },
              ]}
            />
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <TransitionTable />
            <HistoryList step={current} />
          </div>
        </div>
      </div>

      <ExplanationPanel
        content={{
          title: 'Turnstile finite state machine',
          currentStep: current.description,
          concept:
            'A finite state machine has a fixed set of states. Inputs trigger transitions, and each transition depends only on the current state and the input.',
          timeComplexity: 'O(1) per input',
          spaceComplexity: 'O(h) for displayed history',
          useCases: ['UI workflows', 'Protocol states', 'Game logic', 'Parsers'],
          edgeCases: ['No-op transitions', 'Invalid inputs', 'Repeated inputs'],
        }}
      >
        <PseudocodePanel lines={pseudocode} activeLine={current.codeLine} />
      </ExplanationPanel>
    </section>
  );
}

function StateDiagram({ current, view }: { current: StateMachineStep; view: DepthView }) {
  const locked = current.currentState === 'Locked';
  const transition = current.transition?.changed ? current.transition.input : undefined;
  const turns = current.history.filter(({ changed, input }) => changed && input === 'push').length;
  return (
    <DepthStage
      className="state-depth"
      view={view}
      revision={current}
      role="img"
      aria-label={`The turnstile is ${current.currentState.toLowerCase()}. Coin unlocks it. Push locks it.`}
    >
      <div className="state-stage-content">
        <div
          className="turnstile-model"
          data-turnstile-turns={turns}
          data-blocked-event={
            locked && current.input === 'push' && !transition ? current.history.length : undefined
          }
          data-locked={locked}
          aria-hidden="true"
        />
        <div className="state-diagram">
          <div className="state-node" data-current={locked} data-state="locked">
            <LockKey size="1.75rem" aria-hidden="true" />
            Locked
          </div>
          <div className="state-edges" aria-hidden="true">
            <span data-active={transition === 'coin' || undefined}>
              coin <ArrowRight size={16} />
            </span>
            <span data-active={transition === 'push' || undefined}>
              <ArrowLeft size={16} /> push
            </span>
          </div>
          <div className="state-node" data-current={!locked} data-state="unlocked">
            <LockKeyOpen size="1.75rem" aria-hidden="true" />
            Unlocked
          </div>
        </div>
      </div>
    </DepthStage>
  );
}

function TransitionTable() {
  const rows = [
    transitionTable.Locked.coin,
    transitionTable.Locked.push,
    transitionTable.Unlocked.coin,
    transitionTable.Unlocked.push,
  ];
  return (
    <div className="viz-card overflow-hidden">
      <p className="control-label mb-3">Transition table</p>
      <div className="overflow-x-auto">
        <table className="w-full text-left font-mono text-sm">
          <thead className="control-label">
            <tr>
              <th className="pb-1 font-medium">From</th>
              <th className="font-medium">Input</th>
              <th className="font-medium">To</th>
            </tr>
          </thead>
          <tbody className="text-slate-700 dark:text-slate-200">
            {rows.map((row) => (
              <tr
                className="border-t border-slate-200/70 dark:border-slate-800"
                key={`${row.from}-${row.input}`}
              >
                <td className="py-1.5 font-medium">{row.from}</td>
                <td>{row.input}</td>
                <td>{row.to}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function HistoryList({ step }: { step: StateMachineStep }) {
  return (
    <div className="viz-card">
      <p className="control-label mb-3">Transition history</p>
      <div className="max-h-52 space-y-1.5 overflow-auto">
        {step.history.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No inputs yet. Trigger coin or push.
          </p>
        ) : (
          step.history.map((item, index) => (
            <div
              className="rounded-md surface-inset px-2.5 py-1.5 font-mono text-xs"
              key={`${item.input}-${index}`}
            >
              <span className="font-semibold text-slate-900 dark:text-slate-100">{item.from}</span>
              <span className="text-slate-400"> + </span>
              <span className="font-semibold text-indigo-700 dark:text-indigo-300">
                {item.input}
              </span>
              <span className="text-slate-400"> &rarr; </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">{item.to}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
