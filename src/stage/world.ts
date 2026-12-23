import type { Group, Ray } from 'three';
import type { Kit, LabelAtlas } from './kit';
import type { Batch, Piece } from './batch';
import type { RoomPalette } from './palette';

/** Where the camera likes to stand. The rig backs away until the subject fits the free area. */
export type Pose = {
  target: [number, number, number];
  azimuth: number;
  elevation: number;
  /** Size of the subject that must stay in frame. */
  width: number;
  height: number;
};

export type StageTools = {
  kit: Kit;
  atlas: LabelAtlas;
  reduced: boolean;
  /** Fewer objects on phones and other small screens. */
  compact: boolean;
  invalidate: () => void;
};

export interface World<State = unknown> {
  readonly group: Group;
  /** Big lettering standing at the back of the room. */
  readonly sign?: { z: number; height: number; maxWidth: number; y?: number };
  /** The pieces that carry over when one room turns into another. */
  readonly cast?: Batch;
  /** For a room that is not built from a batch: what it can give, and how it takes. */
  pieces?(): Piece[];
  adopt?(pieces: readonly Piece[]): void;
  /** Streams towards these places on the way out. */
  gather?(places: readonly Piece[]): void;
  pose(): Pose;
  paint(palette: RoomPalette, dark: boolean): void;
  set(state: State): void;
  /** Returns true while anything is still moving. */
  update(dt: number, time: number): boolean;
  leave(): void;
  dispose(): void;
  /** Returns true when the press belongs to the world rather than the camera. */
  press?(ray: Ray): boolean;
  drag?(ray: Ray): void;
  release?(): void;
  /** Returns the cursor to show. */
  hover?(ray: Ray | null): string | null;
}
