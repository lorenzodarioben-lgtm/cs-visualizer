import {
  Color,
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Plane,
  Quaternion,
  Vector3,
  type Ray,
} from 'three';
import { homeScene } from '../homeScene';
import { ROOMS, type RoomPalette } from '../palette';
import { VISUALIZER_ORDER } from '../../features/order';
import type { Piece } from '../batch';
import { Spring } from '../spring';
import type { Pose, StageTools, World } from '../world';
import { createFormations, STRIDE, sunflower, type Formation } from './formations';

const GROUND = new Plane(new Vector3(0, 1, 0), -1);
/** Azimuth, elevation, target height, width and height for the hero and each chapter. */
const POSES: [number, number, number, number, number][] = [
  [0.4, 0.34, 1.1, 28, 17.2],
  [-0.62, 0.42, 1.8, 29, 14],
  [0.35, 0.14, 5.4, 30, 13],
  [-0.7, 0.86, 0.4, 25, 17],
  [0.3, 0.1, 6.3, 24, 14],
  [-0.42, 0.2, 5, 30, 10],
  [0.4, 0.46, 2.8, 23, 13],
  [0.9, 0.62, 1.6, 26, 15],
];

/**
 * One swarm of blocks. In the hero it is an array that a real Shell sort is working on;
 * scrolling rearranges the same blocks into each of the six structures.
 */
export class HomeWorld implements World {
  readonly group = new Group();
  private readonly count: number;
  private readonly mesh: InstancedMesh;
  private readonly mirror: InstancedMesh;
  private readonly sizes: InstancedBufferAttribute;
  private readonly glows: InstancedBufferAttribute;
  private readonly formations: Formation[];
  private readonly position: Float32Array;
  private readonly velocity: Float32Array;
  private readonly size: Float32Array;
  private readonly glow: Float32Array;
  private readonly ranks: Uint16Array;
  /** slot -> piece, and its inverse. */
  private readonly order: Uint16Array;
  private readonly slot: Uint16Array;
  private readonly late: Float32Array;
  private sorter: Generator<void>;
  private rest = 0;
  private time = 0;
  private leaving = false;
  private readonly cursor = new Vector3(0, 0, 999);
  private readonly ramps: [Color, Color, Color][] = [];
  private readonly reduced: boolean;
  private readonly geometry;
  private readonly reflected;
  /** Follows the scrollbar, a touch behind it, so a notched wheel still moves everything smoothly. */
  private readonly progress = new Spring(homeScene.progress, 14);
  private readonly spark = new Color();
  private places: readonly Piece[] = [];
  private away = 0;

