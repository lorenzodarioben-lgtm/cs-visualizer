import { Color, Group, Vector3, type Ray } from 'three';
import { Batch, DARK_LABEL, Labels } from '../batch';
import type { RoomPalette, Tone } from '../palette';
import type { StageStates } from '../states';
import { Tubes } from '../tubes';
import type { Pose, StageTools, World } from '../world';

type State = StageStates['heap'];

const from = new Vector3();
const to = new Vector3();

/** Tree above, backing array on the floor below: two views of the same numbers. */
export class HeapWorld implements World<State> {
  readonly group = new Group();
  readonly sign = { z: -7, height: 12, maxWidth: 30 };
  private readonly nodes: Batch;
  private readonly cells: Batch;
  private readonly tubes: Tubes;
  private readonly labels: Labels;
  private readonly floorText: Labels;
  private state?: State;
  private readonly tones = {} as Record<Tone, Color>;
  private readonly low = new Color();
  private readonly high = new Color();
  private readonly ink = new Color();
  private readonly plate = new Color();
  private readonly pale = new Color('#ffffff');

  constructor({ kit, atlas }: StageTools) {
    this.nodes = new Batch(kit, {
      shape: 'block',
      capacity: 32,
      pool: true,
      frequency: 9,
      damping: 0.62,
    });
    this.cells = new Batch(kit, { shape: 'block', capacity: 32, frequency: 11, damping: 0.66 });
    this.tubes = new Tubes(kit, 64);
    this.labels = new Labels(kit, atlas, 96);
    this.floorText = new Labels(kit, atlas, 64, true);
    this.group.add(
      this.nodes.group,
      this.cells.group,
      this.tubes.mesh,
      this.tubes.mirror,
      this.labels.mesh,
      this.floorText.mesh,
    );
  }

  private get levels() {
    const count = Math.max(1, this.state?.step.heap.length ?? 1);
    return Math.floor(Math.log2(count)) + 1;
  }

  private spot(index: number): [number, number, number] {
    const level = Math.floor(Math.log2(index + 1));
    const columns = 2 ** level;
    const spread = Math.max(15, 2 ** (this.levels - 1) * 2.2);
    const x = ((index + 1 - columns + 0.5) / columns - 0.5) * spread;
    return [x, 2.3 + (this.levels - 1 - level) * 2.5, -level * 0.35];
  }

  private slot(index: number): [number, number, number] {
    const count = this.state!.step.heap.length;
    const pitch = Math.min(1.75, 19 / count);
    return [(index - (count - 1) / 2) * pitch, 0.22, 4.1];
  }

  get cast() {
    return this.nodes;
  }

  pose(): Pose {
    const wide = Math.max(17, 2 ** (this.levels - 1) * 2.3 + 2);
    const tall = 5.6 + this.levels * 2.35;
    return {
      target: [0, tall / 2 - 1.1, 1],
      azimuth: 0.3,
      elevation: 0.2,
      width: wide,
      height: tall,
    };
  }

  paint(palette: RoomPalette) {
    this.low.set(palette.idle[0]);
    this.high.set(palette.idle[1]);
    this.ink.set(palette.ink);
    this.plate.set(palette.plate);
    for (const [tone, value] of Object.entries(palette.tones))
      this.tones[tone as Tone] = new Color(value);
  }

  private toneOf(index: number): Tone {
    const { step } = this.state!;
    if (step.swappedIndices?.includes(index)) return 'swap';
    if (step.comparedIndices?.includes(index)) return 'compare';
    return 'idle';
  }

