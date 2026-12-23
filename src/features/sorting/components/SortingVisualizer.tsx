import { FlagCheckered, Shuffle } from '../../../components/icons';
import { useCallback, useMemo, useState, type CSSProperties } from 'react';
import { ControlButton } from '../../../components/controls/ControlButton';
import { HeadlineChoice } from '../../../components/controls/SegmentedControl';
import { SliderControl } from '../../../components/controls/SliderControl';
import { Lab } from '../../../components/lab/Lab';
import { Legend } from '../../../components/lab/Legend';
import { Transport } from '../../../components/lab/Transport';
import {
  speedToDelayMs,
  useAnimationController,
} from '../../../lib/animation/useAnimationController';
import { useReducedMotion } from '../../../lib/animation/useReducedMotion';
import { clampNumber, parseNumberList } from '../../../lib/utils/arrays';
import type { Tone } from '../../../stage/palette';
import { createRace, type RaceLane, type RaceStep } from '../algorithms/race';
import { SORT_INFO } from '../algorithms/sortInfo';
import { generateSortSteps, randomArray } from '../algorithms/sortingAlgorithms';
import type { SortAction, SortAlgorithm, SortStep } from '../sortingTypes';
import { SortChart } from './SortChart';

const ALGORITHMS: SortAlgorithm[] = ['bubble', 'selection', 'insertion', 'merge', 'quick'];
const GROWTH: Record<SortAlgorithm, string> = {
  bubble: 'n²',
  selection: 'n²',
  insertion: 'n²',
  merge: 'n log n',
  quick: 'n log n',
};
const OPTIONS = ALGORITHMS.map((value) => ({
  value,
  label: SORT_INFO[value].label.replace(' Sort', ''),
  note: GROWTH[value],
}));
const STARTER = [44, 68, 30, 85, 53, 22, 72, 93, 59, 36, 78, 48, 18, 62, 88, 39, 68, 27];
const LEGEND = [
  { label: 'Compare', tone: 'compare' },
  { label: 'Swap or write', tone: 'swap' },
  { label: 'Pivot', tone: 'pivot' },
  { label: 'Sorted', tone: 'done' },
] as const;
const ACTION_TONE: Record<SortAction, Tone> = {
  initial: 'idle',
  compare: 'compare',
  swap: 'swap',
  overwrite: 'swap',
  'mark-sorted': 'done',
  pivot: 'pivot',
  partition: 'active',
  complete: 'done',
};

/** Shorter than the gap between steps, so a slide always lands before the next one starts. */
function slideDurationMs(stepDelayMs: number): number {
  return Math.round(Math.min(520, Math.max(60, stepDelayMs * 0.8)));
}

const toneOfStep = (step: SortStep) => ACTION_TONE[step.action];
const toneOfRace = (step: RaceStep): Tone => (step.finished.length ? 'done' : 'compare');
const pitchOfRace = (step: RaceStep) => step.finished.length / ALGORITHMS.length;

function pitchOfStep({ highlights, array }: SortStep) {
  const index = highlights.swapping?.[0] ?? highlights.comparing?.[0] ?? highlights.pivot;
  return index === undefined ? 0.5 : array[index] / 100;
}

