import { Color, Group, Vector3, type Ray } from 'three';
import { Batch, DARK_LABEL, Labels } from '../batch';
import type { RoomPalette, Tone } from '../palette';
import { Spring } from '../spring';
import type { StageStates } from '../states';
import { Tubes } from '../tubes';
import type { Pose, StageTools, World } from '../world';
import { createTurnstile } from './turnstileModel';

type State = StageStates['state-machine'];

const STATES = [
  { key: 'Locked', x: -7.2, z: 2.6 },
  { key: 'Unlocked', x: 8.4, z: 2.6 },
] as const;
const ARC = 14;

export class TurnstileWorld implements World<State> {
  readonly group = new Group();
  readonly sign = { z: -8, height: 11.5, maxWidth: 31 };
  private readonly model;
  private readonly pads: Batch;
  private readonly coins: Batch;
  private readonly walker: Batch;
  private readonly tubes: Tubes;
  private readonly floorText: Labels;
  private state?: State;
  private readonly tones = {} as Record<Tone, Color>;
  private readonly ink = new Color();
  private readonly plate = new Color();
  private readonly turn = new Spring(0, 5.4, 0.62);
  private readonly shake = new Spring(0, 24, 0.16);
  private readonly grow = new Spring(0, 6, 0.62);
  private readonly lit = new Color();
  private readonly walk = { time: 9, id: 0 };
  private readonly pulses = { coin: 9, push: 9 };
  private readonly dropped: { key: string; age: number }[] = [];
  private events = 0;
  private left = false;
  private readonly reduced: boolean;

  constructor({ kit, atlas, reduced }: StageTools) {
    this.reduced = reduced;
    this.model = createTurnstile(kit);
    this.pads = new Batch(kit, {
      shape: 'disc',
      capacity: 4,
      pool: true,
      frequency: 8,
      damping: 0.6,
    });
    this.coins = new Batch(kit, {
      shape: 'disc',
      capacity: 16,
      pool: true,
      frequency: 10,
      damping: 0.8,
    });
    this.walker = new Batch(kit, { shape: 'orb', capacity: 8, frequency: 9, damping: 0.75 });
    this.tubes = new Tubes(kit, 96);
    this.floorText = new Labels(kit, atlas, 16, true);
    this.group.add(
      this.model.object,
      this.pads.group,
      this.coins.group,
      this.walker.group,
      this.tubes.mesh,
      this.floorText.mesh,
    );
    this.model.object.position.set(-0.6, 0, -0.6);
    this.model.object.scale.setScalar(0.001);
    this.grow.target = 1;
  }

  get cast() {
    return this.pads;
  }

  pose(): Pose {
    return { target: [0.6, 3.1, 0.8], azimuth: 0.42, elevation: 0.3, width: 22, height: 11.6 };
  }

  paint(palette: RoomPalette, dark: boolean) {
    for (const [tone, value] of Object.entries(palette.tones))
      this.tones[tone as Tone] = new Color(value);
    this.ink.set(palette.ink);
    this.plate.set(palette.plate);
    this.model.paint.color.set(palette.accent);
    this.model.paint.emissive.set(palette.accent).multiplyScalar(dark ? 0.12 : 0);
    this.model.dark.color.set(palette.plate);
  }

  set(state: State) {
    const opening = !this.state;
    this.state = state;
    const { step, turns } = state;
    const events = step.history.length;
    const locked = step.currentState === 'Locked';

    for (const [index, pad] of STATES.entries()) {
      const on = (pad.key === 'Locked') === locked;
      this.pads
        .item(pad.key, (fresh) => {
          fresh.at(pad.x, 0.1, pad.z).size(0.02).paint(this.plate);
          fresh.delay = 0.35 + index * 0.15;
        })
        .at(pad.x, on ? 0.34 : 0.14, pad.z)
        .size(on ? 4.5 : 3.7, on ? 0.68 : 0.28, on ? 4.5 : 3.7)
        .paint(on ? this.tones[locked ? 'compare' : 'done'] : this.plate, on ? 0.6 : 0);
    }
    this.lit.copy(this.tones[locked ? 'compare' : 'done']);
    this.turn.target = (turns * Math.PI * 2) / 3;

    if (!opening && events > this.events && step.input) {
      if (step.input === 'coin') {
        this.pulses.coin = step.transition?.changed ? 0 : 9;
        const key = `coin:${events}`;
        const coin = this.coins.item(key, (fresh) =>
          fresh.at(4.5, 12, 6).size(1.5, 0.17, 1.5).turn(-6, 0, 4).paint(this.tones.active, 0.4),
        );
        coin
          .at(-0.6, 7.6, -0.2)
          .size(1.35, 0.16, 1.35)
          .turn(Math.PI / 2, 0, 0);
        this.dropped.push({ key, age: 0 });
      } else if (step.transition?.changed) {
        this.pulses.push = 0;
        this.walk.time = 0;
        this.walk.id++;
      } else this.shake.velocity = 9;
    }
    if (events === 0) this.turn.snap();
    this.events = events;
  }

