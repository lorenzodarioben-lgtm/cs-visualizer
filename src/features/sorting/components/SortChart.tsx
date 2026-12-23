import type { CSSProperties } from 'react';
import type { Tone } from '../../../stage/palette';
import type { SortStep } from '../sortingTypes';

type SortChartProps = { step: SortStep; label: string; durationMs: number };

/** Flat bar chart. Bars are keyed by identity, so a swap slides two bars past each other. */
export function SortChart({ step, label, durationMs }: SortChartProps) {
  const count = step.array.length;
  return (
    <div
      className="flat sort-chart"
      role="img"
      aria-label={label}
      aria-description={`Array in order: ${step.array.join(', ')}`}
      data-dense={count > 24 || undefined}
      style={{ '--slide': `${durationMs}ms` } as CSSProperties}
    >
      {step.ids.map((id, index) => (
        <div
          key={id}
          className="sort-column"
          data-tone={toneOf(step, index)}
          style={{ width: `${100 / count}%`, transform: `translateX(${index * 100}%)` }}
        >
          <div className="sort-bar" style={{ transform: `scaleY(${step.array[index] / 100})` }} />
          <span style={{ bottom: `${step.array[index]}%` }}>{step.array[index]}</span>
        </div>
      ))}
    </div>
  );
}

function toneOf({ highlights: h }: SortStep, index: number): Tone {
  if (h.swapping?.includes(index)) return 'swap';
  if (h.pivot === index) return 'pivot';
  if (h.comparing?.includes(index)) return 'compare';
  if (h.sorted?.includes(index)) return 'done';
  const range = h.activeRange;
  return range && index >= range[0] && index <= range[1] ? 'active' : 'idle';
}