  set(state: State) {
    const opening = !this.state;
    this.state = state;
    const { step, ids, inspected, pace } = state;
    this.nodes.frequency = Math.min(20, Math.max(8, 3400 / pace));
    const kept = new Set<string>();
    const tint = new Color();
    step.heap.forEach((_, index) => {
      const key = String(ids[index]);
      kept.add(key);
      const tone = this.toneOf(index);
      const level = Math.floor(Math.log2(index + 1));
      const spot = this.spot(index);
      const size = index === 0 ? 2.05 : 1.65;
      const chosen = inspected === index;
      const loud = tone !== 'idle' || chosen;
      const item = this.nodes.item(key, (fresh) => {
        fresh
          .at(spot[0], spot[1] + (opening ? -2 : 5), spot[2])
          .size(0.02)
          .paint(this.low);
        fresh.delay = opening ? 0.2 + level * 0.13 + index * 0.02 : 0;
      });
      if (Math.hypot(item.target[0] - spot[0], item.target[1] - spot[1]) > 0.5 && !opening) {
        // Parent and child pass on opposite sides, so a swap is never a blur.
        item.arc = spot[1] > item.target[1] ? 1.5 : -0.9;
        if (tone === 'swap') item.turn(0, item.target[7] + Math.PI, 0);
      }
      tint.copy(this.low).lerp(this.high, level / Math.max(2, this.levels));
      if (tone !== 'idle') tint.copy(this.tones[tone]);
      item
        .at(...spot)
        .size(loud ? size * 1.14 : size, loud ? size * 1.14 : size, 1.15)
        .paint(tint, tone === 'swap' ? 1.2 : loud ? 0.8 : 0);

      const cellSpot = this.slot(index);
      const cell = this.cells.item(key, (fresh) => {
        fresh
          .at(cellSpot[0], 0.2, cellSpot[2] + 2)
          .size(0.02)
          .paint(this.plate);
        fresh.delay = opening ? 0.6 + index * 0.03 : 0.1;
        fresh.arcAxis = 1;
        fresh.arc = 0.7;
      });
      const width = Math.min(1.55, 19 / step.heap.length - 0.14);
      cell
        .at(cellSpot[0], loud ? 0.42 : cellSpot[1], cellSpot[2])
        .size(width, 0.44, 1.5)
        .paint(
          tone === 'idle' ? (chosen ? this.tones.compare : this.plate) : this.tones[tone],
          loud ? 0.4 : 0,
        );
    });
    this.nodes.keep(kept, 3);
    this.cells.keep(kept);
  }

  update(dt: number) {
    const { state } = this;
    if (!state) return false;
    let moving = this.nodes.update(dt);
    if (this.cells.update(dt)) moving = true;
    const { step, ids } = state;
    const { tubes, labels, floorText } = this;

    tubes.begin();
    for (let index = 1; index < step.heap.length; index++) {
      const child = this.nodes.items.get(String(ids[index]));
      const parent = this.nodes.items.get(String(ids[(index - 1) >> 1]));
      if (!child || !parent) continue;
      // Links belong to the positions, not the values, so they hold still during a swap.
      const [ax, ay, az] = this.spot((index - 1) >> 1);
      const [bx, by, bz] = this.spot(index);
      const tone = this.toneOf(index);
      const linked = tone !== 'idle' && this.toneOf((index - 1) >> 1) === tone;
      tubes.add({
        from: from.set(ax, ay, az),
        to: to.set(bx, by, bz),
        radius: linked ? 0.16 : 0.09,
        color: linked ? this.tones[tone] : this.plate,
        flow: linked ? 1 : 0,
        grow: Math.min(1, child.w / 1.4),
      });
      if (linked) moving = true;
    }
    tubes.end();

    labels.begin();
    floorText.begin();
    step.heap.forEach((value, index) => {
      const node = this.nodes.items.get(String(ids[index]));
      const cell = this.cells.items.get(String(ids[index]));
      const tone = this.toneOf(index);
      const lit = tone === 'compare' || (state.inspected === index && tone === 'idle');
      if (node && !node.leaving)
        labels.add({
          text: String(value),
          x: node.x + 0.2,
          y: node.y,
          z: node.z + node.lift + 0.85,
          size: node.w * 0.92,
          color: tone === 'compare' ? DARK_LABEL : this.pale,
        });
      if (cell && !cell.leaving) {
        floorText.add({
          text: String(value),
          x: cell.x,
          y: cell.y + cell.h / 2 + 0.02 + Math.abs(cell.lift),
          z: cell.z,
          size: Math.min(1.45, cell.w * 1.05),
          color: lit ? this.plate : this.pale,
        });
        floorText.add({
          text: String(index),
          x: this.slot(index)[0],
          y: 0.03,
          z: this.slot(index)[2] + 1.25,
          size: 0.8,
          color: this.ink,
          alpha: 0.7,
        });
      }
    });
    labels.end();
    floorText.end();
    return moving;
  }

  hover(ray: Ray | null) {
    const hit = ray && (this.cells.hit(ray) ?? this.nodes.hit(ray));
    const index = hit ? this.state!.ids.indexOf(Number(hit.item.key)) : -1;
    const next = index < 0 ? null : index;
    if (this.state && next !== this.state.inspected) this.state.onInspect(next);
    return next === null ? null : 'pointer';
  }

  leave() {
    this.nodes.clear();
    this.cells.clear();
    if (this.state)
      this.state = { ...this.state, step: { ...this.state.step, heap: [] }, onInspect: () => {} };
  }

  dispose() {
    this.nodes.dispose();
    this.cells.dispose();
    this.tubes.dispose();
    this.labels.dispose();
    this.floorText.dispose();
  }
}
