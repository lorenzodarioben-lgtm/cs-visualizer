/** Catalogue order, kept free of React so the 3D stage can share it. */
export const VISUALIZER_ORDER = [
  'sorting',
  'graph',
  'pathfinding',
  'heap',
  'linked-list',
  'state-machine',
] as const;

export type VisualizerKey = (typeof VISUALIZER_ORDER)[number];
