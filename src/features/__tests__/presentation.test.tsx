import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../App';
import { GraphVisualizer } from '../graph/components/GraphVisualizer';
import { HeapVisualizer } from '../heap/components/HeapVisualizer';
import { LinkedListVisualizer } from '../linked-list/components/LinkedListVisualizer';

beforeEach(() => {
  window.localStorage.clear();
  vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => {
  window.location.hash = '';
});

describe('navigation presentation', () => {
  it('renders every visualizer nav entry with an icon', () => {
    render(<App />);
    const buttons = within(screen.getByRole('navigation', { name: /visualizers/i })).getAllByRole(
      'button',
    );
    expect(buttons).toHaveLength(6);
    for (const button of buttons) expect(button.querySelector('svg')).not.toBeNull();
  });

  it('marks only the open visualizer with aria-current', () => {
    window.location.hash = '#/graph';
    render(<App />);
    const current = within(screen.getByRole('navigation', { name: /visualizers/i }))
      .getAllByRole('button')
      .filter((button) => button.getAttribute('aria-current') === 'page');
    expect(current.map((button) => button.textContent)).toEqual(['Graph']);
  });
});

describe('graph theming', () => {
  it('colours nodes by tone, never with a fixed fill', () => {
    const { container } = render(<GraphVisualizer />);
    const nodes = [...container.querySelectorAll('.graph-canvas .node')];
    expect(nodes.length).toBeGreaterThan(0);
    for (const node of nodes) {
      expect(node).toHaveAttribute('data-tone');
      expect(node.querySelector('circle')).not.toHaveAttribute('fill');
    }
  });
});

describe('timeline identity', () => {
  it('keeps heap nodes tied to their values when stepping over a swap in either direction', () => {
    const { container } = render(<HeapVisualizer />);
    const valuesByIdentity = () =>
      Object.fromEntries(
        [...container.querySelectorAll('.heap-tree [data-node-id]')].map((node) => [
          node.getAttribute('data-node-id'),
          node.querySelector('text')?.textContent,
        ]),
      );
    fireEvent.change(screen.getByRole('slider', { name: 'Jump to step' }), {
      target: { value: '2' },
    });
    const before = valuesByIdentity();
    fireEvent.click(screen.getByRole('button', { name: 'Next step' }));
    expect(container.querySelectorAll('.heap-tree [data-tone="swap"]')).toHaveLength(2);
    expect(valuesByIdentity()).toEqual(before);
    fireEvent.click(screen.getByRole('button', { name: 'Previous step' }));
    expect(valuesByIdentity()).toEqual(before);
  });

  it('reverses linked-list identities and keeps the step through a view switch', () => {
    window.location.hash = '#/linked-list';
    const { container } = render(<App />);
    const ids = () =>
      [...container.querySelectorAll('.list-flat [data-node-id]')].map((node) =>
        node.getAttribute('data-node-id'),
      );
    const original = ids();
    fireEvent.click(screen.getByRole('button', { name: 'Reverse' }));
    const timeline = screen.getByRole<HTMLInputElement>('slider', { name: 'Jump to step' });
    fireEvent.change(timeline, { target: { value: timeline.max } });
    const reversed = [...original].reverse();
    expect(ids()).toEqual(reversed);
    const step = timeline.value;
    for (const view of ['2D', '3D']) {
      fireEvent.click(screen.getByRole('radio', { name: view }));
      expect(screen.getByRole('radio', { name: view })).toBeChecked();
      expect(timeline.value).toBe(step);
      expect(ids()).toEqual(reversed);
    }
  });

  it('shows the flat diagram and keeps stepping when WebGL is unavailable', () => {
    render(<GraphVisualizer />);
    expect(screen.getByRole('img', { name: 'Graph traversal canvas' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Next step' }));
    expect(screen.getByRole('slider', { name: 'Jump to step' })).toHaveAttribute(
      'aria-valuetext',
      expect.stringMatching(/^Step 2 of \d+$/),
    );
  });

  it('inserts a node under reduced motion without scripted animation', () => {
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
      fireEvent.click(screen.getByRole('button', { name: 'At head' }));
      const timeline = screen.getByRole<HTMLInputElement>('slider', { name: 'Jump to step' });
      fireEvent.change(timeline, { target: { value: timeline.max } });
      expect(container.querySelectorAll('.list-node')).toHaveLength(6);
      expect(animate).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
      if (original) Object.defineProperty(HTMLElement.prototype, 'animate', original);
      else Reflect.deleteProperty(HTMLElement.prototype, 'animate');
    }
  });
});
