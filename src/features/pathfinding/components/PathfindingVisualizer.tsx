import { useCallback, useId, useMemo, useState, type KeyboardEvent } from 'react';
import { ControlButton } from '../../../components/controls/ControlButton';
import { SelectControl } from '../../../components/controls/SelectControl';
import { SegmentedControl } from '../../../components/controls/SegmentedControl';
import { DepthStage } from '../../../components/visualization/DepthStage';
import { DepthViewSwitch } from '../../../components/visualization/DepthViewSwitch';
import { useDepthView } from '../../../components/visualization/useDepthView';
import { VisualizerHeading } from '../../../components/layout/VisualizerHeading';
import { ExplanationPanel } from '../../../components/explanation/ExplanationPanel';
import { PseudocodePanel } from '../../../components/explanation/PseudocodePanel';
import { PlaybackControls } from '../../../components/layout/PlaybackControls';
import { Legend } from '../../../components/visualization/Legend';
import { StatusBadge, type StatusMap } from '../../../components/visualization/StatusBadge';
import {
  speedToDelayMs,
  useAnimationController,
} from '../../../lib/animation/useAnimationController';
import {
  cloneGrid,
  createGrid,
  HEAVY_WEIGHT,
  isSameCoord,
  randomObstacles,
} from '../algorithms/grid';
import { generatePathSteps } from '../algorithms/pathfinding';
import { PATH_INFO } from '../algorithms/pathInfo';
import { cellKey } from '../pathfindingTypes';
import type { Coord, Grid, PathAlgorithm, PathStep } from '../pathfindingTypes';

const ROWS = 13;
const COLS = 25;

type Brush = 'wall' | 'weight' | 'erase';

const algorithms: PathAlgorithm[] = ['bfs', 'dijkstra', 'astar'];

const ACTION_STATUS: StatusMap<PathStep['action']> = {
  init: { tone: 'neutral', label: 'Ready' },
  visit: { tone: 'visit', label: 'Expanding' },
  frontier: { tone: 'active', label: 'Discovering' },
  path: { tone: 'done', label: 'Tracing path' },
  done: { tone: 'done', label: 'Target reached' },
  'no-path': { tone: 'swap', label: 'No path' },
};

