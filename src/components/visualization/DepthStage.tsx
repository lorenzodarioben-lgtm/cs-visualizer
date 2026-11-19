import type { ComponentPropsWithRef } from 'react';
import { DepthLayer } from './DepthLayer';
import type { DepthView } from './useDepthView';

type DepthStageProps = ComponentPropsWithRef<'div'> & {
  view: DepthView;
  revision: unknown;
  durationMs?: number;
  selection?: number | null;
};

export function DepthStage({
  view,
  revision,
  durationMs,
  selection,
  children,
  className = '',
  ...props
}: DepthStageProps) {
  return (
    <div className={`canvas-surface depth-stage ${className}`} data-view={view} {...props}>
      <DepthLayer
        active={view === 'depth'}
        revision={revision}
        durationMs={durationMs}
        selection={selection}
      />
      {children}
    </div>
  );
}
