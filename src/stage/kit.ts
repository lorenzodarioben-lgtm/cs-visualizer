import {
  AdditiveBlending,
  BoxGeometry,
  CanvasTexture,
  CustomBlending,
  OneFactor,
  OneMinusSrcAlphaFactor,
  SrcAlphaFactor,
  ZeroFactor,
  Color,
  ConeGeometry,
  CylinderGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshDepthMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  RGBADepthPacking,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  type BufferGeometry,
  type Material,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export type Shape = 'block' | 'orb' | 'ring' | 'disc' | 'cone' | 'tube';

export const BACKDROP = /* glsl */ `
  uniform vec3 uBg;
  uniform vec3 uGlow;
  uniform vec3 uBgPrev;
  uniform vec3 uGlowPrev;
  uniform vec2 uResolution;
  uniform vec3 uBand;
  uniform vec2 uCentre;
  uniform vec2 uWipeFrom;
  uniform float uWipe;
  uniform float uTime;
  float wobble(float a) {
    return sin(a * 3.0 + uTime * 1.7) * 0.5 + sin(a * 7.0 - uTime * 2.3) * 0.3 + sin(a * 13.0) * 0.2;
  }
  // Whatever belongs to the old room, the accent band or the new room, depending on where the wipe is.
  vec3 flood(vec3 last, vec3 band, vec3 next) {
    if (uWipe >= 1.0) return next;
    vec2 uv = gl_FragCoord.xy / uResolution;
    float aspect = uResolution.x / uResolution.y;
    vec2 q = (uv - uWipeFrom) * vec2(aspect, 1.0);
    float radius = uWipe * (aspect + 1.0) * 1.08;
    float reach = length(q);
    float ripple = wobble(atan(q.y, q.x)) * smoothstep(0.0, 0.3, radius);
    float edge = radius + ripple * 0.05;
    // The band runs ahead of the new colour and thins out as it goes.
    float trail = edge - (0.05 + ripple * 0.03) * smoothstep(0.0, 0.25, uWipe) * (1.0 - uWipe) * 3.2;
    vec3 within = mix(next, band, smoothstep(trail - 0.002, trail + 0.002, reach));
    return mix(within, last, smoothstep(edge - 0.002, edge + 0.002, reach));
  }
  // The room colour. Reflections fade back into exactly this value.
  vec3 backdrop() {
    vec2 uv = gl_FragCoord.xy / uResolution;
    vec2 p = (uv - uCentre) * vec2(min(uResolution.x / uResolution.y, 1.6) / 1.6, 1.0);
    float light = 1.0 - smoothstep(0.0, 0.78, length(p));
    light *= light;
    return flood(mix(uBgPrev, uGlowPrev, light), uBand, mix(uBg, uGlow, light));
  }
`;

const STRETCH_PARS = /* glsl */ `
  #include <common>
  attribute vec3 aSize;
  attribute vec2 aGlow;
  varying vec2 vGlow;
  varying vec3 vPlace;
`;

/**
 * The lacquer. Instead of sampling a blurred environment map, every surface reflects four soft boxes
 * worked out from the reflection angle: sharp enough to look glossy, and a fraction of the cost.
 */
const LACQUER = /* glsl */ `
  uniform float uEmission;
  uniform float uAmbientGlow;
  uniform float uGloss;
  varying vec2 vGlow;
  varying vec3 vPlace;
  float panel(vec2 at, vec2 middle, vec2 size) {
    vec2 d = abs(at - middle) - size;
    return smoothstep(0.1, -0.1, max(d.x, d.y));
  }
  float studio(vec3 r) {
    float light = 0.0;
    if (r.y > 0.05) light += panel(r.xz / r.y, vec2(0.0, 0.22), vec2(0.55, 0.36));
    if (r.x < -0.05) light += 0.6 * panel(r.yz / -r.x, vec2(0.36, 0.2), vec2(0.5, 0.12));
    if (r.x > 0.05) light += 0.45 * panel(r.yz / r.x, vec2(0.3, -0.1), vec2(0.5, 0.12));
    if (r.z > 0.05) light += 0.35 * panel(r.xy / r.z, vec2(0.0, 0.26), vec2(0.5, 0.05));
    return light;
  }
`;

const STRETCH = /* glsl */ `
  #include <begin_vertex>
  // Grow a unit block from its middle, so the rounded corners keep their radius.
  transformed += sign(position) * (aSize - 1.0) * 0.5;
`;

export type StageUniforms = ReturnType<typeof createUniforms>;

function createUniforms() {
  return {
    uBand: { value: new Color() },
    uSign: { value: new Color() },
    uSignPrev: { value: new Color() },
    uBg: { value: new Color() },
    uGlow: { value: new Color() },
    uBgPrev: { value: new Color() },
    uGlowPrev: { value: new Color() },
    uResolution: { value: new Vector2(1, 1) },
    uCentre: { value: new Vector2(0.5, 0.5) },
    uWipeFrom: { value: new Vector2(0.5, 0.5) },
    uWipe: { value: 1 },
    uTime: { value: 0 },
    /** How strongly an active piece lights its own edges. It only ever adds its own colour. */
    uEmission: { value: 0.3 },
    uGloss: { value: 1 },
    uAmbientGlow: { value: 0 },
    uReflection: { value: 0.2 },
  };
}

/** Geometry, materials and textures shared by every room, so switching never recompiles shaders. */
export class Kit {
  readonly uniforms = createUniforms();
  readonly geometry: Record<Shape, BufferGeometry>;
  /** Cheaper blocks: `chip` for crowds of tiny ones, `slab` for reflections. */
  readonly chip = new RoundedBoxGeometry(1, 1, 1, 1, 0.09);
  readonly slab = new BoxGeometry(1, 1, 1);
  readonly plane = new PlaneGeometry(1, 1);
  private readonly materials: Material[] = [];
  private readonly props = new Map<string, MeshLambertMaterial>();
  readonly solid: Material;
  readonly solidMirror: Material;
  readonly stretch: Material;
  readonly stretchMirror: Material;
  readonly solidDepth: Material;
  readonly stretchDepth: Material;
  readonly pool: ShaderMaterial;
  readonly tube: ShaderMaterial;
  readonly tubeMirror: ShaderMaterial;

  constructor() {
    this.geometry = {
      block: new RoundedBoxGeometry(1, 1, 1, 2, 0.11),
      orb: new SphereGeometry(0.5, 40, 28),
      ring: new TorusGeometry(0.5, 0.045, 12, 64).rotateX(Math.PI / 2),
      disc: new CylinderGeometry(0.5, 0.5, 1, 56),
      cone: new ConeGeometry(0.5, 1, 28),
      tube: new CylinderGeometry(0.5, 0.5, 1, 14, 1, true),
    };
    this.solid = this.lacquer(false, false);
    this.solidMirror = this.lacquer(false, true);
    this.stretch = this.lacquer(true, false);
    this.stretchMirror = this.lacquer(true, true);
    this.solidDepth = this.own(new MeshDepthMaterial({ depthPacking: RGBADepthPacking }));
    this.stretchDepth = this.own(new MeshDepthMaterial({ depthPacking: RGBADepthPacking }));
    this.stretchDepth.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 aSize;')
        .replace('#include <begin_vertex>', STRETCH);
    };
    this.tube = this.pipe(false);
    this.tubeMirror = this.pipe(true);
    this.pool = this.own(
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: { uEmission: this.uniforms.uEmission },
        vertexShader: /* glsl */ `
          attribute float aPower;
          varying vec2 vUv;
          varying vec3 vTint;
          void main() {
            vUv = uv * 2.0 - 1.0;
            vTint = instanceColor * aPower;
            gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uEmission;
          varying vec2 vUv;
          varying vec3 vTint;
          void main() {
            float d = max(0.0, 1.0 - length(vUv));
            gl_FragColor = vec4(vTint * d * d * uEmission * 0.5, 1.0);
          }
        `,
      }),
    );
  }

  own<T extends Material>(material: T): T {
    this.materials.push(material);
    return material;
  }

  /** Lacquer or chrome for one-off models. Kept by name, so leaving a room never drops a shader. */
  prop(name: string, metal = false): MeshLambertMaterial {
    const known = this.props.get(name);
    if (known) return known;
    const material = this.own(new MeshLambertMaterial());
    material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec2 vGlow;\nvarying vec3 vPlace;',
        )
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvGlow = vec2(0.0);\nvPlace = position;',
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${BACKDROP}\n${LACQUER}`)
        .replace(
          '#include <opaque_fragment>',
          `
           vec3 facing = normalize(vNormal);
           vec3 eye = normalize(vViewPosition);
           float rim = 1.0 - max(0.0, dot(facing, eye));
           vec3 bounce = inverseTransformDirection(reflect(-eye, facing), viewMatrix);
           float shine = studio(bounce);
           ${
             metal
               ? 'outgoingLight = diffuseColor.rgb * (mix(uBg, uGlow, bounce.y * 0.5 + 0.5) * 0.75 + (0.1 + shine * 0.62) * uGloss);'
               : `outgoingLight += diffuseColor.rgb * uAmbientGlow * (0.5 + rim * rim * 1.5);
           outgoingLight += shine * (0.05 + 0.4 * pow(rim, 4.0)) * uGloss;`
           }
           #include <opaque_fragment>`,
        );
    };
    material.customProgramCacheKey = () => `prop-${metal}`;
    this.props.set(name, material);
    return material;
  }

  /** Links between pieces. Pulses run along the live ones. */
  private pipe(mirror: boolean) {
    return this.own(
      new ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: /* glsl */ `
          attribute vec2 aFlow;
          varying float vAlong;
          varying float vFlow;
          varying vec3 vNormalView;
          varying vec3 vTint;
          varying float vHeight;
          void main() {
            vAlong = uv.y;
            vFlow = aFlow.x;
            vTint = instanceColor;
            mat4 m = modelViewMatrix * instanceMatrix;
            vNormalView = normalize(mat3(m) * (normal / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), 1.0, dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz))));
            vHeight = (modelMatrix * instanceMatrix * vec4(position, 1.0)).y;
            gl_Position = projectionMatrix * m * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          ${BACKDROP}
          uniform float uReflection;
          varying float vAlong;
          varying float vFlow;
          varying vec3 vNormalView;
          varying vec3 vTint;
          varying float vHeight;
          void main() {
            vec3 n = normalize(vNormalView);
            float shade = 0.6 + 0.4 * max(0.0, dot(n, normalize(vec3(0.3, 0.9, 0.5))));
            float shine = pow(max(0.0, dot(n, normalize(vec3(0.2, 0.7, 0.75)))), 30.0) * 0.22;
            // A solid dash with a soft tail, not a flare: the link dims so the dash can be seen.
            float gap = fract(uTime * 1.1 - vAlong);
            float dash = smoothstep(0.0, 0.05, gap) * exp(-gap * 4.0);
            float run = mix(1.0, 0.55 + dash * 0.75, vFlow);
            vec3 color = vTint * shade * run + shine;
            ${mirror ? 'color = mix(backdrop(), color, uReflection * exp(min(vHeight, 0.0) * 0.55));' : ''}
            gl_FragColor = vec4(color, ${mirror ? '1.0' : '1.0 - vFlow * dash * 0.7'});
          }
        `,
      }),
    );
  }

  private lacquer(stretch: boolean, mirror: boolean) {
    const material = this.own(new MeshLambertMaterial());
    material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', STRETCH_PARS)
        .replace(
          '#include <begin_vertex>',
          `${stretch ? STRETCH : '#include <begin_vertex>'}
           vGlow = aGlow;`,
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
           vPlace = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           ${BACKDROP}
           uniform float uReflection;
           ${LACQUER}`,
        )
        .replace(
          '#include <opaque_fragment>',
          `
           vec3 facing = normalize(vNormal);
           vec3 eye = normalize(vViewPosition);
           float rim = 1.0 - max(0.0, dot(facing, eye));
           float busy = min(vGlow.x, 1.4);
           outgoingLight += vColor.rgb * uAmbientGlow * (0.5 + rim * rim * 1.5);
           outgoingLight += vColor.rgb * busy * uEmission * (0.6 + rim * 1.2);
           ${
             mirror
               ? ''
               : `float fresnel = 0.05 + 0.4 * pow(rim, 4.0);
           vec3 bounce = inverseTransformDirection(reflect(-eye, facing), viewMatrix);
           outgoingLight += studio(bounce) * fresnel * uGloss;
           // Active pieces carry a glint that travels across them. Movement marks them, not brightness.
           float sweep = fract(dot(vPlace, vec3(0.07, 0.13, 0.05)) - uTime * 0.6);
           float glint = smoothstep(0.0, 0.1, sweep) * smoothstep(0.26, 0.1, sweep);
           outgoingLight = mix(outgoingLight, outgoingLight * 1.18 + 0.05, glint * min(busy, 1.0));`
           }
           #include <opaque_fragment>
           ${
             mirror
               ? 'gl_FragColor.rgb = mix(backdrop(), gl_FragColor.rgb, uReflection * exp(min(vPlace.y, 0.0) * 0.55));'
               : `gl_FragColor.rgb = mix(gl_FragColor.rgb, backdrop(), vGlow.y);
           // Read by the halo: how much of this piece's light spreads.
           gl_FragColor.a = 1.0 - min(busy + uAmbientGlow + 0.04, 1.0) * (1.0 - vGlow.y);`
           }`,
        );
    };
    material.customProgramCacheKey = () => `lacquer-${stretch}-${mirror}`;
    return material;
  }

  dispose() {
    for (const geometry of Object.values(this.geometry)) geometry.dispose();
    this.plane.dispose();
    this.chip.dispose();
    this.slab.dispose();
    for (const material of this.materials) material.dispose();
  }
}

export const DISPLAY_FONT = '"Anybody Variable"';
export const MONO_FONT = '"Martian Mono Variable"';

type WideContext = CanvasRenderingContext2D & { fontStretch?: string; letterSpacing?: string };

/** A sheet of short strings drawn once and sampled per instance. */
export class LabelAtlas {
  readonly texture: CanvasTexture;
  readonly columns = 16;
  readonly rows = 16;
  private readonly context: WideContext;
  private readonly cells = new Map<string, number>();
  private readonly materials: ShaderMaterial[] = [];
  private readonly cell = 128;

  constructor() {
    const canvas = document.createElement('canvas');
    canvas.width = this.cell * this.columns;
    canvas.height = this.cell * this.rows;
    this.context = canvas.getContext('2d')!;
    this.texture = new CanvasTexture(canvas);
    this.texture.minFilter = LinearMipmapLinearFilter;
    this.texture.magFilter = LinearFilter;
    this.texture.anisotropy = 8;
  }

  index(text: string): number {
    const known = this.cells.get(text);
    if (known !== undefined) return known;
    const slot = this.cells.size % (this.columns * this.rows);
    if (this.cells.size >= this.columns * this.rows) {
      for (const [key, value] of this.cells) if (value === slot) this.cells.delete(key);
    }
    this.cells.set(text, slot);
    const { context, cell } = this;
    const x = (slot % this.columns) * cell;
    const y = Math.floor(slot / this.columns) * cell;
    context.clearRect(x, y, cell, cell);
    context.fillStyle = '#fff';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    const size = text.length > 6 ? 24 : text.length > 4 ? 34 : text.length > 2 ? 52 : 74;
    context.font = `800 ${size}px ${DISPLAY_FONT}, system-ui, sans-serif`;
    if ('fontStretch' in context) context.fontStretch = 'expanded';
    context.fillText(text, x + cell / 2, y + cell / 2 + size * 0.05, cell - 8);
    this.texture.needsUpdate = true;
    return slot;
  }

  /** One material per kind of lettering, kept for good so its shader is only ever compiled once. */
  material(flat: boolean): ShaderMaterial {
    const kind = flat ? 1 : 0;
    const known = this.materials[kind];
    if (known) return known;
    const made = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      // Leaves the glow mask in the alpha channel as it was: a number belongs to the piece under it.
      blending: CustomBlending,
      blendSrc: SrcAlphaFactor,
      blendDst: OneMinusSrcAlphaFactor,
      blendSrcAlpha: ZeroFactor,
      blendDstAlpha: OneFactor,
      uniforms: { uAtlas: { value: this.texture } },
      vertexShader: /* glsl */ `
        attribute vec4 aPlace;
        attribute vec2 aCell;
        attribute vec4 aTint;
        varying vec2 vUv;
        varying vec4 vTint;
        void main() {
          vUv = (aCell + vec2(uv.x, 1.0 - uv.y)) / ${this.columns}.0;
          vUv.y = 1.0 - vUv.y;
          vTint = aTint;
          ${
            flat
              ? 'vec4 view = modelViewMatrix * vec4(aPlace.xyz + vec3(position.x, 0.0, -position.y) * aPlace.w, 1.0);'
              : 'vec4 view = modelViewMatrix * vec4(aPlace.xyz, 1.0); view.xy += position.xy * aPlace.w;'
          }
          gl_Position = projectionMatrix * view;
          ${
            flat
              ? ''
              : `// Sit a little nearer than drawn, so the face a label names never cuts into it.
          vec4 near = projectionMatrix * vec4(view.xy, view.z + aPlace.w * 0.5, 1.0);
          gl_Position.z = near.z / near.w * gl_Position.w;`
          }
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uAtlas;
        varying vec2 vUv;
        varying vec4 vTint;
        void main() {
          float a = texture2D(uAtlas, vUv).a * vTint.a;
          if (a < 0.02) discard;
          gl_FragColor = vec4(vTint.rgb, a);
        }
      `,
    });
    this.materials[kind] = made;
    return made;
  }

  /** Draws every string the rooms are known to use, so the sheet is not uploaded again mid-animation. */
  prepare() {
    for (let n = 0; n <= 100; n++) this.index(String(n));
    for (let n = 0; n < 14; n++) this.index(String.fromCharCode(65 + n));
    for (const word of [
      'Queue',
      'Stack',
      'Head',
      'Tail',
      'null',
      'push',
      'Locked',
      'Unlocked',
      '+',
    ])
      this.index(word);
    for (const name of ['Bubble', 'Selection', 'Insertion', 'Merge', 'Quick']) {
      this.index(name);
      for (let place = 1; place <= 5; place++) this.index(`${place}. ${name}`);
    }
  }

  dispose() {
    this.texture.dispose();
    for (const material of this.materials) material?.dispose();
  }
}

const SIGN_HEIGHT = 200;
const SIGN_SCALE = SIGN_HEIGHT / 320;
const CUTS = [
  'extra-expanded',
  'expanded',
  'normal',
  'condensed',
  'extra-condensed',
  'ultra-condensed',
] as const;

/** Wall lettering in the widest cut of the display face that still fits `maxAspect`. */
export function drawSign(
  text: string,
  maxAspect: number,
): { texture: CanvasTexture; aspect: number } {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d')! as WideContext;
  const size = 420 * SIGN_SCALE;
  let cut: (typeof CUTS)[number] = CUTS[0];
  const apply = () => {
    context.font = `900 ${size}px ${DISPLAY_FONT}, system-ui, sans-serif`;
    if ('fontStretch' in context) context.fontStretch = cut;
    context.textBaseline = 'alphabetic';
  };
  let width = 0;
  for (cut of CUTS) {
    apply();
    width = Math.ceil(context.measureText(text).width) + 16;
    if (width / SIGN_HEIGHT <= maxAspect) break;
  }
  canvas.width = Math.min(2048, width);
  canvas.height = SIGN_HEIGHT;
  apply();
  context.fillStyle = '#fff';
  context.setTransform(canvas.width / width, 0, 0, 1, 0, 0);
  context.fillText(text, 8, 306 * SIGN_SCALE);
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 8;
  return { texture, aspect: width / canvas.height };
}
