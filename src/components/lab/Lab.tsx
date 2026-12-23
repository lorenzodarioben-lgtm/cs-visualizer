import { CaretDown } from '../icons';
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import type { VisualizerKey } from '../../features/order';
import { useStage } from '../../stage/stageContext';
import type { StageState } from '../../stage/states';
import { useSettings } from '../shell/settings';

export type LabFacts = {
  concept: string;
  timeComplexity: string;
  spaceComplexity: string;
  useCases: readonly string[];
  edgeCases: readonly string[];
};

type LabProps<K extends VisualizerKey> = {
  room: K;
  title: string;
  description: string;
  /** Short name standing at the back of the room. */
  sign: string;
  /** Latest moment to draw. The caller memoises it. */
  scene: StageState<K>;
  narration: string;
  pseudocode?: readonly string[];
  activeLine?: number;
  facts: LabFacts;
  /** Accessible name of the 3D picture. */
  picture: string;
  /** Flat version, used in 2D and wherever WebGL is missing. */
  flat: ReactNode;
  /** Laid over the free part of the stage: legends and live readouts. */
  overlay?: ReactNode;
  /** Keyboard access to the 3D picture, where it has any. */
  pictureControl?: ReactNode;
  controls: ReactNode;
  aside?: ReactNode;
  dock: ReactNode;
};

/** The layout every visualizer shares: controls left, reasoning right, transport below, room behind. */
export function Lab<K extends VisualizerKey>({
  room,
  title,
  description,
  sign,
  scene,
  narration,
  pseudocode,
  activeLine,
  facts,
  picture,
  flat,
  overlay,
  pictureControl,
  controls,
  aside,
  dock,
}: LabProps<K>) {
  const { status, show, frame } = useStage();
  const { view } = useSettings();
  const slot = useRef<HTMLDivElement>(null);
  const is3d = view === 'depth' && status !== 'off';

  useLayoutEffect(() => {
    const host = slot.current;
    if (!host || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      const box = host.getBoundingClientRect();
      const top = box.top + window.scrollY;
      frame({
        top,
        left: box.left,
        right: document.documentElement.clientWidth - box.right,
        bottom: window.innerHeight - top - box.height,
      });
    };
    // The observer reports once the page has been laid out, so measuring never forces a layout.
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    observer.observe(document.documentElement);
    return () => observer.disconnect();
  }, [frame]);

  useEffect(() => {
    show(room, scene, { sign });
  }, [room, scene, show, sign]);

  return (
    <main id="workspace" className="lab" data-view={is3d ? 'depth' : 'flat'} tabIndex={-1}>
      <div className="lab-stage" ref={slot}>
        {is3d ? <div className="sr-only" role="img" aria-label={picture} /> : flat}
        {is3d ? pictureControl : null}
        {overlay}
      </div>

      <div className="lab-dock">{dock}</div>

      <section className="lab-controls" aria-label="Setup">
        <h1>{title}</h1>
        <p className="lab-description">{description}</p>
        {controls}
      </section>

      <aside className="lab-reasoning" aria-label={`${title} explanation`}>
        <p className="narration" aria-live="polite">
          {narration}
        </p>
        {aside}
        {pseudocode ? (
          <ol className="code" aria-label="Pseudocode">
            {pseudocode.map((line, index) => (
              <li key={index} aria-current={activeLine === index + 1 ? 'step' : undefined}>
                <code>{line}</code>
              </li>
            ))}
          </ol>
        ) : null}
        <details className="facts">
          <summary className="focus-ring">
            How it works <CaretDown size={14} weight="bold" aria-hidden="true" />
          </summary>
          <p>{facts.concept}</p>
          <dl>
            <div>
              <dt>Time</dt>
              <dd>{facts.timeComplexity}</dd>
            </div>
            <div>
              <dt>Space</dt>
              <dd>{facts.spaceComplexity}</dd>
            </div>
            <div>
              <dt>Good for</dt>
              <dd>{facts.useCases.join(', ')}</dd>
            </div>
            <div>
              <dt>Edge cases</dt>
              <dd>{facts.edgeCases.join(', ')}</dd>
            </div>
          </dl>
        </details>
      </aside>
    </main>
  );
}