  constructor({ kit, reduced, compact }: StageTools) {
    this.reduced = reduced;
    this.count = compact ? 900 : 1600;
    const { count } = this;
    const geometry = kit.chip.clone();
    const reflected = kit.slab.clone();
    this.geometry = geometry;
    this.reflected = reflected;
    this.sizes = new InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3);
    this.glows = new InstancedBufferAttribute(new Float32Array(count * 2), 2);
    this.sizes.setUsage(DynamicDrawUsage);
    this.glows.setUsage(DynamicDrawUsage);
    geometry.setAttribute('aSize', this.sizes);
    geometry.setAttribute('aGlow', this.glows);
    reflected.setAttribute('aSize', this.sizes);
    reflected.setAttribute('aGlow', this.glows);
    this.mesh = new InstancedMesh(geometry, kit.stretch, count);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(count * 3), 3);
    this.mesh.customDepthMaterial = kit.stretchDepth;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mirror = new InstancedMesh(reflected, kit.stretchMirror, count);
    this.mirror.instanceMatrix = this.mesh.instanceMatrix;
    this.mirror.instanceColor = this.mesh.instanceColor;
    this.mirror.scale.y = -1;
    this.mirror.frustumCulled = false;
    this.group.add(this.mesh, this.mirror);

    this.formations = createFormations(count);
    this.position = new Float32Array(count * 3);
    this.velocity = new Float32Array(count * 3);
    this.size = new Float32Array(count * 3);
    this.glow = new Float32Array(count);
    this.ranks = new Uint16Array(count);
    this.order = new Uint16Array(count);
    this.slot = new Uint16Array(count);
    this.late = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      this.ranks[i] = i;
      this.order[i] = i;
      this.late[i] = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1);
    }
    this.shuffle();
    for (let i = 0; i < count; i++) {
      const [x, z] = sunflower(count - 1 - this.slot[i], count);
      this.position[i * 3] = x;
      this.position[i * 3 + 2] = z;
      this.size.set([0.3, 0.02, 0.3], i * 3);
    }
    this.sorter = this.shellSort();
    if (reduced) this.finish();
  }

  private shuffle() {
    const { order, slot, count } = this;
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    for (let k = 0; k < count; k++) slot[order[k]] = k;
  }

  private finish() {
    while (!this.sorter.next().done);
  }

  /** The real algorithm, paused after every comparison. */
  private *shellSort(): Generator<void> {
    const { order, slot, ranks, count, glow } = this;
    homeScene.comparisons = 0;
    homeScene.sorting = true;
    for (const gap of [701, 301, 132, 57, 23, 10, 4, 1]) {
      if (gap >= count) continue;
      for (let i = gap; i < count; i++) {
        for (let j = i; j >= gap; j -= gap) {
          homeScene.comparisons++;
          const a = order[j - gap];
          const b = order[j];
          if (ranks[a] <= ranks[b]) {
            yield;
            break;
          }
          order[j - gap] = b;
          order[j] = a;
          slot[b] = j - gap;
          slot[a] = j;
          glow[b] = 1;
          yield;
        }
      }
    }
    homeScene.sorting = false;
  }

  pose(): Pose {
    const at = Math.min(POSES.length - 1, Math.max(0, this.progress.value));
    const from = Math.floor(at);
    const blend = smooth(at - from);
    const a = POSES[from];
    const b = POSES[Math.min(POSES.length - 1, from + 1)];
    const mix = (i: number) => a[i] + (b[i] - a[i]) * blend;
    const drift = this.reduced ? 0 : Math.sin(this.time * 0.11) * 0.22;
    return {
      target: [0, mix(2), 0],
      azimuth: mix(0) + drift,
      elevation: mix(1),
      width: mix(3),
      height: mix(4),
    };
  }

  paint(palette: RoomPalette, dark: boolean) {
    const theme = dark ? 'dark' : 'light';
    const ramp = (low: string, middle: string, high: string): [Color, Color, Color] => [
      new Color(low),
      new Color(middle),
      new Color(high),
    ];
    const { tones } = ROOMS.home[theme];
    this.spark.set(palette.tones.active);
    this.ramps.length = 0;
    this.ramps.push(ramp(tones.swap, tones.compare, tones.pivot));
    for (const key of VISUALIZER_ORDER) {
      const room = ROOMS[key][theme];
      const t = room.tones;
      this.ramps.push(
        key === 'sorting'
          ? ramp(t.swap, t.compare, t.done)
          : key === 'graph'
            ? ramp(t.idle, t.compare, t.done)
            : key === 'pathfinding'
              ? ramp(room.idle[1], t.wall, t.compare)
              : key === 'heap'
                ? ramp(t.swap, room.idle[1], room.idle[0])
                : key === 'linked-list'
                  ? ramp(room.idle[0], t.compare, t.done)
                  : ramp(t.swap, t.active, t.done),
      );
    }
    this.ramps.push(this.ramps[0]);
  }

  set() {}

  update(dt: number, time: number): boolean {
    this.time = time;
    const { count, position, velocity, size, glow, ranks, slot, late, formations } = this;
    this.progress.target = homeScene.progress;
    if (this.reduced) this.progress.snap();
    else this.progress.update(dt);
    const progress = Math.min(7, Math.max(0, this.progress.value));
    if (this.leaving) this.away += dt;
    const { places, away } = this;

    // The hero keeps sorting. Fast enough to follow, slow enough to watch.
    if (progress < 0.9 && !this.leaving && !this.reduced) {
      if (homeScene.sorting && time > 1.1) {
        const work = Math.ceil(count * 2.1 * dt);
        for (let i = 0; i < work && !this.sorter.next().done; i++);
        this.rest = 0;
      } else if (!homeScene.sorting) {
        this.rest += dt;
        if (this.rest > 4.2) {
          this.shuffle();
          glow.fill(0.35);
          this.sorter = this.shellSort();
          this.sorter.next();
        }
      }
    }

    const stiffness = 46;
    const drag = Math.exp(-9.2 * dt);
    const ease = 1 - Math.exp(-7.5 * dt);
    const cool = Math.exp(-3.4 * dt);
    const colors = this.mesh.instanceColor!;
    const { x: cx, z: cz } = this.cursor;

    for (let i = 0; i < count; i++) {
      // Pieces leave one shape and join the next at slightly different times.
      const shifted = Math.min(7, Math.max(0, progress * 1 + (late[i] - 0.5) * 0.34));
      const from = Math.min(6, Math.floor(shifted));
      const blend = smooth(Math.min(1, Math.max(0, (shifted - from - 0.28) / 0.44)));
      shape(from, i, A, this);
      if (blend > 0) {
        shape(from + 1, i, B, this);
        for (let c = 0; c < STRIDE; c++) A[c] += (B[c] - A[c]) * blend;
        // Halfway between two shapes the swarm swells into a cloud.
        const loose = Math.sin(blend * Math.PI);
        const angle = late[i] * 40 + time * 0.8;
        A[0] += Math.cos(angle) * loose * (1.4 + late[i] * 3);
        A[1] += loose * (1.5 + late[i] * 4.5);
        A[2] += Math.sin(angle) * loose * (1.4 + late[i] * 3);
      }
      const bound = places.length ? places[i % places.length] : null;
      const wait = late[i] * 0.16;
      if (bound && away > wait) {
        // The swarm pours into the shapes of the room being opened, then becomes them.
        A[0] = bound.x + (late[(i * 7) % count] - 0.5) * bound.w;
        A[1] = bound.y + (late[(i * 13) % count] - 0.5) * bound.h;
        A[2] = bound.z + (late[(i * 29) % count] - 0.5) * bound.d;
        const left = away > wait + 0.34 ? 0 : 0.2;
        A[3] = A[4] = A[5] = left;
      } else if (this.leaving && !bound) A[3] = A[4] = A[5] = 0;

      const p = i * 3;
      const dx = position[p] - cx;
      const dz = position[p + 2] - cz;
      const near = Math.exp(-(dx * dx + dz * dz) * 0.32);
      let push = 0;
      if (near > 0.01 && !this.reduced) {
        push = near;
        glow[i] = Math.max(glow[i], near * 0.7);
      }
      for (let c = 0; c < 3; c++) {
        const goal = c === 1 ? A[1] + push * 0.9 : A[c];
        const v = p + c;
        if (this.reduced) position[v] = goal;
        else {
          velocity[v] = (velocity[v] + (goal - position[v]) * stiffness * dt) * drag;
          position[v] += velocity[v] * dt * 1.9;
        }
        size[v] += (A[3 + c] - size[v]) * (this.reduced ? 1 : ease);
      }
      glow[i] *= cool;

      const w = Math.max(0.0001, size[p]);
      const h = Math.max(0.0001, size[p + 1]);
      const d = Math.max(0.0001, size[p + 2]);
      const unit = Math.min(1, Math.min(w, h, d) / 0.3);
      this.sizes.setXYZ(i, w / unit, h / unit, d / unit);
      place.set(position[p], position[p + 1], position[p + 2]);
      rotation.set(0, Math.sin(A[6] / 2), 0, Math.cos(A[6] / 2));
      matrix.compose(place, rotation, scale.setScalar(unit));
      this.mesh.setMatrixAt(i, matrix);

      rampAt(this.ramps[from], A[7], tint);
      if (blend > 0) tint.lerp(rampAt(this.ramps[from + 1], A[7], other), blend);
      if (glow[i] > 0.02) tint.lerp(this.spark, Math.min(0.45, glow[i] * 0.4));
      if (bound) tint.lerp(bound.color, Math.min(1, Math.max(0, away - wait) * 4));
      colors.setXYZ(i, tint.r, tint.g, tint.b);
      this.glows.setXY(i, glow[i] * 0.6, 0);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    colors.needsUpdate = true;
    this.sizes.needsUpdate = true;
    this.glows.needsUpdate = true;
    return !this.reduced;

    function shape(index: number, i: number, out: Float32Array, world: HomeWorld) {
      if (index > 0 && index < 7) {
        const { data } = formations[index - 1];
        for (let c = 0; c < STRIDE; c++) out[c] = data[i * STRIDE + c];
        if (index === 6 && !world.reduced) spin(out, time);
        if (index === 2 || index === 5) out[1] += Math.sin(time * 0.9 + out[0] * 0.35) * 0.28;
        return;
      }
      const [x, z, angle] = sunflower(count - 1 - slot[i], count);
      const value = ranks[i] / count;
      const swell = Math.sin(time * 1.1 + Math.hypot(x, z) * 0.7) * 0.12;
      const h = Math.max(0.12, 0.22 + value ** 2.6 * 8.4 + swell);
      const w = 0.46 * Math.sqrt(1600 / count);
      out[0] = x;
      out[1] = h / 2;
      out[2] = z;
      out[3] = w;
      out[4] = h;
      out[5] = w;
      out[6] = -angle;
      out[7] = value;
    }
  }

  hover(ray: Ray | null) {
    if (!ray?.intersectPlane(GROUND, this.cursor)) this.cursor.set(0, 0, 999);
    return null;
  }

  leave() {
    this.leaving = true;
  }

  gather(places: readonly Piece[]) {
    this.places = places;
    this.velocity.forEach((_, v) => {
      if (v % 3 === 1) this.velocity[v] += 5 + this.late[(v - 1) / 3] * 16;
    });
  }

  /** Coming back, the room's pieces break into the swarm. */
  adopt(pieces: readonly Piece[]) {
    if (!pieces.length) return;
    const { count, position, size, velocity, late } = this;
    for (let i = 0; i < count; i++) {
      const piece = pieces[i % pieces.length];
      const p = i * 3;
      position[p] = piece.x + (late[(i * 7) % count] - 0.5) * piece.w;
      position[p + 1] = piece.y + (late[(i * 13) % count] - 0.5) * piece.h;
      position[p + 2] = piece.z + (late[(i * 29) % count] - 0.5) * piece.d;
      size.fill(0.24, p, p + 3);
      velocity[p] = (position[p] - piece.x) * 9;
      velocity[p + 1] = 4 + late[i] * 14;
      velocity[p + 2] = (position[p + 2] - piece.z) * 9;
    }
  }

  dispose() {
    this.geometry.dispose();
    this.reflected.dispose();
    this.mesh.dispose();
    this.mirror.dispose();
  }
}

const A = new Float32Array(STRIDE);
const B = new Float32Array(STRIDE);
const tint = new Color();
const other = new Color();
const place = new Vector3();
const rotation = new Quaternion();
const matrix = new Matrix4();
const scale = new Vector3();

function smooth(t: number) {
  return t * t * (3 - 2 * t);
}

function spin(out: Float32Array, time: number) {
  if (out[7] === 0.5) return;
  const middle = out[7] === 0 ? -6.6 : 6.6;
  const angle = time * (out[7] === 0 ? 0.25 : -0.5);
  const x = out[0] - middle;
  const z = out[2];
  out[0] = middle + x * Math.cos(angle) - z * Math.sin(angle);
  out[2] = x * Math.sin(angle) + z * Math.cos(angle);
  out[6] -= angle;
}

function rampAt(ramp: [Color, Color, Color], t: number, out: Color) {
  return t < 0.5
    ? out.copy(ramp[0]).lerp(ramp[1], t * 2)
    : out.copy(ramp[1]).lerp(ramp[2], t * 2 - 1);
}
