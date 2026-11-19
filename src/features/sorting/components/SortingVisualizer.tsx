import { Shuffle } from '@phosphor-icons/react';
import { useMemo, useState } from 'react';
import { SliderControl } from '../../../components/controls/SliderControl';
import { SelectControl } from '../../../components/controls/SelectControl';
import { ControlButton } from '../../../components/controls/ControlButton';
import { ExplanationPanel } from '../../../components/explanation/ExplanationPanel';
import { PseudocodePanel } from '../../../components/explanation/PseudocodePanel';
import type { StatusMap } from '../../../components/visualization/StatusBadge';
import { SortChart } from './SortChart';
import { PlaybackControls } from '../../../components/layout/PlaybackControls';
import { VisualizerHeading } from '../../../components/layout/VisualizerHeading';
import {
  speedToDelayMs,
  useAnimationController,
} from '../../../lib/animation/useAnimationController';
import { clampNumber, parseNumberList } from '../../../lib/utils/arrays';
import { generateSortSteps, randomArray } from '../algorithms/sortingAlgorithms';
import { SORT_INFO } from '../algorithms/sortInfo';
import type { SortAlgorithm, SortStep } from '../sortingTypes';

/**
 * Keep the slide a little shorter than the gap between steps so a swap always
 * finishes before the next step begins, and cap it so slow speeds are not
 * sluggish.
 */
function slideDurationMs(stepDelayMs: number): number {
  return Math.round(Math.min(520, Math.max(60, stepDelayMs * 0.8)));
}

const algorithms: SortAlgorithm[] = ['bubble', 'selection', 'insertion', 'merge', 'quick'];
const starterArray = [44, 68, 30, 85, 53, 22, 72, 93, 59, 36, 78, 48, 18, 62, 88, 39, 68, 27];

const ACTION_STATUS: StatusMap<SortStep['action']> = {
  initial: { tone: 'neutral', label: 'Ready' },
  compare: { tone: 'compare', label: 'Comparing' },
  swap: { tone: 'swap', label: 'Swapping' },
  overwrite: { tone: 'swap', label: 'Writing' },
  'mark-sorted': { tone: 'done', label: 'Locked in' },
  pivot: { tone: 'pivot', label: 'Pivot' },
  partition: { tone: 'active', label: 'Partitioning' },
  complete: { tone: 'done', label: 'Sorted' },
};

export function SortingVisualizer() {
  const [algorithm, setAlgorithm] = useState<SortAlgorithm>('bubble');
  const [arraySize, setArraySize] = useState(starterArray.length);
  const [speed, setSpeed] = useState(55);
  const [array, setArray] = useState(starterArray);
  const [customInput, setCustomInput] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);

  const steps = useMemo(() => generateSortSteps(algorithm, array), [algorithm, array]);
  const stepDelayMs = speedToDelayMs(speed);
  const controller = useAnimationController<SortStep>(steps, stepDelayMs);
  const current = controller.currentStep ?? steps[0];
  const info = SORT_INFO[algorithm];
  const durationMs = slideDurationMs(stepDelayMs);
  const status = ACTION_STATUS[current.action];

  function generateNewArray(size = arraySize) {
    setArray(randomArray(size));
    setInputError(null);
  }

  function applyCustomArray() {
    const values = parseNumberList(customInput).map((value) =>
      clampNumber(Math.round(value), 1, 100),
    );
    if (values.length < 2) {
      setInputError('Enter at least two numbers (1-100), separated by commas.');
      return;
    }
    const trimmed = values.slice(0, 42);
    setArray(trimmed);
    setArraySize(trimmed.length);
    setInputError(null);
  }

  return (
    <section className="viz-section sort-workspace" data-tone={status.tone}>
      <VisualizerHeading
        title={info.label}
        description="Follow the comparisons and swaps that put a list in order."
      />
      <div className="viz-column">
        <div className="viz-stage sort-stage" data-playing={controller.isPlaying || undefined}>
          <SortChart
            step={current}
            algorithmName={info.label}
            stepIndex={controller.currentStepIndex}
            totalSteps={controller.totalSteps}
            durationMs={durationMs}
            status={status}
            playback={
              <PlaybackControls controller={controller} speed={speed} onSpeedChange={setSpeed} />
            }
          />
        </div>
        <div className="viz-settings">
          <div className="control-tray sm:grid-cols-2 xl:grid-cols-4">
            <SelectControl
              label="Algorithm"
              value={algorithm}
              onChange={setAlgorithm}
              options={algorithms.map((item) => ({ value: item, label: SORT_INFO[item].label }))}
            />
            <SliderControl
              label="Array size"
              min={2}
              max={42}
              value={arraySize}
              onChange={(value) => {
                setArraySize(value);
                generateNewArray(value);
              }}
            />
            <div className="flex items-end">
              <ControlButton className="w-full" onClick={() => generateNewArray()}>
                <Shuffle size={16} aria-hidden="true" /> Random array
              </ControlButton>
            </div>
          </div>

          <form
            className="array-form grid gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              applyCustomArray();
            }}
          >
            <span className="control-label">Custom array</span>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                className="control-input flex-1"
                value={customInput}
                placeholder="e.g. 42, 8, 15, 4, 23, 16"
                aria-label="Custom array values"
                aria-invalid={inputError !== null}
                aria-describedby="custom-array-hint"
                onChange={(event) => setCustomInput(event.target.value)}
              />
              <ControlButton type="submit" variant="secondary">
                Use my array
              </ControlButton>
              <ControlButton
                type="button"
                variant="ghost"
                onClick={() => setCustomInput(array.join(', '))}
              >
                Copy current
              </ControlButton>
            </div>
            {inputError ? (
              <p
                id="custom-array-hint"
                role="alert"
                className="text-xs font-semibold text-rose-600 dark:text-rose-400"
              >
                {inputError}
              </p>
            ) : (
              <p id="custom-array-hint" className="text-xs text-slate-500 dark:text-slate-400">
                Values are rounded and clamped to 1-100 (up to 42 items).
              </p>
            )}
          </form>
        </div>
      </div>

      <ExplanationPanel
        content={{
          title: info.label,
          currentStep: current.description,
          concept: info.concept,
          timeComplexity: info.timeComplexity,
          spaceComplexity: info.spaceComplexity,
          useCases: info.useCases,
          edgeCases: info.edgeCases,
        }}
      >
        <PseudocodePanel lines={info.pseudocode} activeLine={current.codeLine} />
      </ExplanationPanel>
    </section>
  );
}
