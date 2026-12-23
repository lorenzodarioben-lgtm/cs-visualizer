import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { GraphVisualizer } from '../graph/components/GraphVisualizer';
import { HeapVisualizer } from '../heap/components/HeapVisualizer';
import { PathfindingVisualizer } from '../pathfinding/components/PathfindingVisualizer';
import { StateMachineVisualizer } from '../state-machine/components/StateMachineVisualizer';

describe('heap min/max modes', () => {
  it('renders in min-heap mode by default', () => {
    render(<HeapVisualizer />);
    expect(screen.getByRole('heading', { name: 'Min-heap' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Min-heap' })).toBeChecked();
  });

  it('switches to max-heap mode', async () => {
    const user = userEvent.setup();
    render(<HeapVisualizer />);
    await user.click(screen.getByRole('radio', { name: 'Max-heap' }));
    expect(screen.getByRole('heading', { name: 'Max-heap' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Max-heap' })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Extract max' })).toBeInTheDocument();
  });
});

describe('graph traversal controls', () => {
  it('offers every node as a start node', () => {
    const { container } = render(<GraphVisualizer />);
    const group = screen.getByRole('radiogroup', { name: 'Start node' });
    expect(within(group).getAllByRole('radio')).toHaveLength(
      container.querySelectorAll('.graph-canvas .node').length,
    );
  });

  it('starts from the node picked in the controls or on the canvas', async () => {
    const user = userEvent.setup();
    const { container } = render(<GraphVisualizer />);
    const group = screen.getByRole('radiogroup', { name: 'Start node' });
    await user.click(within(group).getByRole('radio', { name: 'C' }));
    expect(within(group).getByRole('radio', { name: 'C' })).toBeChecked();
    const node = [...container.querySelectorAll('.graph-canvas .node')].find(
      (item) => item.textContent === 'E',
    )!;
    fireEvent.click(node);
    expect(within(group).getByRole('radio', { name: 'E' })).toBeChecked();
  });

  it('moves the choice with the arrow keys and keeps one tab stop', async () => {
    const user = userEvent.setup();
    render(<GraphVisualizer />);
    const group = screen.getByRole('radiogroup', { name: 'Traversal' });
    const [bfs, dfs] = within(group).getAllByRole('radio');
    bfs.focus();
    await user.keyboard('{ArrowDown}');
    expect(dfs).toBeChecked();
    expect(dfs).toHaveFocus();
    expect(bfs).toHaveAttribute('tabindex', '-1');
  });
});

describe('pathfinding controls', () => {
  it('renders the algorithm choice, brush group and speed slider together', () => {
    render(<PathfindingVisualizer />);
    expect(screen.getByRole('radiogroup', { name: 'Algorithm' })).toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'Brush' })).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: 'Speed' })).toBeInTheDocument();
  });

  it('supports selecting each pathfinding algorithm', async () => {
    const user = userEvent.setup();
    render(<PathfindingVisualizer />);
    for (const name of ['Dijkstra', 'BFS', 'A*']) {
      await user.click(screen.getByRole('radio', { name }));
      expect(screen.getByRole('radio', { name })).toBeChecked();
    }
  });

  it('moves the grid cursor and paints terrain from the keyboard', () => {
    render(<PathfindingVisualizer />);
    fireEvent.click(screen.getByRole('button', { name: 'Clear the board' }));
    const grid = screen.getByRole('grid', { name: 'Pathfinding grid' });
    const start = within(grid).getByRole('gridcell', { name: /, start$/ });
    const [, row, column] = /Row (\d+), column (\d+)/.exec(start.getAttribute('aria-label')!)!;
    const place = `Row ${row}, column ${Number(column) + 1}`;
    fireEvent.keyDown(grid, { key: 'ArrowRight' });
    fireEvent.keyDown(grid, { key: ' ' });

    const wall = within(grid).getByRole('gridcell', { name: `${place}, wall` });
    expect(grid).toHaveAttribute('aria-activedescendant', wall.id);
    expect(screen.getByRole('slider', { name: 'Jump to step' })).toHaveAttribute(
      'aria-valuetext',
      expect.stringMatching(/^Step 1 of /),
    );
    // Painting a wall over a wall takes it away again.
    fireEvent.keyDown(grid, { key: ' ' });
    expect(within(grid).getByRole('gridcell', { name: `${place}, open` })).toBeInTheDocument();
  });
});

describe('turnstile', () => {
  it('opens for a coin, locks after a push and records both', async () => {
    const user = userEvent.setup();
    render(<StateMachineVisualizer />);
    await user.click(screen.getByRole('button', { name: 'Insert coin' }));
    expect(screen.getByRole('img', { name: /is unlocked/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Push' }));
    expect(screen.getByRole('img', { name: /is locked/i })).toBeInTheDocument();
    const history = screen.getByRole('list', { name: 'Input history' });
    expect(within(history).getAllByRole('listitem')).toHaveLength(2);
  });
});
