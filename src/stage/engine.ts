import {
  Color,
  DoubleSide,
  DirectionalLight,
  Group,
  HalfFloatType,
  HemisphereLight,
  Mesh,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  Scene,
  InstancedBufferAttribute,
  InstancedMesh,
  OrthographicCamera,
  ShaderMaterial,
  ShadowMaterial,
  Vector2,
  WebGLRenderer,
  WebGLRenderTarget,
  type Material,
} from 'three';
import { VISUALIZER_ORDER } from '../features/order';
import type { Theme } from '../lib/theme/useTheme';
import { Halo } from './halo';
import { BACKDROP, DISPLAY_FONT, drawSign, Kit, LabelAtlas } from './kit';
import { ROOMS, type RoomKey, type RoomPalette } from './palette';
import { Spring } from './spring';
import type { Pose, World } from './world';
import { createWorld } from './worlds';

export type Insets = { top: number; right: number; bottom: number; left: number };

const FOV = 30;
const TAN = Math.tan((FOV * Math.PI) / 360);

/** Tone curve, vignette, lens split during a room change, and dither. */
const FINISH = {
  uniforms: {
    tDiffuse: { value: null as WebGLRenderTarget['texture'] | null },
    tHalo: { value: null as WebGLRenderTarget['texture'] | null },
    uHalo: { value: 0 },
    /** Share of the buffer that was drawn into. Lower on slow devices. */
    uShare: { value: 1 },
    uSplit: { value: 0 },
    uVignette: { value: 0.1 },
    uSeed: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform sampler2D tHalo;
    uniform float uHalo;
    uniform float uShare;
    uniform float uSplit;
    uniform float uVignette;
    uniform float uSeed;
    varying vec2 vUv;
    vec3 pick(vec2 at) {
      return texture2D(tDiffuse, clamp(at, 0.001, 0.999) * uShare).rgb;
    }
    // Rolls the brightest colours off while keeping their hue, so nothing ever burns out to white.
    vec3 shoulder(vec3 c) {
      float peak = max(c.r, max(c.g, c.b));
      if (peak < 0.72) return c;
      return c * (0.72 + 0.24 * (1.0 - exp((0.72 - peak) / 0.24))) / peak;
    }
    float grain(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233)) + uSeed) * 43758.5453);
    }
    void main() {
      vec2 away = vUv - 0.5;
      vec3 c;
      if (uSplit > 0.001) {
        vec2 shift = away * uSplit * 0.028;
        c = vec3(
          pick(vUv - shift).r,
          pick(vUv).g,
          pick(vUv + shift).b
        );
      } else c = pick(vUv);
      // The light surrounds a piece. Its own face stays clear, so the number on it is easy to read.
      vec4 halo = texture2D(tHalo, vUv);
      c += halo.rgb * uHalo * (1.0 - 0.9 * smoothstep(0.55, 0.98, halo.a));
      c *= 1.0 - uVignette * smoothstep(0.35, 0.95, length(away) * 1.25);
      c = shoulder(max(c, 0.0));
      c = mix(12.92 * c, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
      c += (grain(gl_FragCoord.xy) - 0.5) / 180.0;
      gl_FragColor = vec4(c, 1.0);
    }
  `,
};

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** The first accent with some colour in it. A white band across the screen would be a flash. */
function bandOf({ accent, tones }: RoomPalette) {
  const tint = new Color();
  for (const option of [accent, tones.compare, tones.done]) {
    tint.set(option);
    if (Math.min(tint.r, tint.g, tint.b) < 0.4) break;
  }
  return tint;
}

type Sign = { mesh: Mesh<PlaneGeometry, ShaderMaterial>; rise: Spring; leaving: boolean };

export class Engine {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FOV, 1, 1, 400);
  private readonly buffer = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4 });
  private readonly halo = new Halo();
  private readonly finish = new ShaderMaterial({ ...FINISH, depthTest: false, depthWrite: false });
  private readonly screen = new Scene();
  private readonly flatCamera = new OrthographicCamera();
  private readonly kit = new Kit();
  private readonly atlas = new LabelAtlas();
  private readonly key = new DirectionalLight('#ffffff', 2.4);
  private readonly rim = new DirectionalLight('#ffffff', 1.1);
  private readonly fill = new HemisphereLight('#ffffff', '#ffffff', 0.5);
  private readonly floor: Mesh<PlaneGeometry, ShadowMaterial>;
  private readonly backdrop: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly signs = new Group();
  private readonly signList: Sign[] = [];
  private readonly observer: ResizeObserver;
  private readonly raycaster = new Raycaster();
  private readonly pointer = new Vector2();
  private readonly canvas: HTMLCanvasElement;
  private readonly reduced: boolean;

  private world: World | null = null;
  private readonly departing: { world: World; time: number }[] = [];
  private room: RoomKey = 'home';
  /** Whose colours the room wears. The home page borrows each chapter's. */
  private skin: RoomKey = 'home';
  private theme: Theme = 'light';
  private signText = '';
  private insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

  private readonly rig = {
    azimuth: new Spring(0, 5),
    elevation: new Spring(0.3, 5),
    distance: new Spring(40, 4.4),
    x: new Spring(0, 5),
    y: new Spring(3, 5),
    z: new Spring(0, 5),
    left: new Spring(0, 5),
    up: new Spring(0, 5),
    swayX: new Spring(0, 4),
    swayY: new Spring(0, 4),
    wipe: new Spring(1, 3.7),
    split: new Spring(0, 6),
    lights: new Spring(1, 5),
  };
  private readonly orbit = { azimuth: 0, elevation: 0, zoom: 1 };
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private pinch = 0;
  private grabbed = false;
  private hovering = false;

  private frame = 0;
  private last = 0;
  private awake = 0;
  /** Average frame time, and the share of the buffer worth drawing at that speed. */
  private average = 1 / 60;
  private share = 1;
  private ceiling = 1;
  private steady = 0;
  private ready = false;
  private warmed = false;
  private readonly signTextures = new Map<string, ReturnType<typeof drawSign>>();
  private width = 0;
  private height = 0;
  private disposed = false;
  private paused = false;
  onReady?: () => void;
  onLost?: () => void;

  constructor(canvas: HTMLCanvasElement, reduced: boolean) {
    this.canvas = canvas;
    this.reduced = reduced;
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
      stencil: false,
    });
    const { renderer, scene, kit } = this;
    // Asking the driver for a compile log makes it stop and answer, so only development asks.
    renderer.debug.checkShaderErrors = import.meta.env.DEV;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    renderer.shadowMap.autoUpdate = true;
    scene.add(this.fill, this.key, this.key.target, this.rim, this.signs);
    this.key.position.set(-9, 19, 12);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.radius = 5;
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.03;
    const shadow = this.key.shadow.camera;
    shadow.left = shadow.bottom = -17;
    shadow.right = shadow.top = 17;
    shadow.near = 1;
    shadow.far = 60;
    this.rim.position.set(12, 8, -14);

    this.backdrop = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        uniforms: kit.uniforms,
        depthTest: false,
        depthWrite: false,
        vertexShader: 'void main() { gl_Position = vec4(position.xy, 1.0, 1.0); }',
        fragmentShader: `${BACKDROP} void main() { gl_FragColor = vec4(backdrop(), 1.0); }`,
      }),
    );
    this.backdrop.frustumCulled = false;
    this.backdrop.renderOrder = -10;
    this.floor = new Mesh(new PlaneGeometry(240, 240), new ShadowMaterial({ opacity: 0.3 }));
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    this.floor.renderOrder = 1;
    scene.add(this.backdrop, this.floor);

    this.finish.uniforms.tDiffuse.value = this.buffer.texture;
    this.finish.uniforms.tHalo.value = this.halo.texture;
    const sheet = new Mesh(new PlaneGeometry(2, 2), this.finish);
    sheet.frustumCulled = false;
    this.screen.add(sheet);

    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
    this.resize();

    canvas.addEventListener('pointerdown', this.down);
    window.addEventListener('pointermove', this.move, { passive: true });
    window.addEventListener('pointerup', this.up);
    window.addEventListener('pointercancel', this.up);
    canvas.addEventListener('wheel', this.wheel, { passive: false });
    canvas.addEventListener('dblclick', this.recentre);
    canvas.addEventListener('webglcontextlost', this.lost);
    document.addEventListener('visibilitychange', this.wake);
  }

  /** Changes room. `from` is the point, in client pixels, the new colour floods in from. */
  show(
    room: RoomKey,
    theme: Theme,
    state: unknown,
    from?: { x: number; y: number },
    skin: RoomKey = room,
  ) {
    const first = !this.world;
    const themed = theme !== this.theme || skin !== this.skin;
    if (this.world && room === this.room && !themed) {
      this.world.set(state);
      this.wake();
      return;
    }
    const palette = ROOMS[skin][theme];
    const { uniforms } = this.kit;
    const colours = `${palette.bg}${palette.glow}`;
    const current = ROOMS[this.skin][this.theme];
    if (first) {
      uniforms.uBg.value.set(palette.bg);
      uniforms.uGlow.value.set(palette.glow);
      uniforms.uBand.value.copy(bandOf(palette));
      this.rig.lights.snap(theme === 'light' ? 1 : 0);
    } else if (`${current.bg}${current.glow}` !== colours) {
      uniforms.uBgPrev.value.copy(uniforms.uBg.value);
      uniforms.uSignPrev.value.copy(uniforms.uSign.value);
      uniforms.uGlowPrev.value.copy(uniforms.uGlow.value);
      uniforms.uBg.value.set(palette.bg);
      uniforms.uGlow.value.set(palette.glow);
      uniforms.uBand.value.copy(bandOf(palette));
      if (from) {
        // The canvas always fills the window, so there is no need to ask the page to lay itself out.
        uniforms.uWipeFrom.value.set(from.x / this.width, 1 - from.y / this.height);
      } else uniforms.uWipeFrom.value.set(0.5, 0);
      this.rig.wipe.snap(this.reduced ? 1 : 0);
      this.rig.wipe.target = 1.02;
      if (!this.reduced) this.rig.split.velocity = 7;
    }
    this.theme = theme;
    this.skin = skin;
    this.rig.lights.target = theme === 'light' ? 1 : 0;

    const leaving = room !== this.room ? this.world : null;
    if (leaving || first) {
      // Moving along the menu turns the camera the same way, so the rooms feel laid out in a row.
      const place = (key: RoomKey) => (key === 'home' ? -1 : VISUALIZER_ORDER.indexOf(key));
      const side = place(room) > place(this.room) ? 1 : -1;
      this.room = room;
      this.world = createWorld(room, {
        kit: this.kit,
        atlas: this.atlas,
        reduced: this.reduced,
        compact: this.width < 760,
        invalidate: this.wake,
      });
      this.scene.add(this.world.group);
      Object.assign(this.orbit, { azimuth: 0, elevation: 0, zoom: 1 });
      this.signText = '';
      this.retireSigns();
      this.world.paint(palette, theme === 'dark');
      this.world.set(state);
      if (leaving) this.handOver(leaving, this.world, side);
      if (!first && !this.reduced) {
        this.rig.azimuth.velocity += side * 2.8;
        this.rig.elevation.velocity += 0.7;
        this.rig.distance.velocity += 30;
      }
    } else {
      this.world!.paint(palette, theme === 'dark');
      this.world!.set(state);
    }
    this.fill.groundColor.set(palette.glow);
    uniforms.uSign.value.copy(this.shadeOf(palette, theme));
    if (first) {
      this.aim(true);
      void this.prepare();
    }
    this.wake();
  }

  /** Nothing is cleared away between rooms: what was there turns into what comes next. */
  private handOver(old: World, next: World, side: number) {
    if (this.reduced) {
      old.leave();
      this.departing.push({ world: old, time: 0 });
      return;
    }
    const pieces = old.pieces?.() ?? old.cast?.pieces() ?? [];
    if (old.gather) {
      old.gather(next.cast?.destinations() ?? []);
      next.cast?.arrive(0.3);
      old.leave();
    } else {
      if (next.adopt) next.adopt(pieces);
      else next.cast?.adopt(pieces, side);
      old.leave();
      old.cast?.pour(pieces, next.cast?.destinations() ?? [], side);
    }
    this.departing.push({ world: old, time: 0.8 });
  }

  /** Compiles on the driver's own threads before the first frame, so the page never freezes. */
  private async prepare() {
    const { renderer, scene, camera, buffer } = this;
    this.place();
    this.light();
    renderer.setRenderTarget(buffer);
    try {
      await Promise.all([renderer.compileAsync(scene, camera), this.halo.compile(renderer)]);
    } catch {
      // Compiling on first use still works, it is only less smooth.
    }
    if (this.disposed) return;
    this.ready = true;
    this.wake();
  }

  /** Does the same for every other room while the visitor is still looking at the first one. */
  private async warm() {
    this.warmed = true;
    await document.fonts?.load(`900 40px ${DISPLAY_FONT}`, 'A1');
    if (this.disposed) return;
    const { renderer, scene, camera, buffer, kit, atlas } = this;
    this.atlas.prepare();
    const group = new Group();
    const bare = (material: Material, parts: string[]) => {
      const geometry = kit.slab.clone();
      for (const [name, size] of [
        ['aSize', 3],
        ['aGlow', 2],
        ['aPower', 1],
        ['aFlow', 2],
        ['aPlace', 4],
        ['aCell', 2],
        ['aTint', 4],
      ] as const)
        if (parts.includes(name))
          geometry.setAttribute(name, new InstancedBufferAttribute(new Float32Array(size), size));
      const mesh = new InstancedMesh(geometry, material, 1);
      if (!parts.includes('aPlace'))
        mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(3), 3);
      // One instance, scaled to nothing: enough for the driver, invisible to everyone else.
      mesh.instanceMatrix.array.fill(0);
      mesh.frustumCulled = false;
      mesh.castShadow = material === kit.solid || material === kit.stretch;
      mesh.receiveShadow = mesh.castShadow;
      mesh.customDepthMaterial = material === kit.stretch ? kit.stretchDepth : kit.solidDepth;
      group.add(mesh);
      return mesh;
    };
    for (const material of [kit.solid, kit.stretch, kit.solidMirror, kit.stretchMirror])
      bare(material, ['aSize', 'aGlow']);
    bare(kit.pool, ['aPower']);
    bare(kit.tube, ['aFlow']);
    bare(kit.tubeMirror, ['aFlow']);
    for (const flat of [false, true]) bare(atlas.material(flat), ['aPlace', 'aCell', 'aTint']);
    for (const name of ['paint', 'chrome'] as const) {
      const mesh = new Mesh(kit.slab, kit.prop(name, name === 'chrome'));
      mesh.scale.setScalar(0);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.customDepthMaterial = kit.solidDepth;
      group.add(mesh);
    }
    const letter = new Mesh(kit.plane, this.lettering());
    letter.scale.setScalar(0);
    group.add(letter);
    try {
      renderer.setRenderTarget(buffer);
      await renderer.compileAsync(group, camera, scene);
    } catch {
      return;
    }
    if (this.disposed) return;
    renderer.initTexture(atlas.texture);
    this.scene.add(group);
    this.wake();
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        this.scene.remove(group);
        group.traverse((node) => {
          if (node instanceof InstancedMesh) {
            node.geometry.dispose();
            node.dispose();
          }
        });
      }),
    );
  }

  /** Free area of the screen, so the subject is centred between the panels. */
  frameWithin(insets: Insets) {
    this.insets = insets;
    this.wake();
  }

  write(text: string) {
    if (text === this.signText || !this.world?.sign) return;
    this.signText = text;
    this.retireSigns();
    if (!text) return;
    const { z, height, maxWidth, y = 0 } = this.world.sign;
    const wanted = `${text}/${maxWidth / height}`;
    const { texture, aspect } =
      this.signTextures.get(wanted) ?? drawSign(text.toUpperCase(), maxWidth / height);
    this.signTextures.set(wanted, { texture, aspect });
    const tall = Math.min(height, maxWidth / aspect);
    const material = this.lettering();
    material.uniforms.uMap.value = texture;
    const mesh = new Mesh(new PlaneGeometry(tall * aspect, tall), material);
    mesh.position.set(0, tall / 2 + y, z);
    mesh.renderOrder = -5;
    const reflection = new Mesh(mesh.geometry, material);
    reflection.scale.y = -1;
    reflection.position.y = -tall - y * 2;
    reflection.renderOrder = -5;
    if (y === 0) {
      const faint = this.lettering();
      faint.uniforms.uMap.value = texture;
      reflection.material = faint;
      faint.uniforms.uStrength.value = 0.26;
      mesh.add(reflection);
    }
    this.signs.add(mesh);
    const rise = new Spring(this.reduced ? 1 : 0, 4.2);
    rise.target = 1;
    this.signList.push({ mesh, rise, leaving: false });
    this.wake();
  }

  private lettering() {
    return new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      uniforms: {
        uMap: { value: null as unknown },
        ...this.kit.uniforms,
        uRise: { value: 0 },
        uStrength: { value: 1 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        ${BACKDROP}
        uniform sampler2D uMap;
        uniform vec3 uSign;
        uniform vec3 uSignPrev;
        uniform float uRise;
        uniform float uStrength;
        varying vec2 vUv;
        void main() {
          // Each column of the lettering climbs out of the floor a beat after the last.
          float late = clamp(uRise * 1.7 - vUv.x * 0.7, 0.0, 1.0);
          float a = texture2D(uMap, vec2(vUv.x, vUv.y + 1.0 - late)).a * step(vUv.y, late);
          if (a < 0.01) discard;
          gl_FragColor = vec4(flood(uSignPrev, uBand * 0.8, uSign), a * uStrength);
        }
      `,
    });
  }

  /** Lettering is a shade of the wall it stands against. */
  private shadeOf(palette: RoomPalette, theme: Theme) {
    return theme === 'dark'
      ? new Color(palette.glow).multiplyScalar(1.35)
      : new Color(palette.bg).multiplyScalar(0.72);
  }

  private retireSigns() {
    for (const sign of this.signList) {
      sign.leaving = true;
      sign.rise.target = 0;
      sign.rise.frequency = 9;
    }
  }

  private lost = (event: Event) => {
    event.preventDefault();
    this.onLost?.();
  };

  private resize() {
    const { clientWidth, clientHeight } = this.canvas;
    if (!clientWidth || !clientHeight) return;
    this.width = clientWidth;
    this.height = clientHeight;
    this.camera.aspect = clientWidth / clientHeight;
    // Sharp up to a point: past about four million pixels only the fan notices.
    const sharp = Math.min(window.devicePixelRatio || 1, 1.75);
    const ratio = Math.min(sharp, Math.sqrt(4.2e6 / (clientWidth * clientHeight)));
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(clientWidth, clientHeight, false);
    this.buffer.setSize(this.canvas.width, this.canvas.height);
    this.halo.resize(this.canvas.width, this.canvas.height);
    this.setShare(this.share);
    this.wake();
  }

  /** Draws into part of the buffer. Nothing is reallocated, so it can change between any two frames. */
  private setShare(share: number) {
    this.share = share;
    const width = Math.max(1, Math.floor(this.buffer.width * share));
    const height = Math.max(1, Math.floor(this.buffer.height * share));
    this.buffer.viewport.set(0, 0, width, height);
    this.buffer.scissor.set(0, 0, width, height);
    this.finish.uniforms.uShare.value = share;
    this.kit.uniforms.uResolution.value.set(width, height);
  }

  /** Works out where the camera should be for the current subject and panel layout. */
  private aim(snap = false) {
    if (!this.world) return;
    const { rig, orbit, insets, width, height } = this;
    const pose: Pose = this.world.pose();
    const freeWidth = Math.max(160, width - insets.left - insets.right);
    const freeHeight = Math.max(160, height - insets.top - insets.bottom);
    const distance = Math.max(
      (pose.width * height) / (freeWidth * 2 * TAN),
      (pose.height * height) / (freeHeight * 2 * TAN),
    );
    rig.azimuth.target = pose.azimuth + orbit.azimuth;
    rig.elevation.target = clamp(pose.elevation + orbit.elevation, 0.04, 1.45);
    rig.distance.target = distance * orbit.zoom;
    [rig.x.target, rig.y.target, rig.z.target] = pose.target;
    rig.left.target = (insets.right - insets.left) / 2;
    rig.up.target = (insets.bottom - insets.top) / 2;
    if (snap) for (const spring of Object.values(rig)) if (spring !== rig.wipe) spring.snap();
  }

  private place() {
    const { rig, camera, width, height } = this;
    const elevation = Math.min(1.5, Math.max(0.03, rig.elevation.value + rig.swayY.value));
    const azimuth = rig.azimuth.value + rig.swayX.value;
    const flat = Math.cos(elevation) * rig.distance.value;
    camera.position.set(
      rig.x.value + Math.sin(azimuth) * flat,
      rig.y.value + Math.sin(elevation) * rig.distance.value,
      rig.z.value + Math.cos(azimuth) * flat,
    );
    camera.lookAt(rig.x.value, rig.y.value, rig.z.value);
    camera.setViewOffset(width, height, rig.left.value, rig.up.value, width, height);
    this.kit.uniforms.uCentre.value.set(0.5 - rig.left.value / width, 0.5 + rig.up.value / height);
    // The key light stays behind the viewer's shoulder, so faces towards you are always lit.
    const turn = azimuth * 0.6;
    this.key.position.set(
      rig.x.value + Math.sin(turn - 0.62) * 17,
      21,
      rig.z.value + Math.cos(turn - 0.62) * 17,
    );
    this.key.target.position.set(rig.x.value, 0, rig.z.value);
    this.rim.position.set(Math.sin(azimuth + 2.5) * 16, 9, Math.cos(azimuth + 2.5) * 16);
  }

  private light() {
    const on = this.rig.lights.value;
    const { uniforms } = this.kit;
    this.key.intensity = 0.85 + on * 1.3;
    this.rim.intensity = 0.7 - on * 0.2;
    this.fill.intensity = 0.62 + on * 1.03;
    uniforms.uGloss.value = 0.45 + on * 0.5;
    uniforms.uEmission.value = 0.48 - on * 0.25;
    this.finish.uniforms.uHalo.value = 0.06 - on * 0.026;
    uniforms.uAmbientGlow.value = Math.max(0, 0.24 * (1 - on));
    uniforms.uReflection.value = 0.5 - on * 0.24;
    this.floor.material.opacity = 0.62 - on * 0.36;
    this.finish.uniforms.uVignette.value = 0.5 - on * 0.36;
  }

  /** Rendering stops by itself once nothing moves. Anything that changes the picture calls this. */
  wake = () => {
    this.awake = 0.4;
    if (!this.frame && this.ready && !this.disposed && !this.paused && !document.hidden) {
      this.last = performance.now();
      this.frame = requestAnimationFrame(this.tick);
    }
  };

  /** Stops drawing while the flat diagrams are on screen. */
  pause(paused: boolean) {
    this.paused = paused;
    if (!paused) this.wake();
  }

  private tick = (now: number) => {
    this.frame = 0;
    if (this.disposed || this.paused || document.hidden) return;
    const elapsed = Math.max(0, (now - this.last) / 1000);
    this.last = now;
    const dt = this.reduced ? 1 : Math.min(elapsed, 1 / 20);
    const { rig, kit } = this;
    this.aim(this.reduced);

    let moving = false;
    for (const spring of Object.values(rig)) if (spring.update(dt)) moving = true;
    kit.uniforms.uWipe.value = rig.wipe.value >= 1 ? 1 : Math.max(0, rig.wipe.value);
    kit.uniforms.uTime.value += this.reduced ? 0 : dt;
    this.finish.uniforms.uSplit.value = Math.abs(rig.split.value);
    this.finish.uniforms.uSeed.value = (kit.uniforms.uTime.value % 10) * 7;
    this.light();
    this.place();

    if (this.world?.update(dt, kit.uniforms.uTime.value)) moving = true;
    for (let i = this.departing.length - 1; i >= 0; i--) {
      const gone = this.departing[i];
      gone.world.update(dt, kit.uniforms.uTime.value);
      gone.time -= dt;
      moving = true;
      if (gone.time <= 0) {
        this.scene.remove(gone.world.group);
        gone.world.dispose();
        this.departing.splice(i, 1);
      }
    }
    for (let i = this.signList.length - 1; i >= 0; i--) {
      const { mesh, rise, leaving } = this.signList[i];
      if (rise.update(dt)) moving = true;
      const value = Math.min(1, Math.max(0, rise.value));
      mesh.material.uniforms.uRise.value = value;
      for (const child of mesh.children)
        (child as Mesh<PlaneGeometry, ShaderMaterial>).material.uniforms.uRise.value = value;
      if (leaving && rise.value < 0.01) {
        this.signs.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.dispose();
        for (const child of mesh.children)
          (child as Mesh<PlaneGeometry, ShaderMaterial>).material.dispose();
        this.signList.splice(i, 1);
      }
    }

    const { renderer } = this;
    renderer.setRenderTarget(this.buffer);
    renderer.render(this.scene, this.camera);
    this.halo.render(renderer, this.buffer, this.share);
    renderer.setRenderTarget(null);
    renderer.render(this.screen, this.flatCamera);
    if (this.onReady) {
      this.onReady();
      this.onReady = undefined;
      // Once the first room is up and running, get the others ready in a quiet moment.
      window.setTimeout(() => void (this.warmed || this.disposed || this.warm()), 700);
    }
    this.pace(elapsed);
    this.awake = moving ? 0.4 : this.awake - elapsed;
    if (this.awake > 0) this.frame = requestAnimationFrame(this.tick);
  };

  /** Trades resolution for smoothness when a device cannot keep up, and takes it back when it can. */
  private pace(elapsed: number) {
    if (elapsed <= 0 || elapsed > 0.1) return;
    this.average += (elapsed - this.average) * 0.06;
    if (this.average > 1 / 50 && this.share > 0.6) {
      this.ceiling = Math.max(0.6, this.share * 0.92);
      this.setShare(this.ceiling);
      this.average = 1 / 60;
      this.steady = 0;
    } else if (this.share < this.ceiling || this.ceiling < 1) {
      this.steady += elapsed;
      if (this.steady > 12) {
        this.steady = 0;
        this.ceiling = clamp(this.ceiling * 1.06, 0.6, 1);
        this.setShare(this.ceiling);
      }
    }
  }

  private ray(event: { clientX: number; clientY: number }) {
    this.pointer.set((event.clientX / this.width) * 2 - 1, 1 - (event.clientY / this.height) * 2);
    this.camera.updateMatrixWorld();
    this.raycaster.setFromCamera(this.pointer, this.camera);
    return this.raycaster.ray;
  }

  private down = (event: PointerEvent) => {
    if (event.button !== 0 && event.button !== 2) return;
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (this.pointers.size === 1 && event.button === 0 && this.world?.press?.(this.ray(event))) {
      this.grabbed = true;
    }
    this.canvas.setPointerCapture(event.pointerId);
    this.wake();
  };

  private move = (event: PointerEvent) => {
    const { rig, orbit, width, height } = this;
    const held = this.pointers.get(event.pointerId);
    if (!held) {
      if (event.pointerType === 'touch') return;
      if (!this.reduced) {
        rig.swayX.target = (event.clientX / width - 0.5) * 0.12;
        rig.swayY.target = (event.clientY / height - 0.5) * 0.06;
      }
      const over = event.target === this.canvas || this.room === 'home';
      if (over || this.hovering) {
        const cursor = this.world?.hover?.(over ? this.ray(event) : null) ?? null;
        this.canvas.style.cursor = cursor ?? (this.room === 'home' ? '' : 'grab');
        this.hovering = over;
      }
      this.wake();
      return;
    }
    const dx = event.clientX - held.x;
    const dy = event.clientY - held.y;
    held.x = event.clientX;
    held.y = event.clientY;
    if (this.grabbed) this.world?.drag?.(this.ray(event));
    else if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      const span = Math.hypot(a.x - b.x, a.y - b.y);
      if (this.pinch) this.zoom(this.pinch / span);
      this.pinch = span;
    } else if (this.room !== 'home') {
      this.canvas.style.cursor = 'grabbing';
      orbit.azimuth -= dx * 0.006;
      orbit.elevation += dy * 0.005;
    }
    this.wake();
  };

  private up = (event: PointerEvent) => {
    if (!this.pointers.delete(event.pointerId)) return;
    if (this.grabbed) this.world?.release?.();
    this.grabbed = false;
    this.pinch = 0;
    this.canvas.style.cursor = this.room === 'home' ? '' : 'grab';
    this.wake();
  };

  private wheel = (event: WheelEvent) => {
    if (this.room === 'home' || this.width < 1024) return;
    event.preventDefault();
    this.zoom(Math.exp(event.deltaY * 0.0012));
  };

  private zoom(by: number) {
    this.orbit.zoom = Math.min(1.8, Math.max(0.35, this.orbit.zoom * by));
    this.wake();
  }

  recentre = () => {
    Object.assign(this.orbit, { azimuth: 0, elevation: 0, zoom: 1 });
    this.wake();
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    const { canvas } = this;
    canvas.removeEventListener('pointerdown', this.down);
    window.removeEventListener('pointermove', this.move);
    window.removeEventListener('pointerup', this.up);
    window.removeEventListener('pointercancel', this.up);
    canvas.removeEventListener('wheel', this.wheel);
    canvas.removeEventListener('dblclick', this.recentre);
    canvas.removeEventListener('webglcontextlost', this.lost);
    document.removeEventListener('visibilitychange', this.wake);
    this.world?.dispose();
    for (const { world } of this.departing) world.dispose();
    this.buffer.dispose();
    this.finish.dispose();
    this.halo.dispose();
    for (const { texture } of this.signTextures.values()) texture.dispose();
    this.atlas.dispose();
    this.kit.dispose();
    this.renderer.dispose();
  }
}
