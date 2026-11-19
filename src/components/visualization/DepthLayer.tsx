import { useEffect, useRef } from 'react';
import { useReducedMotion } from '../../lib/animation/useReducedMotion';
import type { DepthScene } from './depthScene';

type DepthLayerProps = {
  active: boolean;
  revision: unknown;
  selection?: number | null;
  durationMs?: number;
  className?: string;
};

export function DepthLayer({
  active,
  revision,
  selection,
  durationMs = 150,
  className = 'depth-canvas',
}: DepthLayerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scene = useRef<DepthScene | null>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = canvas?.parentElement;
    if (!active || !canvas || !stage || typeof WebGL2RenderingContext === 'undefined') return;

    let cancelled = false;
    const mountedAt = performance.now();
    void import('./depthScene')
      .then(({ createDepthScene }) => {
        if (cancelled) return;
        scene.current = createDepthScene(canvas, stage, reducedMotion, mountedAt);
        scene.current?.sync(0);
      })
      .catch(() => {
        // SVG and HTML surfaces stay visible if the GPU renderer cannot load.
      });

    return () => {
      cancelled = true;
      scene.current?.dispose();
      scene.current = null;
    };
  }, [active, reducedMotion]);

  useEffect(() => {
    scene.current?.sync(durationMs + (durationMs ? 20 : 0));
  }, [revision, selection, durationMs]);

  return active ? (
    <canvas key={String(reducedMotion)} className={className} ref={canvasRef} aria-hidden="true" />
  ) : null;
}
