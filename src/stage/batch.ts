import {
  Color,
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
  Euler,
  type BufferGeometry,
  type Ray,
} from 'three';
import { LabelAtlas, type Kit, type Shape } from './kit';
import { advance, springStep, type SpringStep } from './spring';

const X = 0;
const Y = 1;
const Z = 2;
const W = 3;
const H = 4;
const D = 5;
const RX = 6;
const RY = 7;
const RZ = 8;
const GLOW = 9;
const FADE = 10;
const CHANNELS = 11;

/** One keyed object. Every channel is a spring, so any change of state turns into motion. */
export class Item {
  readonly value = new Float32Array(CHANNELS);
  readonly velocity = new Float32Array(CHANNELS);
  readonly target = new Float32Array(CHANNELS);
  readonly color = new Color();
  readonly targetColor = new Color();
  readonly key: string;
  delay = 0;
  leaving = false;
  /** Sideways bow, as a fraction of the distance left to travel. */
  arc = 0;
  arcAxis: 1 | 2 = Z;

  constructor(key: string) {
    this.key = key;
  }

  at(x: number, y: number, z: number): this {
    this.target[X] = x;
    this.target[Y] = y;
    this.target[Z] = z;
    return this;
  }

  size(w: number, h = w, d = w): this {
    this.target[W] = w;
    this.target[H] = h;
    this.target[D] = d;
    return this;
  }

  turn(x: number, y: number, z: number): this {
    this.target[RX] = x;
    this.target[RY] = y;
    this.target[RZ] = z;
    return this;
  }

  paint(color: Color | string, glow = 0, fade = 0): this {
    this.targetColor.set(color);
    this.target[GLOW] = glow;
    this.target[FADE] = fade;
    return this;
  }

  /** Starts from where another item is, so one thing visibly becomes the next. */
  from(other: Item): this {
    this.value.set(other.value);
    this.color.copy(other.color);
    this.delay = 0;
    return this;
  }

  /** Adds upward speed. */
  hop(speed: number): this {
    this.velocity[Y] += speed;
    return this;
  }

  flash(amount: number): this {
    this.value[GLOW] = Math.max(this.value[GLOW], amount);
    return this;
  }

  snap(): this {
    this.value.set(this.target);
    this.velocity.fill(0);
    this.color.copy(this.targetColor);
    return this;
  }

  get x() {
    return this.value[X];
  }
  get y() {
    return this.value[Y];
  }
  get z() {
    return this.value[Z];
  }
  get w() {
    return this.value[W];
  }
  get h() {
    return this.value[H];
  }
  get d() {
    return this.value[D];
  }
  get lift() {
    const away = Math.hypot(
      this.value[X] - this.target[X],
      this.arcAxis === Y ? this.value[Z] - this.target[Z] : 0,
    );
    return this.arc * Math.min(away, 6) * 0.62;
  }
}

const matrix = new Matrix4();
const rotation = new Quaternion();
const euler = new Euler();
const place = new Vector3();
const scale = new Vector3();
const UNIT = new Vector3(1, 1, 1);

type BatchOptions = {
  shape: Shape;
  capacity?: number;
  mirror?: boolean;
  shadow?: boolean;
  /** Spill coloured light onto the floor under glowing objects. */
  pool?: boolean;
  frequency?: number;
  damping?: number;
};

/** A plain copy of one object, handed from one room to the next. */
export type Piece = {
  key?: string;
  /** Set once the next room has made something out of it. */
  taken?: boolean;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  color: Color;
};

export class Batch {
  readonly group = new Group();
  readonly items = new Map<string, Item>();
  frequency: number;
  damping: number;
  private readonly kit: Kit;
  private readonly options: BatchOptions;
  private capacity = 0;
  private mesh?: InstancedMesh;
  private mirrored?: InstancedMesh;
  private pools?: InstancedMesh;
  private geometry?: BufferGeometry;
  private mirrorGeometry?: BufferGeometry;
  private sizes?: InstancedBufferAttribute;
  private glows?: InstancedBufferAttribute;
  private powers?: InstancedBufferAttribute;
  private order: Item[] = [];
  private dirty = true;

  constructor(kit: Kit, options: BatchOptions) {
    this.kit = kit;
    this.options = options;
    this.frequency = options.frequency ?? 11;
    this.damping = options.damping ?? 0.72;
    this.reserve(options.capacity ?? 32);
  }

  private get stretches() {
    return this.options.shape === 'block';
  }

