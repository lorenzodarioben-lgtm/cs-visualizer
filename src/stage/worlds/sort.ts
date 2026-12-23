import { Color, Group, Plane, Vector3, type Ray } from 'three';
import { Batch, Labels, type Item } from '../batch';
import type { RoomPalette, Tone } from '../palette';
import type { StageStates } from '../states';
import type { Pose, StageTools, World } from '../world';

type State = StageStates['sorting'];
type Lane = State['lanes'][number];

const WIDTH = 20;
const TALL = 9;

function toneOf(step: Lane['step'], index: number): Tone {
  const { highlights: h } = step;
  if (h.swapping?.includes(index)) return 'swap';
  if (h.pivot === index) return 'pivot';
  if (h.comparing?.includes(index)) return 'compare';
  if (h.sorted?.includes(index)) return 'done';
  return 'idle';
}

export class SortWorld implements World<State> {
  readonly group = new Group();
  readonly sign = { z: -7.5, height: 12, maxWidth: 32 };
  private readonly bars: Batch;
  private readonly plates: Batch;
  private readonly values: Labels;
  private readonly floorText: Labels;
  private state?: State;
  private palette!: RoomPalette;
  private readonly low = new Color();
  private readonly high = new Color();
  private readonly ink = new Color();
  private readonly tones = {} as Record<Tone, Color>;
  private finished = new Set<string>();
  private hovered: string | null = null;
  private edit: { index: number; plane: Plane; value: number } | null = null;

  constructor({ kit, atlas }: StageTools) {
    this.bars = new Batch(kit, { shape: 'block', capacity: 64, pool: true });
    this.plates = new Batch(kit, { shape: 'block', capacity: 16, shadow: false, mirror: false });
    this.values = new Labels(kit, atlas, 256);
    this.floorText = new Labels(kit, atlas, 256, true);
    this.group.add(this.bars.group, this.plates.group, this.values.mesh, this.floorText.mesh);
  }

  private get racing() {
    return (this.state?.lanes.length ?? 1) > 1;
  }

  get cast() {
    return this.bars;
  }

  pose(): Pose {
    return this.racing
      ? { target: [-1.5, 1.4, 0.4], azimuth: -0.32, elevation: 0.5, width: 25.5, height: 16 }
      : { target: [0, 4.1, 0], azimuth: -0.26, elevation: 0.17, width: 20.6, height: 13 };
  }

  paint(palette: RoomPalette) {
    this.palette = palette;
    this.low.set(palette.idle[0]);
    this.high.set(palette.idle[1]);
    this.ink.set(palette.ink);
    for (const [tone, value] of Object.entries(palette.tones))
      this.tones[tone as Tone] = new Color(value);
  }

  set(state: State) {
    const before = this.state;
    const opening = !before;
    this.state = state;
    const { lanes, pace } = state;
    this.bars.frequency = Math.min(34, Math.max(9, 4600 / Math.max(80, pace)));
    this.bars.damping = 0.74;
    const kept = new Set<string>();
    const plates = new Set<string>();
    const tint = new Color();
    // Going into the race one array becomes five, and coming out of it five become one.
    const split = before && before.lanes.length !== lanes.length;
    const sources = new Map<string, Item>();
    if (split)
      for (const item of this.bars.items.values())
        if (!item.leaving) sources.set(item.key.slice(item.key.indexOf(':') + 1), item);

    lanes.forEach((lane, row) => {
      const { step, key } = lane;
      const count = step.array.length;
      const pitch = WIDTH / count;
      const width = pitch * (count > 26 ? 0.74 : 0.8);
      const depth = this.racing ? 1 : Math.min(1.7, Math.max(0.7, width * 1.15));
      const tall = this.racing ? 3.1 : TALL;
      const z = this.racing ? (row - (lanes.length - 1) / 2) * 2.9 : 0;
      const complete = step.action === 'complete';
      const justDone = complete && !this.finished.has(key);
      if (complete) this.finished.add(key);
      else this.finished.delete(key);

      step.ids.forEach((id, index) => {
        const name = `${key}:${id}`;
        kept.add(name);
        const value = step.array[index];
        const tone = toneOf(step, index);
        const height = Math.max(0.16, (value / 100) * tall);
        const busy = tone === 'compare' || tone === 'swap' || tone === 'pivot';
        const raise = this.racing ? (busy ? 0.18 : 0) : tone === 'swap' ? 0.62 : busy ? 0.34 : 0;
        const x = (index + 0.5) * pitch - WIDTH / 2;
        const source = sources.get(String(id));
        const born = !this.bars.has(name);
        const item = this.bars.item(
          name,
          (fresh) => {
            fresh.at(x, 0, z).size(width, 0, depth).paint(this.low);
            fresh.delay = opening ? 0.18 + index * 0.022 + row * 0.07 : index * 0.008;
          },
          source,
        );
        if (born && source) {
          item.delay = row * 0.07 + index * 0.006;
          item.hop(12);
        }
        const travel = Math.abs(item.target[0] - x);
        if (travel > pitch * 0.5) {
          item.arc = (x > item.target[0] ? 1 : -1) * 1.15;
        }
        tint.copy(this.low).lerp(this.high, value / 100);
        if (tone !== 'idle') tint.copy(this.tones[tone]);
        const range = step.highlights.activeRange;
        const outside = range && tone === 'idle' && (index < range[0] || index > range[1]);
        const glow = tone === 'swap' ? 1.2 : busy ? 1 : 0;
        item
          .at(x, height / 2 + raise, z)
          .size(width, height, depth)
          .paint(tint, glow, outside ? 0.42 : 0);
        if (justDone && !opening) {
          item.delay = index * 0.018;
          item.hop(this.racing ? 7 : 15);
          item.flash(1.4);
        }
      });

      const range = step.highlights.activeRange;
      if (range) {
        const span = (range[1] - range[0] + 1) * pitch;
        const name = `range:${key}`;
        plates.add(name);
        this.plates
          .item(name, (fresh) =>
            fresh
              .at(0, 0.03, z)
              .size(0, 0.06, depth + 1.1)
              .paint(this.tones.active),
          )
          .at(((range[0] + range[1] + 1) / 2) * pitch - WIDTH / 2, 0.03, z)
          .size(span, 0.06, depth + 0.9)
          .paint(this.tones.active, 0.25);
      }
      if (step.highlights.pivot !== undefined && range && !this.racing) {
        // Quick sort's question for every bar: are you taller than this line?
        const name = `pivot:${key}`;
        const value = step.array[step.highlights.pivot];
        const span = (range[1] - range[0] + 1) * pitch;
        plates.add(name);
        this.plates
          .item(name, (fresh) => fresh.at(0, 0, z).size(0, 0.05, 0.05).paint(this.tones.pivot))
          .at(
            ((range[0] + range[1] + 1) / 2) * pitch - WIDTH / 2,
            (value / 100) * tall,
            z + depth / 2 + 0.5,
          )
          .size(span + 0.4, 0.07, 0.07)
          .paint(this.tones.pivot, 0.8);
      }
    });
    this.bars.keep(kept);
    this.plates.keep(plates);
  }

