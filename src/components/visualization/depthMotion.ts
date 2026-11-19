import { useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import { useReducedMotion } from '../../lib/animation/useReducedMotion';

type NodePosition = { x: number; y: number };

export function nodeTransitionDuration(delayMs: number) {
  return Math.min(230, Math.round(delayMs * 0.73));
}

export function scrollDepthStructure(event: KeyboardEvent<HTMLDivElement>) {
  const host = event.currentTarget;
  if (host.scrollWidth <= host.clientWidth || event.altKey || event.ctrlKey || event.metaKey)
    return;
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  host.scrollBy({ left: event.key === 'ArrowRight' ? 110 : -110 });
}

/** Identity is view metadata. Values and operation results still come from the algorithm timeline. */
export function traceNodeIds<T>(
  steps: readonly T[],
  values: (step: T) => readonly number[],
  change: (
    previous: readonly number[],
    before: T,
    after: T,
    newId: () => number,
  ) => readonly number[],
): readonly (readonly number[])[] {
  if (!steps.length) return [];
  let nextId = 0;
  const newId = () => nextId++;
  const frames: (readonly number[])[] = [values(steps[0]).map(newId)];
  for (let index = 1; index < steps.length; index++) {
    frames.push(change(frames[index - 1], steps[index - 1], steps[index], newId));
  }
  return frames;
}

export function useDepthMotion(
  sequence: unknown,
  index: number,
  enabled: boolean,
  duration: number,
) {
  const stage = useRef<HTMLDivElement>(null);
  const previous = useRef<{
    sequence: unknown;
    index: number;
    positions: Map<string, NodePosition>;
  } | null>(null);
  const running = useRef(new Map<string, Animation>());
  const reduced = useReducedMotion();

  useLayoutEffect(() => {
    const host = stage.current;
    if (!host) return;
    const prior = previous.current;
    const elements = host.querySelectorAll<HTMLElement | SVGGraphicsElement>('[data-motion-node]');
    const before = new Map<string, NodePosition>();
    for (const element of elements) {
      const key = element.getAttribute('data-motion-node')!;
      const value = prior?.positions.get(key);
      if (!value) continue;
      const active = running.current.get(key);
      const offset = active?.playState === 'running' ? getComputedStyle(element).transform : 'none';
      if (offset === 'none') {
        before.set(key, value);
      } else {
        const matrix = new DOMMatrixReadOnly(offset);
        const scale = element instanceof SVGElement ? element.getScreenCTM()?.a || 1 : 1;
        before.set(key, { x: value.x + matrix.m41 * scale, y: value.y + matrix.m42 * scale });
      }
    }
    for (const animation of running.current.values()) animation.cancel();
    running.current.clear();

    const bounds = host.getBoundingClientRect();
    const scroller = host.querySelector<HTMLElement>('[data-depth-scroll]');
    const scrollLeft = scroller?.scrollLeft ?? 0;
    const positions = new Map<string, NodePosition>();
    const animate =
      enabled &&
      !reduced &&
      prior &&
      prior.sequence === sequence &&
      Math.abs(index - prior.index) === 1;

    for (const element of elements) {
      const key = element.getAttribute('data-motion-node')!;
      const rect = element.getBoundingClientRect();
      const position = { x: rect.left - bounds.left + scrollLeft, y: rect.top - bounds.top };
      positions.set(key, position);
      if (!animate || !element.animate) continue;
      const from = before.get(key);
      const scale =
        element instanceof SVGElement ? (element as SVGGraphicsElement).getScreenCTM()?.a || 1 : 1;
      if (!from) {
        const enter = element instanceof SVGElement ? 'translateY(16px)' : 'translateY(22px)';
        const animation = element.animate(
          [
            { transform: enter, opacity: 0.4 },
            { transform: 'none', opacity: 1 },
          ],
          {
            duration,
            easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
          },
        );
        running.current.set(key, animation);
        continue;
      }

      const x = (from.x - position.x) / scale;
      const y = (from.y - position.y) / scale;
      if (Math.abs(x) + Math.abs(y) < 1) continue;
      // A transverse offset puts the two members of a swap on separate paths.
      const length = Math.hypot(x, y);
      const arc = Math.min(element instanceof SVGElement ? 27 : 58, length * 0.24) / length;
      const animation = element.animate(
        [
          { transform: `translate(${x}px, ${y}px)` },
          {
            transform: `translate(${x * 0.44 - y * arc}px, ${y * 0.44 + x * arc}px)`,
            offset: 0.53,
          },
          { transform: 'none' },
        ],
        { duration, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
      );
      running.current.set(key, animation);
    }
    previous.current = { index, sequence, positions };
  }, [duration, enabled, index, reduced, sequence]);

  return stage;
}
