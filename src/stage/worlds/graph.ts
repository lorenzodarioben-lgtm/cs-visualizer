import { Color, Group, Vector3, type Ray } from 'three';
import { Batch, DARK_LABEL, Labels, type Item } from '../batch';
import type { RoomPalette, Tone } from '../palette';
import type { StageStates } from '../states';
import { Tubes } from '../tubes';
import type { Pose, StageTools, World } from '../world';

type State = StageStates['graph'];

const SCALE = 1 / 27;
const from = new Vector3();
const to = new Vector3();

export class GraphWorld implements World<State> {
  readonly group = new Group();
  readonly sign = { z: -8.5, height: 11.5, maxWidth: 30 };
  private readonly orbs: Batch;
  private readonly rings: Batch;
  private readonly tray: Batch;
  private readonly tubes: Tubes;
  private readonly labels: Labels;
  private readonly floorText: Labels;
  private state?: State;
  private readonly tones = {} as Record<Tone, Color>;
  private readonly ink = new Color();
  private readonly pale = new Color('#ffffff');
  private readonly plate = new Color();
  private readonly growth = new Map<string, number>();
  private hovered: string | null = null;
  private left = false;
  /** Seconds of ambient motion left after a change, so a settled graph lets the page sleep. */
  private lively = 0;
  private readonly reduced: boolean;

  constructor({ kit, atlas, reduced }: StageTools) {
    this.reduced = reduced;
    this.orbs = new Batch(kit, {
      shape: 'orb',
      capacity: 32,
      pool: true,
      frequency: 9,
      damping: 0.6,
    });
    this.rings = new Batch(kit, { shape: 'ring', capacity: 8, frequency: 9, damping: 0.62 });
    this.tray = new Batch(kit, { shape: 'orb', capacity: 32, frequency: 10, damping: 0.62 });
    this.tubes = new Tubes(kit, 64);
    this.labels = new Labels(kit, atlas, 64);
    this.floorText = new Labels(kit, atlas, 8, true);
    this.group.add(
      this.orbs.group,
      this.rings.group,
      this.tray.group,
      this.tubes.mesh,
      this.tubes.mirror,
      this.labels.mesh,
      this.floorText.mesh,
    );
  }

  get cast() {
    return this.orbs;
  }

  pose(): Pose {
    return { target: [0, 6, 1], azimuth: 0.26, elevation: 0.2, width: 20.5, height: 17.4 };
  }

  paint(palette: RoomPalette) {
    this.ink.set(palette.ink);
    this.plate.set(palette.tones.idle);
    for (const [tone, value] of Object.entries(palette.tones))
      this.tones[tone as Tone] = new Color(value);
  }

  private spot(node: { x: number; y: number; z?: number }): [number, number, number] {
    return [(node.x - 260) * SCALE, (320 - node.y) * SCALE + 1.5, (node.z ?? 0) * SCALE];
  }

  set(state: State) {
    const opening = !this.state;
    let former: Item[] = [];
    if (this.state && this.state.graph.id !== state.graph.id) {
      // The old graph's nodes travel to the new one's places instead of being replaced.
      former = [...this.orbs.items.values()].filter((item) => !item.leaving);
      this.orbs.keep(new Set(), 0);
      this.growth.clear();
    }
    this.state = state;
    this.lively = 5;
    const { graph, step } = state;
    const kept = new Set<string>();
    graph.nodes.forEach((node, index) => {
      const key = `${graph.id}:${node.id}`;
      kept.add(key);
      const spot = this.spot(node);
      const current = step.currentNode === node.id;
      const queued = step.frontier.indexOf(node.id);
      const completed = step.completed.includes(node.id);
      const tone: Tone = current ? 'pivot' : completed ? 'done' : queued >= 0 ? 'compare' : 'idle';
      const source = former.length ? former[index % former.length] : undefined;
      const born = !this.orbs.has(key);
      const item = this.orbs.item(
        key,
        (fresh) => {
          fresh
            .at(...spot)
            .size(0)
            .paint(this.tones.idle);
          fresh.target[1] -= 2.5;
          fresh.delay = (opening ? 0.2 : 0.1) + index * 0.045;
        },
        source,
      );
      if (born && source) item.delay = index * 0.03;
      const wasQueued = item.target[9] > 0.5;
      item
        .at(...spot)
        .size(current ? 2.5 : queued >= 0 ? 2.05 : 1.8)
        .paint(this.tones[tone], current ? 1 : queued >= 0 ? 0.6 : 0);
      if (queued >= 0 && !wasQueued) item.hop(3.5);
    });
    for (const item of former) item.snap();
    this.orbs.keep(kept);

    const active = graph.nodes.find((node) => node.id === step.currentNode);
    if (active) {
      const spot = this.spot(active);
      this.rings
        .item('halo', (fresh) =>
          fresh
            .at(...spot)
            .size(0)
            .turn(0.5, 0, 0.3),
        )
        .at(...spot)
        .size(3.7, 3.7, 3.7)
        .paint(this.tones.pivot, 0.4);
    } else this.rings.clear();

    // The queue (or stack) itself, laid out in front as real objects.
    const line = new Set<string>();
    const seen = new Map<string, number>();
    step.frontier.forEach((id, index) => {
      const copy = seen.get(id) ?? 0;
      seen.set(id, copy + 1);
      const key = `${id}:${copy}`;
      line.add(key);
      const source = this.orbs.items.get(`${graph.id}:${id}`);
      const item = this.tray.item(key, (fresh) => {
        fresh
          .at(source?.x ?? 0, source?.y ?? 3, source?.z ?? 0)
          .size(0.6)
          .paint(this.tones.compare);
        fresh.arcAxis = 1;
        fresh.arc = 0.4;
      });
      item
        .at(-5.4 + index * 1.45, 0.62, 5.4)
        .size(1.2)
        .paint(
          this.tones.compare,
          index === (step.mode === 'bfs' ? 0 : step.frontier.length - 1) ? 0.8 : 0.1,
        );
    });
    this.tray.keep(line);
  }

