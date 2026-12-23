import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../../../App';
import { SortingVisualizer } from '../components/SortingVisualizer';

function getBars(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>('.sort-bar'));
}

afterEach(() => {
  window.location.hash = '';
  window.localStorage.clear();
});

describe('SortingVisualizer rendering', () => {
  it('renders one bar per array value on first load', () => {
    const { container } = render(<SortingVisualizer />);
    const bars = getBars(container);
    // Default array size is 18.
    expect(bars).toHaveLength(18);
  });

  it('gives every bar a positive scale (regression: bars collapsed to 0)', () => {
    const { container } = render(<SortingVisualizer />);
    for (const bar of getBars(container)) {
      const scale = bar.style.transform.match(/^scaleY\((.+)\)$/);
      expect(scale).not.toBeNull();
      expect(Number(scale?.[1])).toBeGreaterThan(0);
    }
  });

  it('places each bar in a column addressed by index', () => {
    const { container } = render(<SortingVisualizer />);
    const column = getBars(container)[0].parentElement;
    expect(column).toHaveClass('sort-column');
    expect(column?.style.transform).toMatch(/^translateX\(\d+%\)$/);
  });

  it('lays bars out at distinct horizontal positions', () => {
    const { container } = render(<SortingVisualizer />);
    const positions = getBars(container).map((bar) => bar.parentElement!.style.transform);
    // One bar per slot, no two sharing a position (no overlap).
    expect(new Set(positions).size).toBe(positions.length);
  });

  it('keeps bars rendered after changing the algorithm', async () => {
    const user = userEvent.setup();
    const { container } = render(<SortingVisualizer />);
    for (const name of ['Quick', 'Merge']) {
      await user.click(screen.getByRole('radio', { name }));
      expect(screen.getByRole('heading', { name: `${name} Sort` })).toBeInTheDocument();
      expect(getBars(container)).toHaveLength(18);
    }
  });

  it('races all five algorithms and ranks them at the end', async () => {
    const user = userEvent.setup();
    const { container } = render(<SortingVisualizer />);
    await user.click(screen.getByRole('button', { name: 'Race all five' }));
    expect(getBars(container)).toHaveLength(5 * 18);
    const timeline = screen.getByRole<HTMLInputElement>('slider', { name: 'Jump to step' });
    fireEvent.change(timeline, { target: { value: timeline.max } });
    expect(screen.getByRole('list', { name: 'Race progress' })).toHaveTextContent('#1');
  });

  it('applies a valid custom array and renders the matching number of bars', async () => {
    const user = userEvent.setup();
    const { container } = render(<SortingVisualizer />);
    const input = screen.getByLabelText(/your own values/i);
    await user.clear(input);
    await user.type(input, '5, 3, 8, 1');
    await user.click(screen.getByRole('button', { name: 'Use' }));
    expect(getBars(container)).toHaveLength(4);
  });

  it('shows a bounded step counter', () => {
    render(<SortingVisualizer />);
    const counter = screen.getByText(/Step \d+ \/ \d+/);
    const [, current, total] = counter.textContent!.match(/Step (\d+) \/ (\d+)/)!;
    expect(Number(current)).toBeGreaterThanOrEqual(1);
    expect(Number(current)).toBeLessThanOrEqual(Number(total));
    expect(Number(total)).toBeGreaterThan(1);
  });

  it('exposes the bar chart to assistive tech', () => {
    render(<SortingVisualizer />);
    expect(screen.getByRole('img', { name: /bar chart/i })).toBeInTheDocument();
  });

  it('keeps the current comparison and array when switching chart views', () => {
    vi.stubGlobal('scrollTo', vi.fn());
    window.location.hash = '#/sorting';
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Next step' }));
    const chart = screen.getByRole('img', { name: /bar chart.*step 2 of/i });
    const values = chart.getAttribute('aria-description');

    for (const view of ['2D', '3D']) {
      const button = screen.getByRole('radio', { name: view });
      expect(fireEvent.keyDown(button, { key: ' ' })).toBe(true);
      fireEvent.click(button);
      expect(button).toHaveAttribute('aria-checked', 'true');
      expect(chart).toHaveAttribute('aria-description', values);
      expect(chart).toHaveAccessibleName(/step 2 of/i);
      expect(screen.getByText(/compare 44 and 68/i)).toBeInTheDocument();
    }
    expect(screen.getByRole('button', { name: /^Play$/ })).toBeInTheDocument();
  });

  it('describes the custom-array input with its hint text', () => {
    render(<SortingVisualizer />);
    const input = screen.getByLabelText(/your own values/i);
    expect(input).toHaveAttribute('aria-describedby', 'custom-array-hint');
    expect(document.getElementById('custom-array-hint')).toHaveTextContent(/clamped to 1/i);
  });
});