  update(dt: number) {
    const { model, floorText } = this;
    if (!this.state) return false;
    let moving = this.pads.update(dt);
    if (this.turn.update(dt)) moving = true;
    if (this.shake.update(dt)) moving = true;
    if (this.grow.update(dt)) moving = true;
    model.object.scale.setScalar(Math.max(0.001, this.grow.value));
    model.rotor.rotation.y = -this.turn.value + Math.PI + this.shake.value * 0.32;
    model.lamp.color.lerp(this.lit, 0.2);
    model.lamp.emissive.copy(model.lamp.color);
    if (
      Math.abs(model.lamp.color.r - this.lit.r) + Math.abs(model.lamp.color.g - this.lit.g) >
      0.01
    )
      moving = true;

    for (let i = this.dropped.length - 1; i >= 0; i--) {
      const drop = this.dropped[i];
      const item = this.coins.items.get(drop.key);
      const before = drop.age;
      drop.age += dt;
      moving = true;
      if (!item || drop.age > 1.6) {
        this.dropped.splice(i, 1);
        this.coins.keep(new Set(this.dropped.map(({ key }) => key)));
      } else if (before < 0.5 && drop.age >= 0.5) item.at(-0.6, 5.1, -0.25);
    }
    if (this.coins.update(dt)) moving = true;

    if (this.walk.time < 2.4) {
      this.walk.time += dt;
      moving = true;
      const t = this.walk.time;
      const z = 7.5 - t * 6.4;
      const orb = this.walker.item(`walker:${this.walk.id}`, (fresh) =>
        fresh.at(2.9, 1.05, 8).size(0).paint(this.tones.pivot, 0.2),
      );
      orb.at(2.9, 1.05 + Math.abs(Math.sin(t * 7)) * 0.55, z).size(t > 2 ? 0 : 1.9);
    } else this.walker.clear();
    if (this.walker.update(dt)) moving = true;

    if (this.drawLinks(dt)) moving = true;
    floorText.begin();
    for (const pad of STATES) {
      const item = this.pads.items.get(pad.key);
      if (!item) continue;
      const on = this.state.step.currentState === pad.key;
      floorText.add({
        text: pad.key,
        x: item.x,
        y: item.y + item.h / 2 + 0.03,
        z: item.z,
        size: item.w * 0.94,
        color: on ? DARK_LABEL : this.pale(),
        alpha: item.leaving ? 0 : 1,
      });
    }
    floorText.add({
      text: 'push',
      x: 0.6,
      y: 0.03,
      z: 7.7,
      size: 2.3,
      color: this.ink,
      alpha: this.left ? 0 : 0.9,
    });
    floorText.end();
    return moving;
  }

  private readonly white = new Color('#ffffff');
  private pale() {
    return this.white;
  }

  /** Two transitions drawn as arcs: coin over the top, push along the floor. */
  private drawLinks(dt: number) {
    const { tubes, pulses } = this;
    const a = new Vector3();
    const b = new Vector3();
    let moving = false;
    tubes.begin();
    for (const input of ['coin', 'push'] as const) {
      pulses[input] += dt;
      const age = pulses[input];
      const live = age < 1.5;
      if (live) moving = !this.reduced || moving;
      const over = input === 'coin';
      const point = (t: number, out: Vector3) => {
        const x = STATES[0].x + 1.4 + (STATES[1].x - STATES[0].x - 2.8) * t;
        const bow = Math.sin(t * Math.PI);
        return over
          ? out.set(x, 0.5 + bow * 8.6, 2.2 - bow * 2.2)
          : out.set(x, 0.16, 3.4 + bow * 3.1);
      };
      for (let i = 0; i < ARC; i++) {
        const t = i / ARC;
        const along = over ? t : 1 - t;
        const near = live ? Math.exp(-(((age / 0.9 - along) * 5) ** 2)) : 0;
        tubes.add({
          from: point(t + 0.012, a),
          to: point((i + 0.72) / ARC, b),
          radius: 0.09 + near * 0.13,
          color: near > 0.15 ? this.tones[over ? 'active' : 'pivot'] : this.plate,
          flow: near,
          grow: Math.min(1, Math.max(0, this.grow.value)),
        });
      }
    }
    tubes.end();
    return moving;
  }

  private targetAt(ray: Ray) {
    // Upper body takes coins, the arms take a push.
    const point = new Vector3();
    const hits = (x: number, y: number, z: number, radius: number) =>
      ray.closestPointToPoint(point.set(x, y, z), new Vector3()).distanceTo(point) < radius;
    if (hits(2.6, 3.6, 0.3, 1.9)) return 'push' as const;
    if (hits(-0.6, 5.2, -0.4, 1.9) || hits(-0.6, 2.6, 0, 1.7)) return 'coin' as const;
    return null;
  }

  hover(ray: Ray | null) {
    return ray && this.targetAt(ray) ? 'pointer' : null;
  }

  press(ray: Ray) {
    const input = this.targetAt(ray);
    if (!input) return false;
    this.state?.onInput(input);
    return true;
  }

  leave() {
    this.left = true;
    this.pads.clear();
    this.coins.clear();
    this.walker.clear();
    this.grow.target = 0;
    this.grow.frequency = 11;
    this.grow.damping = 1;
  }

  dispose() {
    this.model.dispose();
    this.pads.dispose();
    this.coins.dispose();
    this.walker.dispose();
    this.tubes.dispose();
    this.floorText.dispose();
  }
}
