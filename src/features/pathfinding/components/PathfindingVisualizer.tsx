import { Eraser, MapTrifold, Shuffle, Trash } from '../../../components/icons';
import { useCallback, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ControlButton } from '../../../components/controls/ControlButton';
import { HeadlineChoice, SegmentedControl } from '../../../components/controls/SegmentedControl';
import { Lab } from '../../../components/lab/Lab';
import { Legend } from '../../../components/lab/Legend';
import { Transport } from '../../../components/lab/Transport';
import {
  speedToDelayMs,
  useAnimationController,
} from '../../../lib/animation/useAnimationController';
import type { Tone } from '../../../stage/palette';
import {
  cloneGrid,
  createGrid,
  generateMaze,
  HEAVY_WEIGHT,
  isSameCoord,
  randomObstacles,
} from '../algorithms/grid';
import { generatePathSteps } from '../algorithms/pathfinding';
import { PATH_INFO } from '../algorithms/pathInfo';
import { cellKey } from '../pathfindingTypes';
import type { Coord, Grid, PathAction, PathAlgorithm, PathStep } from '../pathfindingTypes';

const ROWS = 13;
const COLS = 25;

type Brush = 'wall' | 'weight' | 'erase';

const ALGORITHMS = [
  { value: 'astar', label: 'A*', note: 'heuristic' },
  { value: 'dijkstra', label: 'Dijkstra', note: 'weighted' },
  { value: 'bfs', label: 'BFS', note: 'unweighted' },
] as const satisfies readonly { value: PathAlgorithm; label: string; note: string }[];

const BRUSHES = [
  { value: 'wall', label: 'Wall' },
  { value: 'weight', label: 'Weight' },
  { value: 'erase', label: 'Erase' },
] as const satisfies readonly { value: Brush; label: string }[];

const LEGEND = [
  { label: 'Start', tone: 'pivot' },
  { label: 'Target', tone: 'swap' },
  { label: 'Wall', tone: 'wall' },
  { label: 'Costs 5', tone: 'weight' },
  { label: 'Visited', tone: 'visit' },
  { label: 'Path', tone: 'compare' },
] as const;

const ACTION_TONE: Record<PathAction, Tone> = {
  init: 'idle',
  visit: 'visit',
  frontier: 'active',
  path: 'compare',
  done: 'done',
  'no-path': 'swap',
};

const toneOf = (step: PathStep) => ACTION_TONE[step.action];
const pitchOf = (step: PathStep) =>
  step.path.length ? 0.5 + step.path.length / 70 : (step.visitedCount % 40) / 60;

