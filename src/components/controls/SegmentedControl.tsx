export type SegmentOption<T extends string> = {
  value: T;
  label: string;
};

type SegmentedControlProps<T extends string> = {
  label?: string;
  value: T;
  options: SegmentOption<T>[];
  onChange: (value: T) => void;
  ariaLabel?: string;
};

/** A compact set of mutually-exclusive pill buttons (radio-group semantics). */
export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
  ariaLabel,
}: SegmentedControlProps<T>) {
  return (
    <div className="grid min-w-0 gap-2">
      {label ? <span className="control-label truncate">{label}</span> : null}
      <div role="radiogroup" aria-label={ariaLabel ?? label} className="segmented-control">
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(option.value)}
              className="focus-ring"
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
