/* This is a static catalogue module, not a component module. */
import type { ReactNode } from 'react';
import { VISUALIZER_ORDER, type VisualizerKey } from './order';
import {
  ChartBar,
  Circuitry,
  GridFour,
  LinkSimpleHorizontal,
  ShareNetwork,
  TreeStructure,
} from '../components/icons';

export type { VisualizerKey } from './order';

export type VisualizerMeta = {
  key: VisualizerKey;
  label: string;
  description: string;
  icon: ReactNode;
};

const ICON_SIZE = 19;

/** Single source of truth for the visualizer catalogue (nav order, labels, icons). */
export const VISUALIZERS: VisualizerMeta[] = [
  {
    key: 'sorting',
    label: 'Sorting',
    description: 'Bubble, selection, insertion, merge, quick',
    icon: <ChartBar size={ICON_SIZE} weight="fill" />,
  },
  {
    key: 'graph',
    label: 'Graph',
    description: 'BFS and DFS traversal',
    icon: <ShareNetwork size={ICON_SIZE} weight="fill" />,
  },
  {
    key: 'pathfinding',
    label: 'Pathfinding',
    description: 'Grid BFS, Dijkstra, and A*',
    icon: <GridFour size={ICON_SIZE} weight="fill" />,
  },
  {
    key: 'heap',
    label: 'Heap',
    description: 'Min-heap and max-heap operations',
    icon: <TreeStructure size={ICON_SIZE} weight="fill" />,
  },
  {
    key: 'linked-list',
    label: 'Linked List',
    description: 'Pointers and node operations',
    icon: <LinkSimpleHorizontal size={ICON_SIZE} weight="fill" />,
  },
  {
    key: 'state-machine',
    label: 'State Machine',
    description: 'Turnstile finite automaton',
    icon: <Circuitry size={ICON_SIZE} weight="fill" />,
  },
];

export const VISUALIZER_KEYS: VisualizerKey[] = [...VISUALIZER_ORDER];

export function isVisualizerKey(value: unknown): value is VisualizerKey {
  return typeof value === 'string' && (VISUALIZER_KEYS as string[]).includes(value);
}