export function PathfindingVisualizer() {
  const [algorithm, setAlgorithm] = useState<PathAlgorithm>('astar');
  const [brush, setBrush] = useState<Brush>('wall');
  const [speed, setSpeed] = useState(84);
  const [grid, setGrid] = useState<Grid>(() => randomObstacles(createGrid(ROWS, COLS), 7));
  const [cursor, setCursor] = useState<Coord | null>(null);
  /** What one stroke does. Starting a wall stroke on a wall takes walls away. */
  const stroke = useRef<Brush>('wall');

  const steps = useMemo(() => generatePathSteps(grid, algorithm), [grid, algorithm]);
  const pace = speedToDelayMs(speed);
  const controller = useAnimationController<PathStep>(steps, pace);
  const current = controller.currentStep ?? steps[0];
  const info = PATH_INFO[algorithm];

  const paint = useCallback(
    (row: number, col: number, first: boolean) => {
      setGrid((before) => {
        const at = { row, col };
        if (isSameCoord(at, before.start) || isSameCoord(at, before.end)) return before;
        const cell = before.cells[row][col];
        const same =
          (brush === 'wall' && cell.wall) || (brush === 'weight' && !cell.wall && cell.weight > 1);
        const use = first ? (same ? 'erase' : brush) : stroke.current;
        const wall = use === 'wall';
        const weight = use === 'weight' ? HEAVY_WEIGHT : 1;
        if (cell.wall === wall && cell.weight === weight) return before;
        const next = cloneGrid(before);
        next.cells[row][col] = { ...cell, wall, weight };
        return next;
      });
      if (first) {
        const cell = grid.cells[row][col];
        const same =
          (brush === 'wall' && cell.wall) || (brush === 'weight' && !cell.wall && cell.weight > 1);
        stroke.current = same ? 'erase' : brush;
      }
    },
    [brush, grid],
  );

  const scene = useMemo(
    () => ({ grid, step: current, pace, cursor, onPaint: paint }),
    [current, cursor, grid, pace, paint],
  );

  const keyboard = {
    grid,
    cursor,
    setCursor,
    paint: (cell: Coord) => paint(cell.row, cell.col, true),
  };

  return (
    <Lab
      room="pathfinding"
      title={info.label}
      description="Draw straight onto the board. Paint over a wall to knock it down."
      sign={algorithm === 'astar' ? 'A*' : algorithm}
      scene={scene}
      narration={current.description}
      pseudocode={info.pseudocode}
      activeLine={current.codeLine}
      facts={{
        ...info,
        useCases: [info.optimal, info.weighted ? 'Respects terrain weights' : 'Unweighted grids'],
        edgeCases: ['Walled-off targets', 'Start equals end', 'Fully open grids'],
      }}
      picture={`${info.label} on a ${ROWS} by ${COLS} grid, step ${controller.currentStepIndex + 1} of ${steps.length}`}
      flat={<PathGrid {...keyboard} step={current} onPaint={paint} />}
      pictureControl={<GridKeys {...keyboard} />}
      overlay={
        <>
          <Legend items={LEGEND} />
          <p className="readout">
            Visited <b>{current.visitedCount}</b> cells
            {current.path.length ? (
              <>
                , path <b>{current.path.length}</b>
              </>
            ) : null}
          </p>
        </>
      }
      controls={
        <>
          <HeadlineChoice
            label="Algorithm"
            value={algorithm}
            options={ALGORITHMS}
            onChange={setAlgorithm}
          />
          <SegmentedControl label="Brush" value={brush} options={BRUSHES} onChange={setBrush} />
          <ControlButton
            onClick={() => setGrid(generateMaze(createGrid(ROWS, COLS), Date.now() % 9973))}
          >
            <MapTrifold size={19} weight="fill" aria-hidden="true" /> New maze
          </ControlButton>
          <ControlButton
            onClick={() => setGrid(randomObstacles(createGrid(ROWS, COLS), Date.now() % 997))}
          >
            <Shuffle size={18} weight="bold" aria-hidden="true" /> Random terrain
          </ControlButton>
          <ControlButton variant="ghost" onClick={() => setGrid(createGrid(ROWS, COLS))}>
            {brush === 'erase' ? (
              <Eraser size={18} weight="fill" aria-hidden="true" />
            ) : (
              <Trash size={18} weight="fill" aria-hidden="true" />
            )}
            Clear the board
          </ControlButton>
        </>
      }
      dock={
        <Transport
          room="pathfinding"
          controller={controller}
          steps={steps}
          toneOf={toneOf}
          pitchOf={pitchOf}
          speed={speed}
          onSpeedChange={setSpeed}
        />
      }
    />
  );
}

type GridKeyProps = {
  grid: Grid;
  cursor: Coord | null;
  setCursor: (cell: Coord | null) => void;
  paint: (cell: Coord) => void;
};