  update(dt: number) {
    if (!this.state) return false;
    const a = this.bars.update(dt);
    const b = this.plates.update(dt);
    this.write();
    return a || b;
  }

  private write() {
    const { values, floorText, state, ink } = this;
    values.begin();
    floorText.begin();
    for (const [row, { key, name, step, rank }] of state!.lanes.entries()) {
      const count = step.array.length;
      const pitch = WIDTH / count;
      const z = this.racing ? (row - (state!.lanes.length - 1) / 2) * 2.9 : 0;
      if (this.racing) {
        floorText.add({
          text: rank ? `${rank}. ${name}` : name,
          x: -WIDTH / 2 - 1.7,
          y: 0.03,
          z,
          size: 2.7,
          color: rank === 1 ? this.tones.compare : ink,
          alpha: 0.95,
        });
        continue;
      }
      const dense = count > 26;
      step.ids.forEach((id, index) => {
        const item = this.bars.items.get(`${key}:${id}`);
        if (!item || item.leaving) return;
        const tone = toneOf(step, index);
        const loud = (tone !== 'idle' && tone !== 'done') || this.hovered === item.key;
        const size = Math.min(1.25, Math.max(0.72, pitch * 0.94)) * (loud ? 1.3 : 1);
        const shown = Math.min(1, item.h / 0.5);
        if (!dense || loud)
          values.add({
            text: String(step.array[index]),
            x: item.x,
            y: item.y + item.h / 2 + size * 0.42,
            z: item.z + item.lift,
            size,
            color: loud && tone !== 'idle' ? this.tones[tone] : ink,
            alpha: (loud ? 1 : 0.82) * shown,
          });
        if (!dense || index % 4 === 0)
          floorText.add({
            text: String(index),
            x: (index + 0.5) * pitch - WIDTH / 2,
            y: 0.03,
            z: 2.1,
            size: Math.min(1, pitch * 1.1),
            color: ink,
            alpha: 0.55,
          });
      });
    }
    values.end();
    floorText.end();
  }

  private barAt(ray: Ray) {
    if (this.racing) return null;
    const hit = this.bars.hit(ray, 0.06);
    if (!hit) return null;
    const { step, key } = this.state!.lanes[0];
    const index = step.ids.findIndex((id) => `${key}:${id}` === hit.item.key);
    return index < 0 ? null : { index, item: hit.item };
  }

  hover(ray: Ray | null) {
    const bar = ray && this.barAt(ray);
    this.hovered = bar ? bar.item.key : null;
    return bar && this.state?.onEdit ? 'ns-resize' : null;
  }

  press(ray: Ray) {
    const bar = this.state?.onEdit && this.barAt(ray);
    if (!bar) return false;
    const facing = new Vector3(ray.direction.x, 0, ray.direction.z).normalize().negate();
    this.edit = {
      index: bar.index,
      value: this.state!.lanes[0].step.array[bar.index],
      plane: new Plane().setFromNormalAndCoplanarPoint(
        facing,
        new Vector3(bar.item.x, 0, bar.item.z),
      ),
    };
    bar.item.flash(1.4);
    return true;
  }

  drag(ray: Ray) {
    const { edit } = this;
    const point = edit && ray.intersectPlane(edit.plane, new Vector3());
    if (!edit || !point) return;
    const value = Math.round(Math.min(100, Math.max(1, (point.y / TALL) * 100)));
    if (value === edit.value) return;
    edit.value = value;
    this.state?.onEdit?.(edit.index, value);
  }

  release() {
    this.edit = null;
  }

  leave() {
    this.state = this.state && { ...this.state, lanes: [] };
    this.bars.clear();
    this.plates.clear();
  }

  dispose() {
    this.bars.dispose();
    this.plates.dispose();
    this.values.dispose();
    this.floorText.dispose();
  }
}
