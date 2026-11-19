export type StatusTone = 'neutral' | 'compare' | 'swap' | 'pivot' | 'active' | 'visit' | 'done';
export type StatusDescriptor = { tone: StatusTone; label: string };

/** Maps each action of an algorithm to its badge tone and label. */
export type StatusMap<Action extends string> = Record<Action, StatusDescriptor>;

export function StatusBadge({ tone, label }: StatusDescriptor) {
  return (
    <span className="stage-status" data-tone={tone}>
      {label}
    </span>
  );
}
