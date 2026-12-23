import type { SortStep } from '../features/sorting/sortingTypes';
import type { GraphExample, TraversalStep } from '../features/graph/graphTypes';
import type { Grid, PathStep } from '../features/pathfinding/pathfindingTypes';
import type { HeapStep } from '../features/heap/heapTypes';
import type { LinkedListStep } from '../features/linked-list/linkedListTypes';
import type { StateMachineStep } from '../features/state-machine/stateMachineTypes';
import type { RoomKey } from './palette';

/** What each room needs to draw one moment. `pace` is the time between steps in ms. */
export type StageStates = {
  home: Record<string, never>;
  sorting: {
    lanes: { key: string; name: string; step: SortStep; rank?: number }[];
    pace: number;
    /** Dragging a bar reports its new value. Absent while racing. */
    onEdit?: (index: number, value: number) => void;
  };
  graph: { graph: GraphExample; step: TraversalStep; pace: number; onPick: (id: string) => void };
  pathfinding: {
    grid: Grid;
    step: PathStep;
    pace: number;
    cursor: { row: number; col: number } | null;
    onPaint: (row: number, col: number, first: boolean) => void;
  };
  heap: {
    step: HeapStep;
    ids: readonly number[];
    pace: number;
    inspected: number | null;
    onInspect: (index: number | null) => void;
  };
  'linked-list': {
    step: LinkedListStep;
    ids: readonly number[];
    pace: number;
    onPick: (index: number) => void;
  };
  'state-machine': {
    step: StateMachineStep;
    turns: number;
    onInput: (input: 'coin' | 'push') => void;
  };
};

export type StageState<K extends RoomKey> = StageStates[K];
