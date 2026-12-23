import { describe, expect, it } from 'vitest';
import { createGrid, generateMaze } from '../algorithms/grid';
import { generatePathSteps } from '../algorithms/pathfinding';
import { cellKey } from '../pathfindingTypes';

describe('generateMaze', () => {
  it.each([1, 7, 42, 999, 9972])('connects start to target with seed %i', (seed) => {
    const maze = generateMaze(createGrid(13, 25), seed);
    const last = generatePathSteps(maze, 'bfs').at(-1)!;
    expect(last.action).not.toBe('no-path');
    expect(last.path.at(0)).toBe(cellKey(maze.start.row, maze.start.col));
    expect(last.path.at(-1)).toBe(cellKey(maze.end.row, maze.end.col));
    expect(maze.cells.flat().filter((cell) => cell.wall).length).toBeGreaterThan(100);
  });

  it('is repeatable and leaves the grid it was given alone', () => {
    const grid = createGrid(13, 25);
    const walls = (g: typeof grid) => g.cells.flat().map((cell) => cell.wall);
    expect(walls(generateMaze(grid, 5))).toEqual(walls(generateMaze(grid, 5)));
    expect(walls(grid)).not.toContain(true);
  });
});
