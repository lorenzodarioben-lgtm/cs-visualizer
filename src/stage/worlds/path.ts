import { Color, Group, Plane, Vector3, type Ray } from 'three';
import { Batch, Labels } from '../batch';
import type { RoomPalette, Tone } from '../palette';
import type { StageStates } from '../states';
import type { Pose, StageTools, World } from '../world';

type State = StageStates['pathfinding'];

const GROUND = new Plane(new Vector3(0, 1, 0), -0.3);

/** A small, repeatable variation so the walls read as a skyline rather than a fence. */
function rise(row: number, col: number) {
  const n = Math.sin(row * 127.1 + col * 311.7) * 43758.5453;
  return 0.75 + (n - Math.floor(n)) * 1.15;
}

export class PathWorld implements World<State> {
  readonly group = new Group();
  readonly sign = { z: -10.5, height: 8.5, maxWidth: 31 };
  private readonly tiles: Batch;
  private readonly markers: Batch;
  private readonly orbs: Batch;
  private readonly labels: Labels;
  private state?: State;
  private readonly tones = {} as Record<Tone, Color>;
  private readonly low = new Color();
  private readonly high = new Color();
  private readonly ink = new Color();
  private over: { row: number; col: number } | null = null;
  private last = '';
  private runner = 0;
  private readonly reduced: boolean;

  constructor({ kit, atlas, reduced }: StageTools) {
    this.reduced = reduced;
    this.tiles = new Batch(kit, {
      shape: 'block',
      capacity: 325,
      pool: false,
      frequency: 12,
      damping: 0.6,
    });
    this.markers = new Batch(kit, {
      shape: 'cone',
      capacity: 4,
      pool: true,
      frequency: 9,
      damping: 0.55,
    });
    this.orbs = new Batch(kit, {
      shape: 'orb',
      capacity: 4,
      pool: true,
      frequency: 16,
      damping: 0.8,
    });
    this.labels = new Labels(kit, atlas, 128, true);
    this.group.add(this.tiles.group, this.markers.group, this.orbs.group, this.labels.mesh);
  }

  get cast() {
    return this.tiles;
  }

  pose(): Pose {
    return { target: [0, 0.4, 0.2], azimuth: -0.34, elevation: 0.76, width: 26, height: 14.5 };
  }

  paint(palette: RoomPalette) {
    this.low.set(palette.idle[0]);
    this.high.set(palette.idle[1]);
    this.ink.set(palette.ink);
    for (const [tone, value] of Object.entries(palette.tones))
      this.tones[tone as Tone] = new Color(value);
  }

  private x(col: number) {
    return col - (this.state!.grid.cols - 1) / 2;
  }

  private z(row: number) {
    return row - (this.state!.grid.rows - 1) / 2;
  }

  set(state: State) {
    const opening = !this.state;
    const before = this.state;
    this.state = state;
    const { grid, step } = state;
    this.tiles.frequency = Math.min(22, Math.max(10, 2600 / state.pace));
    const order = new Map(step.visited.map((key, index) => [key, index]));
    const frontier = new Set(step.frontier);
    const path = new Map(step.path.map((key, index) => [key, index]));
    const pathBefore = new Set(before?.step.path);
    const span = Math.max(1, step.visited.length);
    const tint = new Color();
    const { start, end } = grid;
    // A new board rolls out from the start cell rather than snapping into place.
    let altered = 0;
    if (before && before.grid !== grid)
      for (const row of grid.cells)
        for (const cell of row) {
          const was = before.grid.cells[cell.row]?.[cell.col];
          if (was && (was.wall !== cell.wall || was.weight !== cell.weight)) altered++;
        }
    const rolling = altered > 12;

    for (const row of grid.cells) {
      for (const cell of row) {
        const key = `${cell.row}-${cell.col}`;
        const x = this.x(cell.col);
        const z = this.z(cell.row);
        const isStart = cell.row === start.row && cell.col === start.col;
        const isEnd = cell.row === end.row && cell.col === end.col;
        const item = this.tiles.item(key, (fresh) => {
          fresh.at(x, 0, z).size(0.2, 0.02, 0.2).paint(this.low);
          if (opening) fresh.delay = 0.1 + Math.hypot(x - this.x(start.col), z) * 0.028;
        });
        if (rolling && !opening)
          item.delay = Math.hypot(x - this.x(start.col), z - this.z(start.row)) * 0.022;
        let height = 0.26;
        let glow = 0;
        const checker = (cell.row + cell.col) % 2;
        tint.copy(checker ? this.low : this.high);
        if (cell.weight > 1) {
          tint.copy(this.tones.weight);
          height = 0.62;
        }
        const seen = order.get(key);
        if (seen !== undefined) {
          tint.copy(this.tones.visit).lerp(this.tones.done, seen / span);
          height += 0.2;
          glow = 0;
        }
        if (frontier.has(key)) {
          tint.copy(this.tones.active);
          height += 0.34;
          glow = 0.7;
        }
        if (step.current === key) {
          tint.copy(this.tones.pivot);
          height += 0.6;
          glow = 1;
        }
        if (cell.wall) {
          tint.copy(this.tones.wall);
          height = rise(cell.row, cell.col);
          glow = 0;
        }
        if (path.has(key)) {
          tint.copy(this.tones.compare);
          height = 0.95;
          glow = 0.8;
          if (!pathBefore.has(key)) {
            // Several cells can join at once when the timeline is dragged.
            if (step.path.length - pathBefore.size > 2) item.delay = path.get(key)! * 0.02;
            item.hop(6);
          }
        }
        if (isStart || isEnd) {
          tint.copy(isStart ? this.tones.pivot : this.tones.swap);
          height = 0.8;
          glow = 0.2;
        }
        const wall = cell.wall && !isStart && !isEnd;
        item
          .at(x, height / 2, z)
          .size(wall ? 0.94 : 0.9, height, wall ? 0.94 : 0.9)
          .paint(tint, glow);
      }
    }

    const mark = (key: string, tone: Tone, at: { row: number; col: number }) =>
      this.markers
        .item(key, (fresh) => {
          fresh
            .at(this.x(at.col), 6, this.z(at.row))
            .size(0)
            .turn(Math.PI, 0, 0)
            .paint(this.tones[tone]);
          fresh.delay = 0.55;
        })
        .at(this.x(at.col), 2.25, this.z(at.row))
        .size(0.9, 1.25, 0.9)
        .turn(Math.PI, 0, 0)
        .paint(this.tones[tone], 0.3);
    mark('start', 'pivot', start);
    mark('end', 'swap', end);

    const arrived = step.action === 'done' && step.path.length > 1;
    if (!arrived) {
      this.runner = 0;
      this.orbs.clear();
    }
  }

