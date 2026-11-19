import { ChartBar, Cube } from '@phosphor-icons/react';
import type { DepthView } from './useDepthView';

export function DepthViewSwitch({
  view,
  onChange,
}: {
  view: DepthView;
  onChange: (view: DepthView) => void;
}) {
  return (
    <div className="chart-view" role="group" aria-label="Diagram view">
      <button
        className="focus-ring"
        type="button"
        aria-pressed={view === 'depth'}
        onClick={() => onChange('depth')}
      >
        <Cube size={16} aria-hidden="true" /> 3D
      </button>
      <button
        className="focus-ring"
        type="button"
        aria-pressed={view === 'flat'}
        onClick={() => onChange('flat')}
      >
        <ChartBar size={16} aria-hidden="true" /> 2D
      </button>
    </div>
  );
}