  update(dt: number, time: number) {
    const { state } = this;
    if (!state) return false;
    this.lively -= dt;
    const ambient = this.lively > 0 && !this.reduced;
    let moving = this.orbs.update(dt);
    if (this.rings.update(dt)) moving = true;
    if (this.tray.update(dt)) moving = true;
    const halo = this.rings.items.get('halo');
    if (halo && !halo.leaving && ambient) {
      halo.target[6] = 0.5 + Math.sin(time * 1.3) * 0.5;
      halo.target[8] = 0.3 + Math.cos(time * 1.1) * 0.5;
    }
    const { graph, step } = state;
    const { tubes, labels, floorText } = this;
    tubes.begin();
    for (const edge of graph.edges) {
      const a = this.orbs.items.get(`${graph.id}:${edge.from}`);
      const b = this.orbs.items.get(`${graph.id}:${edge.to}`);
      if (!a || !b) continue;
      const key = `${edge.from}-${edge.to}`;
      const ready = a.delay <= 0 && b.delay <= 0;
      const grown = Math.min(1, (this.growth.get(key) ?? 0) + (ready ? dt * 2.2 : 0));
      if (grown < 1) moving = true;
      this.growth.set(key, grown);
      const outward = step.currentNode === edge.from && step.frontier.includes(edge.to);
      const inward = step.currentNode === edge.to && step.frontier.includes(edge.from);
      const travelled = step.completed.includes(edge.from) && step.completed.includes(edge.to);
      if (outward || inward) moving = moving || ambient;
      from.set(a.x, a.y, a.z);
      to.set(b.x, b.y, b.z);
      if (inward) {
        from.set(b.x, b.y, b.z);
        to.set(a.x, a.y, a.z);
      }
      tubes.add({
        from,
        to,
        // Edges thin out with their nodes, so none are left hanging when the graph goes.
        radius: (outward || inward ? 0.17 : 0.1) * Math.max(0, Math.min(1, a.w, b.w)),
        color: outward || inward ? this.tones.compare : travelled ? this.tones.done : this.plate,
        flow: outward || inward ? 1 : 0,
        grow: 1 - (1 - grown) ** 3,
      });
    }
    tubes.end();

    labels.begin();
    for (const node of graph.nodes) {
      const item = this.orbs.items.get(`${graph.id}:${node.id}`);
      if (!item) continue;
      const current = step.currentNode === node.id;
      const dim = !current && !step.completed.includes(node.id) && !step.frontier.includes(node.id);
      labels.add({
        text: node.label,
        ...this.towards(item.x, item.y, item.z, item.w * 0.62),
        size: item.w * 0.82 * (this.hovered === node.id ? 1.2 : 1),
        color:
          step.currentNode !== node.id && (dim || step.completed.includes(node.id))
            ? this.pale
            : DARK_LABEL,
      });
    }
    for (const item of this.tray.items.values())
      labels.add({
        text: item.key.split(':')[0],
        ...this.towards(item.x, item.y, item.z, item.w * 0.62),
        size: item.w * 0.8,
        color: DARK_LABEL,
        alpha: item.leaving ? 0 : 1,
      });
    labels.end();
    floorText.begin();
    if (!this.left)
      floorText.add({
        text: step.mode === 'bfs' ? 'Queue' : 'Stack',
        x: -7.8,
        y: 0.03,
        z: 5.4,
        size: 3.1,
        color: this.ink,
      });
    floorText.end();
    return moving;
  }

  /** Nudges a label out of the ball it names, towards the usual camera side. */
  private towards(x: number, y: number, z: number, by: number) {
    return { x: x + by * 0.25, y: y + by * 0.18, z: z + by * 0.95 };
  }

  private nodeAt(ray: Ray) {
    const hit = this.orbs.hit(ray);
    return hit ? hit.item.key.slice(hit.item.key.indexOf(':') + 1) : null;
  }

  hover(ray: Ray | null) {
    this.hovered = ray && this.nodeAt(ray);
    return this.hovered ? 'pointer' : null;
  }

  press(ray: Ray) {
    const id = this.nodeAt(ray);
    if (!id) return false;
    this.state?.onPick(id);
    this.orbs.items.get(`${this.state?.graph.id}:${id}`)?.hop(6);
    return true;
  }

  leave() {
    this.left = true;
    this.orbs.clear();
    this.rings.clear();
    this.tray.clear();
  }

  dispose() {
    this.orbs.dispose();
    this.rings.dispose();
    this.tray.dispose();
    this.tubes.dispose();
    this.labels.dispose();
    this.floorText.dispose();
  }
}
