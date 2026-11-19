import type { CSSProperties } from 'react';

type SliderControlProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (value: number) => void;
};

export function SliderControl({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = '',
  onChange,
}: SliderControlProps) {
  return (
    <label className="grid min-w-0 gap-2">
      <span className="control-label flex items-center justify-between gap-2">
        <span className="min-w-0 truncate">{label}</span>
        <span className="slider-value" aria-hidden="true">
          {value}
          {suffix}
        </span>
      </span>
      <input
        className="range-input focus-ring"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={suffix ? `${value}${suffix}` : undefined}
        style={{ '--range-progress': `${((value - min) / (max - min)) * 100}%` } as CSSProperties}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}
