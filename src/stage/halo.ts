import {
  HalfFloatType,
  LinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
  type Texture,
  type WebGLRenderer,
} from 'three';

const LEVELS = 5;

const QUAD = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/**
 * The soft light around active pieces. A piece writes how much it glows into the alpha channel, so
 * only its own colour spreads: walls, floors and highlights never do. The blur runs down and back
 * up a chain of shrinking images that starts at a quarter of the screen, which keeps it cheap.
 * The alpha of the result says how much of a pixel is covered by lit pieces, from 0 to 1.
 */
export class Halo {
  private readonly down: WebGLRenderTarget[] = [];
  private readonly up: WebGLRenderTarget[] = [];
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly sheet: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly materials: {
    lift: ShaderMaterial;
    shrink: ShaderMaterial;
    grow: ShaderMaterial;
  };

  constructor() {
    const make = (uniforms: ShaderMaterial['uniforms'], fragmentShader: string) =>
      new ShaderMaterial({
        uniforms,
        vertexShader: QUAD,
        fragmentShader,
        depthTest: false,
        depthWrite: false,
      });
    this.materials = {
      lift: make(
        { tFrom: { value: null }, uStep: { value: new Vector2() }, uShare: { value: 1 } },
        /* glsl */ `
          uniform sampler2D tFrom;
          uniform vec2 uStep;
          uniform float uShare;
          varying vec2 vUv;
          vec4 pick(vec2 shift) {
            vec4 c = texture2D(tFrom, clamp(vUv + shift, 0.001, 0.999) * uShare);
            return vec4(min(c.rgb, 2.0), 1.0) * clamp(1.0 - c.a, 0.0, 1.0);
          }
          void main() {
            gl_FragColor =
              0.25 * (pick(uStep) + pick(-uStep) +
                pick(vec2(uStep.x, -uStep.y)) + pick(vec2(-uStep.x, uStep.y)));
          }
        `,
      ),
      shrink: make(
        { tFrom: { value: null }, uStep: { value: new Vector2() } },
        /* glsl */ `
          uniform sampler2D tFrom;
          uniform vec2 uStep;
          varying vec2 vUv;
          vec4 pick(float x, float y) {
            return texture2D(tFrom, vUv + vec2(x, y) * uStep);
          }
          void main() {
            vec4 c = 0.125 * pick(0.0, 0.0);
            c += 0.125 * (pick(-1.0, -1.0) + pick(1.0, -1.0) + pick(-1.0, 1.0) + pick(1.0, 1.0));
            c += 0.0625 * (pick(0.0, -2.0) + pick(-2.0, 0.0) + pick(2.0, 0.0) + pick(0.0, 2.0));
            c += 0.03125 * (pick(-2.0, -2.0) + pick(2.0, -2.0) + pick(-2.0, 2.0) + pick(2.0, 2.0));
            gl_FragColor = c;
          }
        `,
      ),
      grow: make(
        { tFrom: { value: null }, tOwn: { value: null }, uStep: { value: new Vector2() } },
        /* glsl */ `
          uniform sampler2D tFrom;
          uniform sampler2D tOwn;
          uniform vec2 uStep;
          varying vec2 vUv;
          vec4 pick(float x, float y) {
            return texture2D(tFrom, vUv + vec2(x, y) * uStep);
          }
          void main() {
            vec4 wide = 0.25 * pick(0.0, 0.0);
            wide += 0.125 * (pick(-1.0, 0.0) + pick(1.0, 0.0) + pick(0.0, -1.0) + pick(0.0, 1.0));
            wide += 0.0625 * (pick(-1.0, -1.0) + pick(1.0, -1.0) + pick(-1.0, 1.0) + pick(1.0, 1.0));
            // Wider light weighs a little more, so the halo fades slowly instead of hugging the edge.
            vec4 own = texture2D(tOwn, vUv);
            gl_FragColor = vec4(own.rgb + wide.rgb * 1.65, own.a);
          }
        `,
      ),
    };
    for (let i = 0; i < LEVELS; i++) {
      const target = () =>
        new WebGLRenderTarget(4, 4, {
          type: HalfFloatType,
          minFilter: LinearFilter,
          magFilter: LinearFilter,
          depthBuffer: false,
        });
      this.down.push(target());
      if (i < LEVELS - 1) this.up.push(target());
    }
    this.sheet = new Mesh(new PlaneGeometry(2, 2), this.materials.lift);
    this.sheet.frustumCulled = false;
    this.scene.add(this.sheet);
  }

  get texture(): Texture {
    return this.up[0].texture;
  }

  resize(width: number, height: number) {
    for (let i = 0; i < LEVELS; i++) {
      const scale = 4 << i;
      const w = Math.max(2, Math.round(width / scale));
      const h = Math.max(2, Math.round(height / scale));
      this.down[i].setSize(w, h);
      this.up[i]?.setSize(w, h);
    }
  }

  async compile(renderer: WebGLRenderer) {
    renderer.setRenderTarget(this.up[0]);
    for (const material of Object.values(this.materials)) {
      this.sheet.material = material;
      await renderer.compileAsync(this.scene, this.camera);
    }
  }

  private pass(renderer: WebGLRenderer, material: ShaderMaterial, to: WebGLRenderTarget) {
    this.sheet.material = material;
    renderer.setRenderTarget(to);
    renderer.render(this.scene, this.camera);
  }

  render(renderer: WebGLRenderer, picture: WebGLRenderTarget, share: number) {
    const { lift, shrink, grow } = this.materials;
    lift.uniforms.tFrom.value = picture.texture;
    lift.uniforms.uShare.value = share;
    lift.uniforms.uStep.value.set(1 / picture.width, 1 / picture.height);
    this.pass(renderer, lift, this.down[0]);
    for (let i = 1; i < LEVELS; i++) {
      const from = this.down[i - 1];
      shrink.uniforms.tFrom.value = from.texture;
      shrink.uniforms.uStep.value.set(1 / from.width, 1 / from.height);
      this.pass(renderer, shrink, this.down[i]);
    }
    for (let i = LEVELS - 2; i >= 0; i--) {
      const from = i === LEVELS - 2 ? this.down[i + 1] : this.up[i + 1];
      grow.uniforms.tFrom.value = from.texture;
      grow.uniforms.tOwn.value = this.down[i].texture;
      grow.uniforms.uStep.value.set(1 / from.width, 1 / from.height);
      this.pass(renderer, grow, this.up[i]);
    }
  }

  dispose() {
    for (const target of [...this.down, ...this.up]) target.dispose();
    for (const material of Object.values(this.materials)) material.dispose();
    this.sheet.geometry.dispose();
  }
}
