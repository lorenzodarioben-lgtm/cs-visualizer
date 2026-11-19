import { useState, type CSSProperties, type ReactNode } from 'react';
import { DepthLayer } from '../../../components/visualization/DepthLayer';
import { DepthViewSwitch } from '../../../components/visualization/DepthViewSwitch';
import { useDepthView } from '../../../components/visualization/useDepthView';
import { Legend } from '../../../components/visualization/Legend';
import {
  StatusBadge,
  type StatusDescriptor,
  type StatusTone,
} from '../../../components/visualization/StatusBadge';
import { useReducedMotion } from '../../../lib/animation/useReducedMotion';
import type { SortHighlights, SortStep } from '../sortingTypes';

const AXIS_TICKS = [100, 75, 50, 25, 0];
const LEGEND = [
  { label: 'Compare', tone: 'compare' },
  { label: 'Swap / write', tone: 'swap' },
  { label: 'Active range', tone: 'active' },
  { label: 'Pivot', tone: 'pivot' },
  { label: 'Sorted', tone: 'done' },
] as const;

type SortChartProps = {
  step: SortStep;
  algorithmName: string;
  stepIndex: number;
  totalSteps: number;
  durationMs: number;
  status: StatusDescriptor;
  playback: ReactNode;
};

export function SortChart({
  step,
  algorithmName,
  stepIndex,
  totalSteps,
  durationMs,
  status,
  playback,
}: SortChartProps) {
  const [view, setView] = useDepthView();
  const [inspected, setInspected] = useState<number | null>(null);
  const reducedMotion = useReducedMotion();
  const motionDuration = reducedMotion ? 0 : durationMs;
  const count = step.array.length;
  const inspectedIndex = inspected === null ? -1 : step.ids.indexOf(inspected);

  return (
    <>
      <div className="stage-header sort-stage-header">
        <div className="sort-stage-title">
          <h3>Array trace</h3>
          <StatusBadge {...status} />
        </div>
        <DepthViewSwitch view={view} onChange={setView} />
      </div>
      {playback}
      <div
        role="img"
        aria-label={`${algorithmName} bar chart of ${count} values, step ${stepIndex + 1} of ${totalSteps}`}
        aria-description={`Array in order: ${step.array.join(', ')}`}
        className="sort-chart"
        data-view={view}
      >
        <div className="sort-plot">
          <div className="sort-axis" aria-hidden="true">
            {AXIS_TICKS.map((tick) => (
              <div className="sort-tick" style={{ bottom: `${tick}%` }} key={tick}>
                <span>{tick}</span>
              </div>
            ))}
          </div>
          <div className="sort-grid" aria-hidden="true" />
          <DepthLayer
            active={view === 'depth'}
            revision={step}
            selection={inspected}
            className="sort-depth"
            durationMs={motionDuration}
          />
          <div className="sort-bars" aria-hidden="true" onPointerLeave={() => setInspected(null)}>
            {step.ids.map((id, index) => (
              <Bar
                key={id}
                value={step.array[index]}
                index={index}
                count={count}
                highlights={step.highlights}
                durationMs={motionDuration}
                inspected={inspected === id}
                onInspect={() => setInspected(id)}
              />
            ))}
          </div>
          <ComparisonBracket step={step} />
          <div
            className={`sort-indices ${count > 24 ? 'sort-indices-dense' : ''}`}
            aria-hidden="true"
          >
            {step.array.map((_, index) => (
              <span key={index} data-inspecting={index === inspectedIndex || undefined}>
                {String(index).padStart(2, '0')}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="sort-legend">
        <Legend items={LEGEND} />
        <output className="sort-probe" aria-hidden="true">
          {inspectedIndex >= 0
            ? `[${inspectedIndex}] = ${step.array[inspectedIndex]}`
            : `${count} values`}
        </output>
      </div>
    </>
  );
}

function ComparisonBracket({ step }: { step: SortStep }) {
  if (step.action !== 'compare' || step.highlights.comparing?.length !== 2) return null;
  const [a, b] = step.highlights.comparing;
  const count = step.array.length;
  return (
    <div
      className="sort-comparison"
      aria-hidden="true"
      style={{
        left: `${((Math.min(a, b) + 0.5) / count) * 100}%`,
        width: `${(Math.abs(a - b) / count) * 100}%`,
        bottom: `calc(${Math.max(step.array[a], step.array[b])}% + 1.38rem)`,
      }}
    />
  );
}

type BarProps = {
  value: number;
  index: number;
  count: number;
  highlights: SortHighlights;
  durationMs: number;
  inspected: boolean;
  onInspect: () => void;
};

function Bar({ value, index, count, highlights, durationMs, inspected, onInspect }: BarProps) {
  const swapping = highlights.swapping ?? [];
  const isSwapping = swapping.includes(index);
  const positionalSwap = isSwapping && swapping.length > 1;
  const leadSwapper = positionalSwap && index === Math.min(...swapping);
  const tone = barTone(highlights, index, isSwapping);
  const lift = leadSwapper ? -12 : positionalSwap ? -4 : 0;

  return (
    <div
      className="sort-column absolute inset-y-0"
      data-tone={tone}
      data-band={value >= 67 ? 'high' : value <= 34 ? 'low' : 'mid'}
      data-dense={count > 24 || undefined}
      data-inspecting={inspected || undefined}
      onPointerEnter={onInspect}
      style={
        {
          width: `${100 / count}%`,
          transform: `translateX(${index * 100}%)`,
          zIndex: leadSwapper ? 2 : isSwapping ? 1 : undefined,
          '--bar-duration': `${durationMs}ms`,
          '--bar-lift': `${durationMs === 0 ? 0 : lift}px`,
        } as CSSProperties
      }
    >
      <div
        className="sort-bar"
        data-depth-shape="beam"
        data-depth={isSwapping ? 1 : 0.7}
        data-depth-layer={leadSwapper ? 36 : isSwapping ? 18 : undefined}
        style={{ transform: `scaleY(${value / 100})` }}
      />
      <span className="sort-value" style={{ bottom: `${value}%` }}>
        {value}
      </span>
    </div>
  );
}

function barTone(highlights: SortHighlights, index: number, isSwapping: boolean): StatusTone {
  if (highlights.sorted?.includes(index)) return 'done';
  if (highlights.pivot === index) return 'pivot';
  if (isSwapping) return 'swap';
  if (highlights.comparing?.includes(index)) return 'compare';
  const range = highlights.activeRange;
  if (range && index >= range[0] && index <= range[1]) return 'active';
  return 'neutral';
}
