import type { StatusTone } from './StatusBadge';

type LegendItem = {
  label: string;
  tone: StatusTone | 'frontier' | 'weight' | 'wall';
};

type LegendProps = {
  items: readonly LegendItem[];
};

export function Legend({ items }: LegendProps) {
  return (
    <ul className="stage-legend" aria-label="Color legend">
      {items.map((item) => (
        <li key={item.label}>
          <span aria-hidden="true" data-tone={item.tone} />
          {item.label}
        </li>
      ))}
    </ul>
  );
}
