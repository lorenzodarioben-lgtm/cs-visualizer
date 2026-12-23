import { useRef, type KeyboardEvent } from 'react';

export type SegmentOption<T extends string> = {
  value: T;
  label: string;
  /** Short fact shown beside the option, such as its complexity. */
  note?: string;
};

type ChoiceProps<T extends string> = {
  label: string;
  value: T;
  options: readonly SegmentOption<T>[];
  onChange: (value: T) => void;
};

/** Arrow keys move the choice, as they do in a native radio group. */
function useRadioKeys<T extends string>({ value, options, onChange }: ChoiceProps<T>) {
  const group = useRef<HTMLDivElement>(null);
  function onKeyDown(event: KeyboardEvent) {
    const step =
      event.key === 'ArrowDown' || event.key === 'ArrowRight'
        ? 1
        : event.key === 'ArrowUp' || event.key === 'ArrowLeft'
          ? -1
          : 0;
    if (!step) return;
    event.preventDefault();
    const index = options.findIndex((option) => option.value === value);
    const next = (index + step + options.length) % options.length;
    onChange(options[next].value);
    group.current?.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
  }
  return { group, onKeyDown };
}

/** A compact row of mutually exclusive options. */
export function SegmentedControl<T extends string>(
  props: ChoiceProps<T> & { hideLabel?: boolean },
) {
  const { label, value, options, onChange, hideLabel } = props;
  const { group, onKeyDown } = useRadioKeys(props);
  return (
    <div className="field">
      {hideLabel ? null : <span className="label">{label}</span>}
      <div
        role="radiogroup"
        aria-label={label}
        className="segments"
        ref={group}
        onKeyDown={onKeyDown}
      >
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={option.value === value}
            tabIndex={option.value === value ? 0 : -1}
            className="focus-ring"
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Options set as headlines. The chosen one swells to its widest cut. */
export function HeadlineChoice<T extends string>(props: ChoiceProps<T>) {
  const { label, value, options, onChange } = props;
  const { group, onKeyDown } = useRadioKeys(props);
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="headlines"
      ref={group}
      onKeyDown={onKeyDown}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          aria-label={option.label}
          tabIndex={option.value === value ? 0 : -1}
          className="focus-ring"
          onClick={() => onChange(option.value)}
        >
          <span className="headline-name">{option.label}</span>
          {option.note ? <span className="headline-note">{option.note}</span> : null}
        </button>
      ))}
    </div>
  );
}
