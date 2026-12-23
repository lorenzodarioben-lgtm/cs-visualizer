import { createContext, useContext } from 'react';
import type { Insets } from './engine';
import type { RoomKey } from './palette';
import type { StageState } from './states';

export type StageStatus = 'loading' | 'ready' | 'off';

export type StageApi = {
  status: StageStatus;
  show: <K extends RoomKey>(
    room: K,
    state: StageState<K>,
    options?: { sign?: string; skin?: RoomKey; from?: { x: number; y: number } },
  ) => void;
  /** Tells the camera which part of the window is free of panels. */
  frame: (insets: Insets) => void;
};

/** Without a provider (tests, no WebGL) everything falls back to the flat diagrams. */
export const StageContext = createContext<StageApi>({
  status: 'off',
  show: () => {},
  frame: () => {},
});

export const useStage = () => useContext(StageContext);