function useGridKeys({ grid, cursor, setCursor, paint }: GridKeyProps) {
  return (event: KeyboardEvent) => {
    const { row, col } = cursor ?? grid.start;
    const moves: Record<string, Coord> = {
      ArrowUp: { row: Math.max(0, row - 1), col },
      ArrowDown: { row: Math.min(grid.rows - 1, row + 1), col },
      ArrowLeft: { row, col: Math.max(0, col - 1) },
      ArrowRight: { row, col: Math.min(grid.cols - 1, col + 1) },
    };
    if (moves[event.key]) setCursor(moves[event.key]);
    else if (event.key === ' ' || event.key === 'Enter') paint({ row, col });
    else return;
    event.preventDefault();
  };
}

function describe(grid: Grid, { row, col }: Coord) {
  const cell = grid.cells[row][col];
  const kind = isSameCoord(cell, grid.start)
    ? 'start'
    : isSameCoord(cell, grid.end)
      ? 'target'
      : cell.wall
        ? 'wall'
        : cell.weight > 1
          ? 'weighted'
          : 'open';
  return `Row ${row + 1}, column ${col + 1}, ${kind}`;
}

/** Lets the 3D board be painted without a pointer. */
function GridKeys(props: GridKeyProps) {
  const onKeyDown = useGridKeys(props);
  return (
    <button
      type="button"
      className="board-keys"
      aria-label="Paint the board with the keyboard. Arrow keys move, Space or Enter paints."
      onFocus={() => props.setCursor(props.cursor ?? props.grid.start)}
      onBlur={() => props.setCursor(null)}
      onKeyDown={onKeyDown}
    >
      Arrow keys move, Space paints
      <span className="sr-only" aria-live="polite">
        {props.cursor ? describe(props.grid, props.cursor) : ''}
      </span>
    </button>
  );
}

function PathGrid({
  step,
  onPaint,
  ...keyboard
}: GridKeyProps & {
  step: PathStep;
  onPaint: (row: number, col: number, first: boolean) => void;
}) {
  const { grid, cursor } = keyboard;
  const id = useId();
  const [painting, setPainting] = useState(false);
  const onKeyDown = useGridKeys(keyboard);
  const visited = useMemo(() => new Set(step.visited), [step.visited]);
  const frontier = useMemo(() => new Set(step.frontier), [step.frontier]);
  const path = useMemo(() => new Set(step.path), [step.path]);
  const focus = cursor ?? grid.start;

  function toneOfCell(row: number, col: number): Tone {
    const cell = grid.cells[row][col];
    const key = cellKey(row, col);
    if (isSameCoord(cell, grid.start)) return 'pivot';
    if (isSameCoord(cell, grid.end)) return 'swap';
    if (cell.wall) return 'wall';
    if (path.has(key)) return 'compare';
    if (step.current === key || frontier.has(key)) return 'active';
    if (visited.has(key)) return 'visit';
    return cell.weight > 1 ? 'weight' : 'idle';
  }

  return (
    <div
      className="flat path-grid focus-ring"
      style={{ gridTemplateColumns: `repeat(${grid.cols}, minmax(0, 1fr))` }}
      role="grid"
      aria-label="Pathfinding grid"
      aria-activedescendant={`${id}-${cellKey(focus.row, focus.col)}`}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onBlur={() => keyboard.setCursor(null)}
      onPointerUp={() => setPainting(false)}
      onPointerLeave={() => setPainting(false)}
    >
      {grid.cells.map((row, index) => (
        <div className="contents" role="row" key={index}>
          {row.map((cell) => (
            <div
              key={cell.col}
              id={`${id}-${cellKey(cell.row, cell.col)}`}
              role="gridcell"
              aria-label={describe(grid, cell)}
              className="path-cell"
              data-tone={toneOfCell(cell.row, cell.col)}
              data-focused={(cursor && isSameCoord(cursor, cell)) || undefined}
              onPointerDown={(event) => {
                event.preventDefault();
                setPainting(true);
                onPaint(cell.row, cell.col, true);
              }}
              onPointerEnter={() => {
                if (painting) onPaint(cell.row, cell.col, false);
              }}
            >
              {cell.weight > 1 && !cell.wall ? cell.weight : null}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
