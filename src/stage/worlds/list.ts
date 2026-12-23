import { Color, Group, Vector3, type Ray } from 'three';
import { Batch, DARK_LABEL, Labels } from '../batch';
import type { RoomPalette, Tone } from '../palette';
import type { StageStates } from '../states';
import { Tubes } from '../tubes';
import type { Pose, StageTools, World } from '../world';

type State = StageStates['linked-list'];

const from = new Vector3();
const to = new Vector3();
const way = new Vector3();

/** Wagons on a winding line, coupled by the pointers that hold the list together. */
const PITCH = 3.55;

export class ListWorld implements World<State> {
  readonly group = new Group();
  readonly sign = { z: -8, height: 11, maxWidth: 31 };
  private readonly nodes: Batch;
  private readonly heads: Batch;
  private readonly cursor: Batch;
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
      frequency: 8.5,
      damping: 0.58,
    });
    this.heads = new Batch(kit, { shape: 'cone', capacity: 32, frequency: 14, damping: 0.8 });
    this.cursor = new Batch(kit, {
      shape: 'cone',
      capacity: 4,
      pool: true,
      frequency: 9,
      damping: 0.6,
    });
    this.tubes = new Tubes(kit, 48);
    this.labels = new Labels(kit, atlas, 48);
    this.floorText = new Labels(kit, atlas, 64, true);
    this.group.add(
      this.nodes.group,
      this.heads.group,
      this.cursor.group,
      this.tubes.mesh,
      this.tubes.mirror,
      this.labels.mesh,
      this.floorText.mesh,
    );
  }

  private get count() {
    return Math.max(4, this.state?.step.list.length ?? 4);
  }

  private spot(index: number): [number, number, number] {
    const pitch = PITCH;
    const x = (index - (this.count - 1) / 2) * pitch;
    return [x, 1.55 + Math.sin(index * 1.15 + 0.4) * 0.5, Math.cos(index * 1.05) * 1.25];
  }

  get cast() {
    return this.nodes;
  }

  pose(): Pose {
    const width = Math.max(15, this.count * PITCH + 1.4);
    return { target: [0.3, 2.5, 0], azimuth: -0.28, elevation: 0.27, width, height: 8.6 };
  }

  paint(palette: RoomPalette) {
    this.low.set(palette.idle[0]);
    this.high.set(palette.idle[1]);
    this.ink.set(palette.ink);
    this.plate.set(palette.plate);
    for (const [tone, value] of Object.entries(palette.tones))
      this.tones[tone as Tone] = new Color(value);
  }

  set(state: State) {
    const opening = !this.state;
    this.state = state;
    const { step, ids, pace } = state;
    this.nodes.frequency = Math.min(18, Math.max(7.5, 3200 / pace));
    const kept = new Set<string>();
    const tint = new Color();
    step.list.forEach((_, index) => {
      const key = String(ids[index]);
      kept.add(key);
      const spot = this.spot(index);
      const target = step.targetIndex === index;
      const current = step.currentIndex === index;
      const previous = step.previousIndex === index;
      const item = this.nodes.item(key, (fresh) => {
        fresh
          .at(spot[0], opening ? 0.4 : spot[1] + 7, spot[2])
          .size(opening ? 0.02 : 1.4)
          .turn(0, opening ? 0 : 1.6, opening ? 0 : 0.5)
          .paint(opening ? this.low : this.tones.done, opening ? 0 : 1);
        fresh.delay = opening ? 0.2 + index * 0.1 : 0;
      });
      if (Math.abs(item.target[0] - spot[0]) > 4.5)
        item.arc = spot[0] > item.target[0] ? 1.2 : -1.2;
      tint.copy(this.low).lerp(this.high, index / this.count);
      if (target) tint.copy(this.tones.done);
      else if (current) tint.copy(this.tones.compare);
      else if (previous) tint.copy(this.tones.active);
      item
        .at(spot[0], spot[1] + (current ? 0.4 : 0), spot[2])
        .size(2.35, 1.75, 1.75)
        .turn(0, Math.sin(index * 1.05) * 0.28, 0)
        .paint(tint, target ? 1 : current ? 0.8 : previous ? 0.4 : 0);
    });
    this.nodes.keep(kept, -1.2);

    const at = step.currentIndex ?? step.targetIndex;
    if (at !== undefined && step.list.length && at < step.list.length) {
      const spot = this.spot(at);
      this.cursor
        .item('cursor', (fresh) => {
          fresh
            .at(spot[0], spot[1] + 4, spot[2])
            .size(0)
            .turn(Math.PI, 0, 0)
            .paint(this.plate);
          fresh.arcAxis = 1;
          fresh.arc = 0.55;
        })
        .at(spot[0], spot[1] + 2.35, spot[2])
        .size(0.85, 1.15, 0.85)
        .turn(Math.PI, 0, 0)
        .paint(this.tones.active, 0.4);
    } else this.cursor.clear();
  }

  update(dt: number) {
    const { state } = this;
    if (!state) return false;
    let moving = this.nodes.update(dt);
    if (this.cursor.update(dt)) moving = true;
    const { step, ids } = state;
    const { tubes, labels, floorText, heads } = this;
    const reversing = step.operation === 'reverse' && step.currentIndex !== undefined;
    const arrows = new Set<string>();

    tubes.begin();
    step.list.forEach((_, index) => {
      const back = reversing && index <= step.currentIndex!;
      const other = index + (back ? -1 : 1);
      if (other < 0 || other >= step.list.length) return;
      const a = this.nodes.items.get(String(ids[index]));
      const b = this.nodes.items.get(String(ids[other]));
      if (!a || !b || a.delay > 0 || b.delay > 0) return;
      const rewired =
        step.targetIndex !== undefined &&
        ((step.operation.startsWith('insert-') &&
          (index === step.targetIndex || index === step.targetIndex - 1)) ||
          (step.operation.startsWith('delete-') && index === step.targetIndex - 1));
      const live =
        rewired || (back && index === step.currentIndex) || step.currentIndex === index + 1;
      from.set(a.x, a.y, a.z + a.lift);
      to.set(b.x, b.y, b.z + b.lift);
      way.subVectors(to, from).normalize();
      from.addScaledVector(way, a.w * 0.56);
      to.addScaledVector(way, -b.w * 0.56 - 0.35);
      if (from.distanceTo(to) < 0.05 || a.w < 1 || b.w < 1) return;
      const color = live ? this.tones.active : this.plate;
      tubes.add({ from, to, radius: live ? 0.17 : 0.13, color, flow: live ? 1 : 0 });
      if (live) moving = true;
      const key = `${ids[index]}`;
      arrows.add(key);
      const item = heads.item(key, (fresh) => fresh.at(to.x, to.y, to.z).size(0));
      item
        .at(to.x, to.y, to.z)
        .size(0.62, 0.72, 0.62)
        .paint(color, live ? 0.4 : 0);
      item.value.set([to.x, to.y, to.z], 0);
      orient(item.target, way);
      item.value.set(item.target.subarray(6, 9), 6);
    });
    tubes.end();
    heads.keep(arrows);
    if (heads.update(dt)) moving = true;

    labels.begin();
    floorText.begin();
    step.list.forEach((value, index) => {
      const item = this.nodes.items.get(String(ids[index]));
      if (!item) return;
      const light =
        (step.currentIndex === index || step.previousIndex === index) && step.targetIndex !== index;
      labels.add({
        text: String(value),
        x: item.x - 0.18,
        y: item.y,
        z: item.z + item.lift + 1.15,
        size: Math.min(1.75, item.h) * 0.98,
        color: light ? DARK_LABEL : this.pale,
      });
      const tags = [String(index)];
      if (index === 0) tags.unshift('Head');
      if (index === step.list.length - 1) tags.push('Tail');
      tags.forEach((text, row) =>
        floorText.add({
          text,
          x: item.x + (tags.length > 1 ? (row - (tags.length - 1) / 2) * 1.5 : 0),
          y: 0.03,
          z: item.z + 2.1,
          size: text.length > 2 ? 1.9 : 1.15,
          color: this.ink,
          alpha: text.length > 2 ? 0.95 : 0.6,
        }),
      );
    });
    if (step.list.length) {
      const last = this.nodes.items.get(String(ids[step.list.length - 1]));
      if (last)
        floorText.add({
          text: 'null',
          x: last.x + 2.5,
          y: 0.03,
          z: last.z + 0.3,
          size: 2,
          color: this.ink,
          alpha: 0.6,
        });
    }
    labels.end();
    floorText.end();
    return moving;
  }

  private nodeAt(ray: Ray) {
    const hit = this.nodes.hit(ray);
    return hit ? this.state!.ids.indexOf(Number(hit.item.key)) : -1;
  }

  hover(ray: Ray | null) {
    return ray && this.nodeAt(ray) >= 0 ? 'pointer' : null;
  }

  press(ray: Ray) {
    const index = this.nodeAt(ray);
    if (index < 0) return false;
    this.nodes.items.get(String(this.state!.ids[index]))?.hop(7);
    this.state?.onPick(index);
    return true;
  }

  leave() {
    this.nodes.clear();
    this.heads.clear();
    this.cursor.clear();
    if (this.state) this.state = { ...this.state, step: { ...this.state.step, list: [] } };
  }

  dispose() {
    this.nodes.dispose();
    this.heads.dispose();
    this.cursor.dispose();
    this.tubes.dispose();
    this.labels.dispose();
    this.floorText.dispose();
  }
}

/** Euler angles (XYZ) that turn the +Y axis onto `way`. */
function orient(target: Float32Array, way: Vector3) {
  // With y rotation fixed at 0: Rx(a)·Rz(c)·Y = (-sin c, cos a · cos c, sin a · cos c).
  const c = Math.asin(Math.max(-1, Math.min(1, -way.x)));
  const a = Math.atan2(way.z, way.y);
  target[6] = a;
  target[7] = 0;
  target[8] = c;
}
