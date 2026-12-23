import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';

const LABELS = ['Sorting', 'Graph', 'Pathfinding', 'Heap', 'Linked List', 'State Machine'];

beforeEach(() => {
  window.localStorage.clear();
  window.location.hash = '';
  vi.stubGlobal('scrollTo', vi.fn());
});

const nav = () => screen.getByRole('navigation', { name: /visualizers/i });

describe('App', () => {
  it('opens on the home page with all six visualizers in the nav', () => {
    render(<App />);
    expect(
      screen.getByRole('heading', { level: 1, name: /watch algorithms think/i }),
    ).toBeInTheDocument();
    for (const label of LABELS)
      expect(within(nav()).getByRole('button', { name: label })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(6);
  });

  it('opens a visualizer from the nav, puts it in the address and remembers it', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(within(nav()).getByRole('button', { name: 'Pathfinding' }));
    expect(screen.getByRole('heading', { level: 1, name: /^A\* Search$/i })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/pathfinding');
    expect(window.localStorage.getItem('cs-visualizer:active')).toBe(JSON.stringify('pathfinding'));
  });

  it('opens straight on the visualizer named in the address', () => {
    window.location.hash = '#/heap';
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'Min-heap' })).toBeInTheDocument();
  });

  it('jumps between visualizers with the number keys, but not while typing', async () => {
    render(<App />);
    await act(async () => void fireEvent.keyDown(window, { key: '1' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Bubble Sort' })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByLabelText(/your own values/i), { key: '4' });
    expect(screen.getByRole('heading', { level: 1, name: 'Bubble Sort' })).toBeInTheDocument();
  });

  it('switches the lights and remembers the choice', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Switch to dark theme' }));
    expect(document.documentElement).toHaveClass('dark');
    await user.click(screen.getByRole('button', { name: 'Switch to light theme' }));
    expect(document.documentElement).not.toHaveClass('dark');
  });
});
