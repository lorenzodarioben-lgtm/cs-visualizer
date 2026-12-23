/** Exact damped spring. Stable at any frame time, so slow devices never explode. */
export type SpringStep = {
  decay: number;
  cos: number;
  sin: number;
  damp: number;
  wd: number;
  w: number;
};

export function springStep(frequency: number, damping: number, dt: number): SpringStep {
  const zeta = Math.min(0.999, damping);
  const wd = frequency * Math.sqrt(1 - zeta * zeta);
  return {
    decay: Math.exp(-zeta * frequency * dt),
    cos: Math.cos(wd * dt),
    sin: Math.sin(wd * dt),
    damp: zeta * frequency,
    wd,
    w: frequency,
  };
}

/** Advances value[i] / velocity[i] towards target. */
export function advance(
  value: Float32Array,
  velocity: Float32Array,
  index: number,
  target: number,
  s: SpringStep,
): void {
  const d = value[index] - target;
  const v = velocity[index];
  value[index] = target + s.decay * (d * s.cos + ((v + s.damp * d) / s.wd) * s.sin);
  velocity[index] = s.decay * (v * s.cos - ((v * s.damp + s.w * s.w * d) / s.wd) * s.sin);
}

export class Spring {
  value: number;
  velocity = 0;
  target: number;
  frequency: number;
  damping: number;

  constructor(value: number, frequency = 8, damping = 1) {
    this.value = value;
    this.target = value;
    this.frequency = frequency;
    this.damping = damping;
  }

  snap(value = this.target) {
    this.value = value;
    this.target = value;
    this.velocity = 0;
  }

  update(dt: number): boolean {
    const s = springStep(this.frequency, this.damping, dt);
    const d = this.value - this.target;
    const v = this.velocity;
    this.value = this.target + s.decay * (d * s.cos + ((v + s.damp * d) / s.wd) * s.sin);
    this.velocity = s.decay * (v * s.cos - ((v * s.damp + s.w * s.w * d) / s.wd) * s.sin);
    const moving = Math.abs(this.value - this.target) > 1e-4 || Math.abs(this.velocity) > 1e-4;
    if (!moving) this.snap();
    return moving;
  }
}