export function SortingVisualizer() {
  const [algorithm, setAlgorithm] = useState<SortAlgorithm>('bubble');
  const [racing, setRacing] = useState(false);
  const [array, setArray] = useState(STARTER);
  const [speed, setSpeed] = useState(80);
  const [customInput, setCustomInput] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const reduced = useReducedMotion();

  const steps = useMemo(() => generateSortSteps(algorithm, array), [algorithm, array]);
  const race = useMemo(
    () => (racing ? createRace(ALGORITHMS, array) : { lanes: [], steps: [] }),
    [array, racing],
  );
  const delay = speedToDelayMs(speed);
  const solo = useAnimationController<SortStep>(steps, delay);
  const contest = useAnimationController<RaceStep>(race.steps, delay);
  const current = solo.currentStep ?? steps[0];
  const info = SORT_INFO[algorithm];
  const duration = reduced ? 0 : slideDurationMs(delay);
  const tick = contest.currentStepIndex;
  const atStart = solo.currentStepIndex === 0;

  const onEdit = useCallback((index: number, value: number) => {
    setArray((values) => values.map((item, i) => (i === index ? value : item)));
  }, []);

  const scene = useMemo(
    () =>
      racing
        ? {
            lanes: race.lanes.map((lane) => {
              const step = lane.steps[Math.min(tick, lane.steps.length - 1)];
              return {
                key: lane.algorithm,
                name: SORT_INFO[lane.algorithm].label.replace(' Sort', ''),
                step,
                rank: step.action === 'complete' ? lane.rank : undefined,
              };
            }),
            pace: delay,
          }
        : {
            lanes: [{ key: 'solo', name: info.label, step: current }],
            pace: delay,
            onEdit: atStart ? onEdit : undefined,
          },
    [atStart, current, delay, info.label, onEdit, race.lanes, racing, tick],
  );

  function applyCustomArray() {
    const values = parseNumberList(customInput).map((value) =>
      clampNumber(Math.round(value), 1, 100),
    );
    if (values.length < 2) {
      setInputError('Enter at least two numbers from 1 to 100, separated by commas.');
      return;
    }
    setArray(values.slice(0, 42));
    setInputError(null);
  }

  const picture = racing
    ? `Five algorithms sorting the same ${array.length} values, step ${tick + 1} of ${race.steps.length}`
    : `${info.label} bar chart of ${array.length} values, step ${solo.currentStepIndex + 1} of ${steps.length}`;

  return (
    <Lab
      room="sorting"
      title={racing ? 'Sorting race' : info.label}
      description={
        racing
          ? 'Same values, one step each per tick. The algorithm that needs the fewest steps wins.'
          : 'Drag a bar to change its value, then press play.'
      }
      sign={racing ? 'Race' : info.label.replace(' Sort', '')}
      scene={scene}
      narration={racing ? commentary(race.lanes, tick) : current.description}
      pseudocode={racing ? undefined : info.pseudocode}
      activeLine={current.codeLine}
      facts={info}
      picture={picture}
      flat={
        racing ? (
          <div className="flat race-charts">
            {race.lanes.map((lane) => (
              <SortChart
                key={lane.algorithm}
                step={lane.steps[Math.min(tick, lane.steps.length - 1)]}
                label={`${SORT_INFO[lane.algorithm].label} bar chart`}
                durationMs={duration}
              />
            ))}
          </div>
        ) : (
          <SortChart step={current} label={picture} durationMs={duration} />
        )
      }
      overlay={<Legend items={LEGEND} />}
      aside={racing ? <Leaderboard lanes={race.lanes} tick={tick} /> : null}
      controls={
        <>
          <HeadlineChoice
            label="Algorithm"
            value={racing ? ('' as SortAlgorithm) : algorithm}
            options={OPTIONS}
            onChange={(next) => {
              setRacing(false);
              setAlgorithm(next);
            }}
          />
          <ControlButton
            variant={racing ? 'primary' : 'secondary'}
            aria-pressed={racing}
            onClick={() => setRacing((value) => !value)}
          >
            <FlagCheckered size={19} weight="fill" aria-hidden="true" /> Race all five
          </ControlButton>
          <SliderControl
            label="Array size"
            min={2}
            max={42}
            value={array.length}
            onChange={(size) => setArray(randomArray(size))}
          />
          <ControlButton onClick={() => setArray(randomArray(array.length))}>
            <Shuffle size={18} weight="bold" aria-hidden="true" /> Shuffle values
          </ControlButton>
          <form
            className="field"
            onSubmit={(event) => {
              event.preventDefault();
              applyCustomArray();
            }}
          >
            <label className="label" htmlFor="custom-array">
              Your own values
            </label>
            <div className="input-row">
              <input
                id="custom-array"
                className="input"
                value={customInput}
                placeholder="42, 8, 15, 4, 23"
                aria-invalid={inputError !== null}
                aria-describedby="custom-array-hint"
                onChange={(event) => setCustomInput(event.target.value)}
              />
              <ControlButton type="submit">Use</ControlButton>
            </div>
            <p
              id="custom-array-hint"
              className="hint"
              role={inputError ? 'alert' : undefined}
              data-error={inputError ? true : undefined}
            >
              {inputError ?? 'Rounded and clamped to 1-100, up to 42 values.'}
            </p>
          </form>
        </>
      }
      dock={
        racing ? (
          <Transport
            key="race"
            room="sorting"
            controller={contest}
            steps={race.steps}
            toneOf={toneOfRace}
            pitchOf={pitchOfRace}
            speed={speed}
            onSpeedChange={setSpeed}
          />
        ) : (
          <Transport
            key="solo"
            room="sorting"
            controller={solo}
            steps={steps}
            toneOf={toneOfStep}
            pitchOf={pitchOfStep}
            speed={speed}
            onSpeedChange={setSpeed}
          />
        )
      }
    />
  );
}

function commentary(lanes: RaceLane[], tick: number) {
  const done = lanes
    .filter((lane) => tick >= lane.steps.length - 1)
    .sort((a, b) => a.steps.length - b.steps.length);
  const name = (lane: RaceLane) => SORT_INFO[lane.algorithm].label;
  if (done.length === 0)
    return tick === 0 ? 'Five lanes, one array. Press play.' : 'All five are still working.';
  const latest = done[done.length - 1];
  if (done.length === 1) return `${name(latest)} wins in ${latest.steps.length} steps.`;
  return `${name(latest)} finishes after ${latest.steps.length} steps.`;
}

function Leaderboard({ lanes, tick }: { lanes: RaceLane[]; tick: number }) {
  return (
    <ol className="board" aria-label="Race progress">
      {lanes.map((lane) => {
        const total = lane.steps.length;
        const done = tick >= total - 1;
        return (
          <li
            key={lane.algorithm}
            data-done={done || undefined}
            style={{ '--progress': Math.min(1, tick / Math.max(1, total - 1)) } as CSSProperties}
          >
            <span>{SORT_INFO[lane.algorithm].label}</span>
            <span>{done ? `#${lane.rank}, ${total} steps` : Math.min(tick + 1, total)}</span>
          </li>
        );
      })}
    </ol>
  );
}