export function PathfindingVisualizer() {
  const [view, setView] = useDepthView();
  const [algorithm, setAlgorithm] = useState<PathAlgorithm>('astar');
  const [brush, setBrush] = useState<Brush>('wall');
  const [speed, setSpeed] = useState(72);
  const [grid, setGrid] = useState<Grid>(() => randomObstacles(createGrid(ROWS, COLS), 7));
  const [painting, setPainting] = useState(false);
  const [activeCell, setActiveCell] = useState<Coord>({ row: 0, col: 0 });
  const gridId = useId();

  const steps = useMemo(() => generatePathSteps(grid, algorithm), [grid, algorithm]);
  const controller = useAnimationController<PathStep>(steps, speedToDelayMs(speed));
  const current = controller.currentStep ?? steps[0];
  const info = PATH_INFO[algorithm];

  const visited = useMemo(() => new Set(current.visited), [current.visited]);
  const frontier = useMemo(() => new Set(current.frontier), [current.frontier]);
  const path = useMemo(() => new Set(current.path), [current.path]);

  const paintCell = useCallback(
    (coord: Coord) => {
      setGrid((prev) => {
        if (isSameCoord(coord, prev.start) || isSameCoord(coord, prev.end)) return prev;
        const cell = prev.cells[coord.row][coord.col];
        const nextWall = brush === 'wall';
        const nextWeight = brush === 'weight' ? HEAVY_WEIGHT : 1;
        if (cell.wall === nextWall && cell.weight === nextWeight) return prev;
        const next = cloneGrid(prev);
        next.cells[coord.row][coord.col] = {
          ...cell,
          wall: brush === 'wall',
          weight: brush === 'weight' ? HEAVY_WEIGHT : 1,
        };
        return next;
      });
    },
    [brush],
  );

  function resetGrid() {
    setGrid(createGrid(ROWS, COLS));
  }

  function clearWalls() {
    setGrid((prev) => {
      const next = cloneGrid(prev);
      for (const row of next.cells)
        for (const cell of row) {
          cell.wall = false;
          cell.weight = 1;
        }
      return next;
    });
  }

  const status = ACTION_STATUS[current.action];

  function handleGridKey(event: KeyboardEvent<HTMLDivElement>) {
    const { row, col } = activeCell;
    switch (event.key) {
      case 'ArrowUp':
        setActiveCell({ row: Math.max(0, row - 1), col });
        break;
      case 'ArrowDown':
        setActiveCell({ row: Math.min(grid.rows - 1, row + 1), col });
        break;
      case 'ArrowLeft':
        setActiveCell({ row, col: Math.max(0, col - 1) });
        break;
      case 'ArrowRight':
        setActiveCell({ row, col: Math.min(grid.cols - 1, col + 1) });
        break;
      case ' ':
      case 'Enter':
        paintCell(activeCell);
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  return (
    <section className="viz-section">
      <VisualizerHeading
        title={info.label}
        description="Draw walls and weights, then watch the search find a route."
      />
      <div className="viz-column">
        <div className="viz-stage">
          <div className="stage-header">
            <div className="sort-stage-title">
              <h3>Search grid</h3>
              <StatusBadge tone={status.tone} label={status.label} />
            </div>
            <DepthViewSwitch view={view} onChange={setView} />
          </div>
          <PlaybackControls controller={controller} speed={speed} onSpeedChange={setSpeed} />
          <div className="stage-body">
            <div className="stage-metrics">
              <Legend
                items={[
                  { label: 'Start', tone: 'done' },
                  { label: 'Target', tone: 'swap' },
                  { label: 'Wall', tone: 'wall' },
                  { label: 'Frontier', tone: 'frontier' },
                  { label: 'Visited', tone: 'visit' },
                  { label: 'Path', tone: 'compare' },
                  { label: 'Heavy', tone: 'weight' },
                ]}
              />
              <div className="flex items-center gap-1.5">
                <span className="pill">Visited: {current.visitedCount}</span>
              </div>
            </div>

            <DepthStage
              className="path-canvas"
              view={view}
              revision={current}
              onMouseLeave={() => setPainting(false)}
              onMouseUp={() => setPainting(false)}
            >
              <div
                className="path-grid focus-ring"
                style={{ gridTemplateColumns: `repeat(${grid.cols}, minmax(0, 1fr))` }}
                role="grid"
                aria-label="Pathfinding grid"
                aria-describedby={`${gridId}-hint`}
                aria-activedescendant={`${gridId}-${cellKey(activeCell.row, activeCell.col)}`}
                tabIndex={0}
                onKeyDown={handleGridKey}
              >
                {grid.cells.map((row, index) => (
                  <div className="contents" role="row" key={index}>
                    {row.map((cell) => {
                      const key = cellKey(cell.row, cell.col);
                      const isStart = isSameCoord(cell, grid.start);
                      const isEnd = isSameCoord(cell, grid.end);
                      return (
                        <GridCellView
                          key={key}
                          id={`${gridId}-${key}`}
                          label={`Row ${cell.row + 1}, column ${cell.col + 1}`}
                          focused={isSameCoord(cell, activeCell)}
                          isStart={isStart}
                          isEnd={isEnd}
                          isWall={cell.wall}
                          isHeavy={cell.weight > 1}
                          weight={cell.weight}
                          isPath={path.has(key)}
                          isCurrent={current.current === key}
                          isVisited={visited.has(key)}
                          isFrontier={frontier.has(key)}
                          onPaintStart={() => {
                            setPainting(true);
                            paintCell({ row: cell.row, col: cell.col });
                          }}
                          onPaintEnter={() => {
                            if (painting) paintCell({ row: cell.row, col: cell.col });
                          }}
                        />
                      );
                    })}
                  </div>
                ))}
                <PathRoute cells={current.path} rows={grid.rows} columns={grid.cols} />
              </div>
            </DepthStage>
            <p id={`${gridId}-hint`} className="mt-3 text-xs text-body">
              Pick a brush, then drag to paint. With the keyboard, use the arrow keys to move and
              Space or Enter to paint.
            </p>
          </div>
        </div>
        <div className="viz-settings">
          <div className="control-tray sm:grid-cols-2 xl:grid-cols-4">
            <SelectControl
              label="Algorithm"
              value={algorithm}
              onChange={setAlgorithm}
              options={algorithms.map((item) => ({ value: item, label: PATH_INFO[item].label }))}
            />
            <SegmentedControl
              label="Brush"
              value={brush}
              onChange={setBrush}
              options={[
                { value: 'wall', label: 'Wall' },
                { value: 'weight', label: 'Weight' },
                { value: 'erase', label: 'Erase' },
              ]}
            />
            <div className="flex flex-wrap items-end gap-2">
              <ControlButton
                onClick={() => setGrid(randomObstacles(createGrid(ROWS, COLS), Date.now() % 997))}
              >
                Random maze
              </ControlButton>
              <ControlButton variant="ghost" onClick={clearWalls}>
                Clear
              </ControlButton>
              <ControlButton variant="ghost" onClick={resetGrid}>
                Reset grid
              </ControlButton>
            </div>
          </div>
        </div>
      </div>

      <ExplanationPanel
        content={{
          title: info.label,
          currentStep: current.description,
          concept: info.concept,
          timeComplexity: info.timeComplexity,
          spaceComplexity: info.spaceComplexity,
          useCases: [info.optimal, info.weighted ? 'Respects terrain weights' : 'Unweighted grids'],
          edgeCases: ['Walled-off targets', 'Start equals end', 'Fully open grids'],
        }}
      >
        <PseudocodePanel lines={info.pseudocode} activeLine={current.codeLine} />
      </ExplanationPanel>
    </section>
  );
}

type GridCellViewProps = {
  id: string;
  label: string;
  focused: boolean;
  isStart: boolean;
  isEnd: boolean;
  isWall: boolean;
  isHeavy: boolean;
  weight: number;
  isPath: boolean;
  isCurrent: boolean;
  isVisited: boolean;
  isFrontier: boolean;
  onPaintStart: () => void;
  onPaintEnter: () => void;
};

function cellTone(props: GridCellViewProps) {
  if (props.isStart) return 'done';
  if (props.isEnd) return 'swap';
  if (props.isWall) return 'wall';
  if (props.isPath) return 'compare';
  if (props.isCurrent) return 'pivot';
  if (props.isFrontier) return 'frontier';
  if (props.isVisited) return 'visit';
  if (props.isHeavy) return 'weight';
}

function GridCellView(props: GridCellViewProps) {
  const pin = props.isStart || props.isEnd || props.isCurrent;
  const shape = props.isWall
    ? 'wall'
    : pin
      ? 'pin'
      : props.isHeavy || props.isFrontier
        ? 'tile'
        : undefined;
  const mark = props.isStart
    ? 'S'
    : props.isEnd
      ? 'T'
      : props.isHeavy && !props.isWall && !props.isPath
        ? props.weight
        : undefined;
  const terrain = props.isStart
    ? 'start'
    : props.isEnd
      ? 'target'
      : props.isWall
        ? 'wall'
        : props.isHeavy
          ? 'weighted'
          : 'open';
  return (
    <div
      role="gridcell"
      id={props.id}
      aria-label={`${props.label}, ${terrain}`}
      onMouseDown={(event) => {
        event.preventDefault();
        props.onPaintStart();
      }}
      onMouseEnter={props.onPaintEnter}
      className="path-cell"
      data-tone={cellTone(props)}
      data-focused={props.focused || undefined}
      data-depth-shape={shape}
      data-depth={shape === 'wall' ? 1 : pin ? 0.78 : shape === 'tile' ? 0.38 : undefined}
    >
      {mark !== undefined && (
        <span className="path-mark" aria-hidden="true">
          {mark}
        </span>
      )}
    </div>
  );
}

function PathRoute({ cells, rows, columns }: { cells: string[]; rows: number; columns: number }) {
  if (cells.length < 2) return null;
  const points = cells
    .map((cell) => {
      const [row, column] = cell.split('-').map(Number);
      return `${column + 0.5},${row + 0.5}`;
    })
    .join(' ');
  return (
    <svg
      className="path-route"
      viewBox={`0 0 ${columns} ${rows}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <polyline className="route-bed" points={points} />
      <polyline className="route-line" points={points} />
    </svg>
  );
}