  update(dt: number, time: number) {
    const { state } = this;
    if (!state) return false;
    let moving = this.tiles.update(dt);

    if (!this.reduced) {
      for (const [index, key] of ['start', 'end'].entries()) {
        const marker = this.markers.items.get(key);
        if (marker && !marker.leaving)
          marker.target[1] = 2.25 + Math.sin(time * 2.4 + index * 2) * 0.16;
      }
    }
    this.markers.update(dt);

    const { step } = state;
    if (step.action === 'done' && step.path.length > 1 && !this.reduced) {
      // Someone runs the route once it is found.
      this.runner = (this.runner + dt * 15) % (step.path.length + 8);
      const index = Math.min(step.path.length - 1, Math.floor(this.runner));
      const [row, col] = step.path[index].split('-').map(Number);
      const runner = this.orbs.item('runner', (fresh) =>
        fresh.at(this.x(col), 1.5, this.z(row)).size(0).paint(this.tones.pivot),
      );
      if (index === 0) runner.at(this.x(col), 1.5, this.z(row)).snap();
      runner.at(this.x(col), 1.5, this.z(row)).size(0.72).paint(this.tones.pivot, 0.6);
      moving = true;
    }
    if (this.orbs.update(dt)) moving = true;

    const { labels } = this;
    labels.begin();
    for (const row of state.grid.cells)
      for (const cell of row) {
        if (cell.weight <= 1 || cell.wall) continue;
        const item = this.tiles.items.get(`${cell.row}-${cell.col}`);
        if (!item) continue;
        labels.add({
          text: String(cell.weight),
          x: item.x,
          y: item.y + item.h / 2 + 0.03,
          z: item.z,
          size: Math.min(0.95, item.w),
          color: this.ink,
          alpha: 0.7,
        });
      }
    const cell = this.over ?? state.cursor;
    if (cell) {
      const item = this.tiles.items.get(`${cell.row}-${cell.col}`);
      if (item)
        labels.add({
          text: '+',
          x: item.x,
          y: item.y + item.h / 2 + 0.06,
          z: item.z,
          size: 1.3,
          color: this.tones.compare,
        });
    }
    labels.end();
    return moving;
  }

  private cellAt(ray: Ray) {
    if (!this.state) return null;
    const point = ray.intersectPlane(GROUND, new Vector3());
    if (!point) return null;
    const { rows, cols } = this.state.grid;
    const col = Math.round(point.x + (cols - 1) / 2);
    const row = Math.round(point.z + (rows - 1) / 2);
    return row >= 0 && row < rows && col >= 0 && col < cols ? { row, col } : null;
  }

  hover(ray: Ray | null) {
    this.over = ray && this.cellAt(ray);
    return this.over ? 'crosshair' : null;
  }

  press(ray: Ray) {
    const cell = this.cellAt(ray);
    if (!cell) return false;
    this.last = `${cell.row}-${cell.col}`;
    this.state?.onPaint(cell.row, cell.col, true);
    return true;
  }

  drag(ray: Ray) {
    const cell = this.cellAt(ray);
    if (!cell || this.last === `${cell.row}-${cell.col}`) return;
    this.last = `${cell.row}-${cell.col}`;
    this.over = cell;
    this.state?.onPaint(cell.row, cell.col, false);
  }

  leave() {
    this.tiles.clear();
    this.markers.clear();
    this.orbs.clear();
    if (this.state)
      this.state = { ...this.state, step: { ...this.state.step, action: 'init' }, cursor: null };
    this.over = null;
  }

  dispose() {
    this.tiles.dispose();
    this.markers.dispose();
    this.orbs.dispose();
    this.labels.dispose();
  }
}
