import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import App from '../../App';
import { GraphVisualizer } from '../graph/components/GraphVisualizer';
import { HeapVisualizer } from '../heap/components/HeapVisualizer';
import { LinkedListVisualizer } from '../linked-list/components/LinkedListVisualizer';
import { createDepthGeometry, type DepthShape } from '../../components/visualization/depthModels';

describe('navigation presentation', () => {
  it('renders every visualizer nav entry with an icon', () => {
    render(<App />);
    const nav = screen.getByRole('navigation', { name: /visualizers/i });
    const buttons = within(nav).getAllByRole('button');
    expect(buttons).toHaveLength(6);
    for (const button of buttons) {
      expect(button.querySelector('svg')).not.toBeNull();
    }
  });

  it('marks the active nav entry with aria-current', () => {
    render(<App />);
    const nav = screen.getByRole('navigation', { name: /visualizers/i });
    const current = within(nav)
      .getAllByRole('button')
      .filter((button) => button.getAttribute('aria-current') === 'page');
    expect(current).toHaveLength(1);
  });
});

describe('graph theming', () => {
  it('draws nodes with theme-aware fill classes rather than fixed colours', () => {
    const { container } = render(<GraphVisualizer />);
    const circles = [...container.querySelectorAll('circle')];
    expect(circles.length).toBeGreaterThan(0);
    for (const circle of circles) {
      // Fill is driven by a Tailwind class so it adapts to light/dark, not a baked hex attribute.
      expect(circle.getAttribute('class') ?? '').toMatch(/fill-/);
      expect(circle.getAttribute('fill')).toBeNull();
      expect(circle.getAttribute('data-depth-shape')).toBe('orb');
    }
  });
});

describe('3D geometry', () => {
  it('uses real spheres for graph nodes', () => {
    const orb = createDepthGeometry('orb');
    expect(orb.type).toBe('SphereGeometry');
    orb.dispose();
  });

  it.each<DepthShape>(['wall', 'tile', 'pin'])('fits the %s within its projected cell', (shape) => {
    const geometry = createDepthGeometry(shape);
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    expect(Math.max(Math.abs(min.x), Math.abs(min.y), max.x, max.y)).toBeLessThan(0.500001);
    geometry.dispose();
  });
});

describe('3D timeline metadata', () => {
  it('keeps heap objects tied to their values when stepping over a swap in either direction', () => {
    const { container } = render(<HeapVisualizer />);
    const valuesByIdentity = () =>
      Object.fromEntries(
        [...container.querySelectorAll('.heap-depth [data-motion-node]')].map((node) => [
          node.getAttribute('data-motion-node'),
          node.querySelector('text')?.textContent,
        ]),
      );
    const scrub = screen.getByRole('slider', { name: 'Jump to step' });
    fireEvent.change(scrub, { target: { value: '2' } });
    const before = valuesByIdentity();
    fireEvent.click(screen.getByRole('button', { name: 'Next step' }));
    expect(container.querySelectorAll('.heap-depth [data-depth-state="swapped"]')).toHaveLength(2);
    expect(valuesByIdentity()).toEqual(before);
    fireEvent.click(screen.getByRole('button', { name: 'Previous step' }));
    expect(valuesByIdentity()).toEqual(before);
  });

  it('reverses linked-list object identities and retains the new state through a view switch', () => {
    const { container } = render(<LinkedListVisualizer />);
    const ids = () =>
      [...container.querySelectorAll('.list-depth [data-depth-node]')].map((node) =>
        node.getAttribute('data-depth-node'),
      );
    const original = ids();
    fireEvent.click(screen.getByRole('button', { name: 'Reverse' }));
    const timeline = screen.getByRole<HTMLInputElement>('slider', { name: 'Jump to step' });
    fireEvent.change(timeline, { target: { value: timeline.max } });
    expect(ids()).toEqual(original.reverse());
    const step = timeline.value;
    fireEvent.click(screen.getByRole('button', { name: '2D' }));
    expect(timeline.value).toBe(step);
    expect(ids()).toEqual(original);
    fireEvent.click(screen.getByRole('button', { name: '3D' }));
    expect(timeline.value).toBe(step);
    expect(ids()).toEqual(original);
  });

  it('shows the SVG and keeps stepping when WebGL is unavailable', () => {
    const { container } = render(<GraphVisualizer />);
    fireEvent.click(screen.getByRole('button', { name: '3D' }));
    expect(container.querySelector('.graph-depth')).not.toHaveAttribute('data-renderer');
    expect(screen.getByRole('img', { name: 'Graph traversal canvas' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Next step' }));
    expect(screen.getByRole('slider', { name: 'Jump to step' })).toHaveAttribute(
      'aria-valuetext',
      'Step 2 of 18',
    );
  });

  it('updates a node chain without spatial animations under reduced motion', () => {
    const animate = vi.fn();
    const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'animate');
    Object.defineProperty(HTMLElement.prototype, 'animate', { value: animate, configurable: true });
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));

    try {
      const { container } = render(<LinkedListVisualizer />);
      fireEvent.click(screen.getByRole('button', { name: '3D' }));
      fireEvent.click(screen.getByRole('button', { name: 'Insert head' }));
      fireEvent.click(screen.getByRole('button', { name: 'Next step' }));
      expect(container.querySelectorAll('.list-node')).toHaveLength(5);
      expect(animate).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
      if (original) Object.defineProperty(HTMLElement.prototype, 'animate', original);
      else Reflect.deleteProperty(HTMLElement.prototype, 'animate');
    }
  });
});