  private reserve(count: number) {
    if (count <= this.capacity) return;
    this.release();
    this.capacity = 2 ** Math.ceil(Math.log2(count));
    const { kit, options, capacity } = this;
    const geometry = kit.geometry[options.shape].clone();
    this.sizes = new InstancedBufferAttribute(new Float32Array(capacity * 3).fill(1), 3);
    this.glows = new InstancedBufferAttribute(new Float32Array(capacity * 2), 2);
    this.sizes.setUsage(DynamicDrawUsage);
    this.glows.setUsage(DynamicDrawUsage);
    geometry.setAttribute('aSize', this.sizes);
    geometry.setAttribute('aGlow', this.glows);
    this.geometry = geometry;

    const mesh = new InstancedMesh(geometry, this.stretches ? kit.stretch : kit.solid, capacity);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
    mesh.instanceColor.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.castShadow = options.shadow !== false;
    mesh.receiveShadow = true;
    mesh.customDepthMaterial = this.stretches ? kit.stretchDepth : kit.solidDepth;
    this.mesh = mesh;
    this.group.add(mesh);

    if (options.mirror !== false) {
      let reflected = geometry;
      if (this.stretches) {
        reflected = kit.slab.clone();
        reflected.setAttribute('aSize', this.sizes);
        reflected.setAttribute('aGlow', this.glows);
        this.mirrorGeometry = reflected;
      }
      const mirrored = new InstancedMesh(
        reflected,
        this.stretches ? kit.stretchMirror : kit.solidMirror,
        capacity,
      );
      mirrored.instanceMatrix = mesh.instanceMatrix;
      mirrored.instanceColor = mesh.instanceColor;
      mirrored.frustumCulled = false;
      mirrored.scale.y = -1;
      this.mirrored = mirrored;
      this.group.add(mirrored);
    }

    if (options.pool) {
      const plane = kit.plane.clone();
      this.powers = new InstancedBufferAttribute(new Float32Array(capacity), 1);
      this.powers.setUsage(DynamicDrawUsage);
      plane.setAttribute('aPower', this.powers);
      const pools = new InstancedMesh(plane, kit.pool, capacity);
      pools.instanceMatrix.setUsage(DynamicDrawUsage);
      pools.instanceColor = mesh.instanceColor;
      pools.frustumCulled = false;
      pools.renderOrder = 2;
      this.pools = pools;
      this.group.add(pools);
    }
  }

  /** Finds or creates an item. New ones start at `birth`, or wherever `origin` is now. */
  item(key: string, birth?: (item: Item) => void, origin?: Item): Item {
    let item = this.items.get(key);
    if (!item) {
      item = new Item(key);
      this.items.set(key, item);
      this.dirty = true;
      birth?.(item);
      if (origin) item.from(origin);
      else item.value.set(item.target);
      if (!origin) item.color.copy(item.targetColor);
    }
    item.leaving = false;
    return item;
  }

  has(key: string) {
    return this.items.has(key);
  }

  /** Lets go of everything not listed: it shrinks away, then is dropped. */
  keep(keys: Set<string>, drop = 0) {
    for (const item of this.items.values()) {
      if (keys.has(item.key) || item.leaving) continue;
      item.leaving = true;
      item.size(0);
      item.target[Y] += drop;
    }
  }

  clear() {
    this.keep(new Set());
  }

  /** What is on stage right now, for the next room to build itself out of. */
  pieces(): Piece[] {
    const out: Piece[] = [];
    for (const item of this.items.values())
      if (!item.leaving && item.w > 0.05) {
        const { x, y, z, w, h, d } = item;
        out.push({ key: item.key, x, y, z, w, h, d, color: item.color.clone() });
      }
    return out;
  }

  /** Where everything is heading, which is what an arriving swarm gathers around. */
  destinations(): Piece[] {
    return [...this.items.values()].map(({ target: t, targetColor }) => ({
      x: t[X],
      y: t[Y],
      z: t[Z],
      w: t[W],
      h: t[H],
      d: t[D],
      color: targetColor.clone(),
    }));
  }

  /** New items start out as the last room's pieces and fly from there, nearest side first. */
  adopt(pieces: readonly Piece[], side: number) {
    if (!pieces.length || !this.items.size) return;
    const across = (a: { x: number }, b: { x: number }) => a.x - b.x;
    const from = [...pieces].sort(across);
    const to = [...this.items.values()].sort((a, b) => a.target[X] - b.target[X]);
    to.forEach((item, index) => {
      const at = to.length > 1 ? index / (to.length - 1) : 0.5;
      const piece = from[Math.min(from.length - 1, Math.floor(at * from.length))];
      piece.taken = true;
      item.value.set([piece.x, piece.y, piece.z, piece.w, piece.h, piece.d]);
      // Several pieces cut from one start as slices of it.
      const share = Math.max(1, to.length / from.length);
      if (share > 1) {
        const slice = (at * from.length) % 1;
        item.value[Y] += (slice - 0.5) * piece.h;
        item.value[H] = Math.max(0.2, piece.h / share);
      }
      item.color.copy(piece.color);
      item.value[RY] += side * Math.PI;
      item.velocity[Y] = 9 + (index % 5) * 2.4;
      item.delay = 0.02 + (side > 0 ? 1 - at : at) * 0.2;
    });
  }

