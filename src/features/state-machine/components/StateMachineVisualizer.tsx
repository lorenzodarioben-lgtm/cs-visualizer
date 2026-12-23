import {
  ArrowCounterClockwise,
  Coin,
  HandPalm,
  LockKey,
  LockKeyOpen,
} from '../../../components/icons';
import { useCallback, useMemo, useState } from 'react';
import { ControlButton } from '../../../components/controls/ControlButton';
import { SegmentedControl } from '../../../components/controls/SegmentedControl';
import { Lab } from '../../../components/lab/Lab';
import { Legend } from '../../../components/lab/Legend';
import { ViewSwitch } from '../../../components/lab/ViewSwitch';
import { useSettings } from '../../../components/shell/settings';
import { note } from '../../../lib/sound';
import { generateStateMachineSteps, transitionTable } from '../algorithms/turnstileMachine';
import type { StateMachineStep, TurnstileInput, TurnstileState } from '../stateMachineTypes';

const PSEUDOCODE = [
  'state = Locked',
  'on input',
  '  if transition changes state: move to next state',
  '  else stay in current state',
  'record transition in history',
];

const FACTS = {
  concept:
    'A finite state machine has a fixed set of states. Inputs trigger transitions, and each transition depends only on the current state and the input.',
  timeComplexity: 'O(1) per input',
  spaceComplexity: 'O(h) for displayed history',
  useCases: ['UI workflows', 'Protocol states', 'Game logic', 'Parsers'],
  edgeCases: ['No-op transitions', 'Invalid inputs', 'Repeated inputs'],
};

const LEGEND = [
  { label: 'Locked', tone: 'compare' },
  { label: 'Unlocked', tone: 'done' },
] as const;

const STATES = [
  { value: 'Locked', label: 'Locked' },
  { value: 'Unlocked', label: 'Unlocked' },
] as const satisfies readonly { value: TurnstileState; label: string }[];

const RULES = [
  transitionTable.Locked.coin,
  transitionTable.Locked.push,
  transitionTable.Unlocked.coin,
  transitionTable.Unlocked.push,
];

export function StateMachineVisualizer() {
  const [inputs, setInputs] = useState<TurnstileInput[]>([]);
  const [initialState, setInitialState] = useState<TurnstileState>('Locked');
  const { sound } = useSettings();
  const current = useMemo(
    () => generateStateMachineSteps(initialState, inputs).at(-1)!,
    [initialState, inputs],
  );
  const turns = current.history.filter(({ changed, input }) => changed && input === 'push').length;

  const trigger = useCallback(
    (input: TurnstileInput) => {
      setInputs((items) => [...items, input]);
      if (sound) note(input === 'coin' ? 0.9 : 0.25, true);
    },
    [sound],
  );
  const scene = useMemo(
    () => ({ step: current, turns, onInput: trigger }),
    [current, trigger, turns],
  );

  return (
    <Lab
      room="state-machine"
      title="Turnstile"
      description="Click the coin slot or shove an arm. The machine only ever knows its state."
      sign={current.currentState === 'Locked' ? 'Locked' : 'Open'}
      scene={scene}
      narration={current.description}
      pseudocode={PSEUDOCODE}
      activeLine={current.codeLine}
      facts={FACTS}
      picture={`The turnstile is ${current.currentState.toLowerCase()}. Coin unlocks it. Push locks it.`}
      flat={<StateDiagram step={current} />}
      overlay={
        <>
          <Legend items={LEGEND} />
          <p className="readout">
            State <b>{current.currentState}</b>
          </p>
        </>
      }
      controls={
        <>
          <SegmentedControl
            label="Initial state"
            value={initialState}
            options={STATES}
            onChange={(state) => {
              setInitialState(state);
              setInputs([]);
            }}
          />
          <table className="rules">
            <caption className="label">Transition table</caption>
            <thead>
              <tr>
                <th scope="col">From</th>
                <th scope="col">Input</th>
                <th scope="col">To</th>
              </tr>
            </thead>
            <tbody>
              {RULES.map((rule) => (
                <tr
                  key={`${rule.from}-${rule.input}`}
                  data-active={
                    (current.transition?.from === rule.from &&
                      current.transition.input === rule.input) ||
                    undefined
                  }
                >
                  <td>{rule.from}</td>
                  <td>{rule.input}</td>
                  <td>{rule.to}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      }
      dock={
        <div className="transport" data-inputs="" role="group" aria-label="Turnstile controls">
          <button type="button" className="play focus-ring" onClick={() => trigger('coin')}>
            <Coin size={22} weight="fill" aria-hidden="true" />
            <span>Insert coin</span>
          </button>
          <button
            type="button"
            className="play focus-ring"
            data-variant="plain"
            onClick={() => trigger('push')}
          >
            <HandPalm size={22} weight="fill" aria-hidden="true" />
            <span>Push</span>
          </button>
          <ol className="history" aria-label="Input history">
            {current.history.length === 0 ? <li className="empty">No inputs yet</li> : null}
            {current.history.map((item, index) => (
              <li key={index} data-changed={item.changed || undefined}>
                <span>{item.input}</span>
                <span>{item.to}</span>
              </li>
            ))}
          </ol>
          <ControlButton
            variant="ghost"
            onClick={() => setInputs([])}
            disabled={inputs.length === 0}
          >
            <ArrowCounterClockwise size={18} weight="bold" aria-hidden="true" /> Reset
          </ControlButton>
          <ViewSwitch />
        </div>
      }
    />
  );
}

function StateDiagram({ step }: { step: StateMachineStep }) {
  const locked = step.currentState === 'Locked';
  const moved = step.transition?.changed ? step.transition.input : undefined;
  return (
    <div
      className="flat state-flat"
      role="img"
      aria-label={`The turnstile is ${step.currentState.toLowerCase()}. Coin unlocks it. Push locks it.`}
    >
      <div className="state-node" data-tone={locked ? 'compare' : 'idle'}>
        <LockKey size={40} weight="fill" /> Locked
      </div>
      <div className="state-links">
        <span data-active={moved === 'coin' || undefined}>coin</span>
        <span data-active={moved === 'push' || undefined}>push</span>
      </div>
      <div className="state-node" data-tone={locked ? 'idle' : 'done'}>
        <LockKeyOpen size={40} weight="fill" /> Unlocked
      </div>
    </div>
  );
}
