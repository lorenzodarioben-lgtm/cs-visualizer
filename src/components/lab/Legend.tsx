import type { Tone } from '../../stage/palette';

/** Colour key for the current room. */
export function Legend({ items }: { items: readonly { label: string; tone: Tone }[] }) {
  return (
    <ul className="legend" aria-label="Color legend">
      {items.map((item) => (
        <li key={item.label}>
          <span aria-hidden="true" data-tone={item.tone} />
          {item.label}
        </li>
      ))}
    </ul>
  );
}