  /** Holds back until the swarm pouring in has taken shape. */
  arrive(after: number) {
    let index = 0;
    for (const item of this.items.values()) {
      item.at(item.target[X], item.target[Y], item.target[Z]);
      item.value.set([item.target[X], item.target[Y], item.target[Z], 0, 0, 0]);
      item.color.copy(item.targetColor);
      item.delay = after + (index++ / this.items.size) * 0.16;
    }
  }

  /**
   * Hands over to the next room: pieces it has taken are gone at once, because they are already
   * standing in it, and the rest pour into the places where its own pieces are forming.
   */
  pour(pieces: readonly Piece[], places: readonly Piece[], side: number) {
    this.frequency = 8;
    this.damping = 0.8;
    const taken = new Set(pieces.filter((piece) => piece.taken).map((piece) => piece.key));
    let index = 0;
    for (const item of this.items.values()) {
      item.leaving = true;
      if (taken.has(item.key) || !places.length) {
        item.size(0).snap();
        continue;
      }
      const place = places[index % places.length];
      // The side you are heading towards lets go first, so the old room peels away.
      item.delay = Math.max(0, 0.17 - side * item.x * 0.013 + (index % 5) * 0.02);
      item.velocity[Y] += 6 + (index % 7) * 2.5;
      item.at(place.x, place.y, place.z).size(0);
      index++;
    }
  }

  snap() {
    for (const item of this.items.values()) {
      item.delay = 0;
      item.snap();
    }
  }

  update(dt: number): boolean {
    const count = this.items.size;
    if (this.dirty) {
      this.reserve(count);
      this.order = [...this.items.values()];
      this.dirty = false;
    }
    const motion = springStep(this.frequency, this.damping, dt);
    const smooth = springStep(this.frequency * 1.25, 1, dt);
    const blend = 1 - Math.exp(-this.frequency * 1.1 * dt);
    let moving = false;
    let gone = false;

    for (const item of this.order) {
      if (item.delay > 0) {
        item.delay -= dt;
        moving = true;
        continue;
      }
      if (this.step(item, motion, smooth, blend)) moving = true;
      else if (item.leaving) {
        this.items.delete(item.key);
        gone = true;
      }
    }
    if (gone) {
      this.dirty = true;
      moving = true;
    }
    this.write();
    return moving;
  }

  private step(item: Item, motion: SpringStep, smooth: SpringStep, blend: number) {
    const { value, velocity, target } = item;
    let moving = false;
    for (let c = 0; c < CHANNELS; c++) {
      const gap = value[c] - target[c];
      if (Math.abs(gap) < 0.0008 && Math.abs(velocity[c]) < 0.004) {
        value[c] = target[c];
        velocity[c] = 0;
        continue;
      }
      advance(value, velocity, c, target[c], c >= GLOW ? smooth : motion);
      moving = true;
    }
    const { color, targetColor } = item;
    const shift =
      Math.abs(color.r - targetColor.r) +
      Math.abs(color.g - targetColor.g) +
      Math.abs(color.b - targetColor.b);
    if (shift > 0.004) {
      color.lerp(targetColor, blend);
      moving = true;
    } else color.copy(targetColor);
    return moving;
  }

  private write() {
    const { mesh, sizes, glows, pools, powers, stretches } = this;
    if (!mesh || !sizes || !glows) return;
    let i = 0;
    for (const item of this.order) {
      const { value } = item;
      const w = Math.max(0, value[W]);
      const h = Math.max(0, value[H]);
      const d = Math.max(0, value[D]);
      const lift = item.lift;
      place.set(
        value[X],
        value[Y] + (item.arcAxis === Y ? Math.abs(lift) : 0),
        value[Z] + (item.arcAxis === Z ? lift : 0),
      );
      euler.set(value[RX], value[RY], value[RZ]);
      rotation.setFromEuler(euler);
      if (stretches) {
        // A block smaller than its own bevel shrinks as a whole.
        const least = Math.min(w, h, d);
        const unit = least < 0.34 ? Math.max(least / 0.34, 0.0001) : 1;
        sizes.setXYZ(i, w / unit, h / unit, d / unit);
        scale.copy(UNIT).multiplyScalar(unit);
      } else scale.set(w || 0.0001, h || 0.0001, d || 0.0001);
      matrix.compose(place, rotation, scale);
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, item.color);
      glows.setXY(i, value[GLOW], value[FADE]);
      if (pools && powers) {
        const reach = 2.2 + Math.max(w, d) * 2.4;
        matrix.makeRotationX(-Math.PI / 2);
        matrix.scale(scale.set(reach + w, reach + d, 1));
        matrix.setPosition(place.x, 0.012, place.z);
        pools.setMatrixAt(i, matrix);
        const height = Math.max(0, place.y - h / 2);
        powers.setX(i, value[GLOW] / (1 + height * 0.6));
      }
      i++;
    }
    mesh.count = i;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
    sizes.needsUpdate = true;
    glows.needsUpdate = true;
    if (this.mirrored) this.mirrored.count = i;
    if (pools && powers) {
      pools.count = i;
      pools.instanceMatrix.needsUpdate = true;
      powers.needsUpdate = true;
    }
  }

  /** Nearest item under a ray, using bounding boxes in world space. */
  hit(ray: Ray, pad = 0): { item: Item; distance: number } | null {
    let best: { item: Item; distance: number } | null = null;
    for (const item of this.order) {
      if (item.leaving) continue;
      let near = -Infinity;
      let far = Infinity;
      for (let axis = 0; axis < 3; axis++) {
        const half = item.value[W + axis] / 2 + pad;
        const origin = ray.origin.getComponent(axis);
        const direction = ray.direction.getComponent(axis) || 1e-9;
        const a = (item.value[axis] - half - origin) / direction;
        const b = (item.value[axis] + half - origin) / direction;
        near = Math.max(near, Math.min(a, b));
        far = Math.min(far, Math.max(a, b));
      }
      if (near <= far && far > 0 && (!best || near < best.distance))
        best = { item, distance: near };
    }
    return best;
  }

  private release() {
    this.group.clear();
    this.mesh?.dispose();
    this.mirrored?.dispose();
    this.pools?.geometry.dispose();
    this.pools?.dispose();
    this.geometry?.dispose();
    this.mirrorGeometry?.dispose();
    this.mirrorGeometry = undefined;
    this.mirrored = undefined;
    this.pools = undefined;
  }

  dispose() {
    this.release();
  }
}

export type Label = {
  text: string;
  x: number;
  y: number;
  z: number;
  size: number;
  color: Color;
  alpha?: number;
};

/** Lettering on anything lit or pale, in either theme. */
export const DARK_LABEL = new Color('#0e0a10');

/** Text in the scene. `flat` labels lie on the floor, the rest always face the camera. */
export class Labels {
  readonly mesh: InstancedMesh;
  private readonly atlas: LabelAtlas;
  private readonly places: InstancedBufferAttribute;
  private readonly cells: InstancedBufferAttribute;
  private readonly tints: InstancedBufferAttribute;
  private count = 0;
  private readonly capacity: number;

  constructor(kit: Kit, atlas: LabelAtlas, capacity: number, flat = false) {
    this.atlas = atlas;
    this.capacity = capacity;
    const geometry = kit.plane.clone();
    this.places = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    this.cells = new InstancedBufferAttribute(new Float32Array(capacity * 2), 2);
    this.tints = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    geometry.setAttribute('aPlace', this.places);
    geometry.setAttribute('aCell', this.cells);
    geometry.setAttribute('aTint', this.tints);
    this.mesh = new InstancedMesh(geometry, atlas.material(flat), capacity);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = flat ? 3 : 5;
    for (const attribute of [this.places, this.cells, this.tints])
      attribute.setUsage(DynamicDrawUsage);
  }

  begin() {
    this.count = 0;
  }

  add({ text, x, y, z, size, color, alpha = 1 }: Label) {
    if (this.count >= this.capacity || size <= 0.01 || alpha <= 0.01) return;
    const i = this.count++;
    const cell = this.atlas.index(text);
    this.places.setXYZW(i, x, y, z, size);
    this.cells.setXY(i, cell % this.atlas.columns, Math.floor(cell / this.atlas.columns));
    this.tints.setXYZW(i, color.r, color.g, color.b, alpha);
  }

  end() {
    this.mesh.count = this.count;
    this.places.needsUpdate = true;
    this.cells.needsUpdate = true;
    this.tints.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}
