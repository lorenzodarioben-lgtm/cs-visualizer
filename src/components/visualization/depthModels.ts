import {
  BoxGeometry,
  Box3,
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type BufferGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export type DepthShape = 'orb' | 'beam' | 'heap' | 'module' | 'wall' | 'tile' | 'pin';

function fitGeometry(geometry: BufferGeometry) {
  geometry.computeBoundingBox();
  const bounds = geometry.boundingBox!;
  const center = bounds.getCenter(new Vector3());
  const size = bounds.getSize(new Vector3());
  // The camera looks straight at this plane. Geometry is rotated first, then
  // fitted, so even the farthest corners stay within the measured footprint.
  return geometry
    .translate(-center.x, -center.y, -center.z)
    .scale(1 / size.x, 1 / size.y, 1 / size.z);
}

export function createDepthGeometry(shape: DepthShape): BufferGeometry {
  switch (shape) {
    case 'orb':
      return new SphereGeometry(0.5, 40, 28);
    case 'beam':
      return fitGeometry(
        new RoundedBoxGeometry(1, 2.1, 0.56, 3, 0.068).rotateX(0.18).rotateY(-0.35),
      );
    case 'heap':
      return fitGeometry(
        new RoundedBoxGeometry(1, 0.76, 0.37, 3, 0.061).rotateX(0.29).rotateY(-0.29),
      );
    case 'module':
      return fitGeometry(
        new RoundedBoxGeometry(1.7, 0.86, 0.5, 3, 0.043).rotateX(0.31).rotateY(-0.29),
      );
    case 'wall':
      return fitGeometry(new RoundedBoxGeometry(1, 0.42, 1, 2, 0.095).rotateX(1.18).rotateY(-0.1));
    case 'tile':
      return fitGeometry(new RoundedBoxGeometry(1, 0.13, 1, 2, 0.06).rotateX(1.17));
    case 'pin':
      return fitGeometry(new CylinderGeometry(0.43, 0.5, 0.22, 8).rotateX(1.14));
  }
}

export function createDepthTrim(shape: DepthShape): BufferGeometry | undefined {
  if (shape === 'orb') return new TorusGeometry(0.423, 0.009, 8, 48).translate(0, 0, 0.269);
  if (shape === 'heap')
    return new RoundedBoxGeometry(0.765, 0.66, 0.07, 2, 0.025)
      .rotateX(0.25)
      .rotateY(-0.25)
      .translate(-0.022, -0.012, 0.29);
  if (shape === 'module')
    return new RoundedBoxGeometry(0.115, 0.61, 0.2, 2, 0.018)
      .rotateX(0.19)
      .rotateY(-0.18)
      .translate(0.388, -0.03, 0.295);
}

export function createTurnstileModel() {
  const object = new Group();
  const mechanism = new Group();
  const bearing = new Group();
  const rotor = new Group();
  const geometries: BufferGeometry[] = [];
  const brushed = new MeshStandardMaterial({ color: '#a5a6bc', metalness: 0.42, roughness: 0.6 });
  const graphite = new MeshStandardMaterial({ color: '#424054', metalness: 0.25, roughness: 0.69 });
  const facing = new MeshStandardMaterial({ color: '#716d8a', metalness: 0.26, roughness: 0.58 });
  const rubber = new MeshStandardMaterial({ color: '#262437', roughness: 0.84 });
  const indexRing = new MeshStandardMaterial({
    color: '#bea178',
    metalness: 0.28,
    roughness: 0.63,
  });
  const indicator = new MeshStandardMaterial({ roughness: 0.57, emissiveIntensity: 0.14 });
  const shadowMaterial = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 point;
      void main() {
        point = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 point;
      void main() {
        float shadow = 1.0 - smoothstep(0.12, 1.0, length(point));
        gl_FragColor = vec4(0.025, 0.014, 0.047, shadow * 0.58);
      }
    `,
  });

  function add(
    owner: Group,
    geometry: BufferGeometry,
    material: MeshStandardMaterial,
    x: number,
    y: number,
    z: number,
  ) {
    geometries.push(geometry);
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    owner.add(mesh);
    return mesh;
  }

  const shadowGeometry = new PlaneGeometry(1.25, 0.34);
  geometries.push(shadowGeometry);
  const shadow = new Mesh(shadowGeometry, shadowMaterial);
  shadow.position.set(0.02, -0.53, -0.57);
  object.add(shadow);

  add(mechanism, new RoundedBoxGeometry(0.76, 0.061, 0.59, 2, 0.021), graphite, 0, -0.552, 0);
  add(mechanism, new RoundedBoxGeometry(0.69, 0.037, 0.53, 2, 0.012), facing, 0, -0.511, 0);
  for (const x of [-0.27, 0.27]) {
    for (const z of [-0.19, 0.19]) {
      add(mechanism, new CylinderGeometry(0.035, 0.035, 0.014, 14), graphite, x, -0.485, z);
      add(mechanism, new CylinderGeometry(0.024, 0.024, 0.017, 6), brushed, x, -0.474, z);
    }
  }
  add(mechanism, new RoundedBoxGeometry(0.35, 0.058, 0.32, 2, 0.021), graphite, -0.13, -0.472, 0);
  add(mechanism, new RoundedBoxGeometry(0.297, 0.81, 0.274, 3, 0.028), facing, -0.13, -0.054, 0);
  add(
    mechanism,
    new RoundedBoxGeometry(0.233, 0.72, 0.023, 2, 0.009),
    graphite,
    -0.13,
    -0.071,
    0.133,
  );
  add(mechanism, new RoundedBoxGeometry(0.16, 0.124, 0.04, 2, 0.014), brushed, -0.13, 0.14, 0.15);
  add(mechanism, new BoxGeometry(0.065, 0.012, 0.008), rubber, -0.13, 0.155, 0.173);
  add(
    mechanism,
    new RoundedBoxGeometry(0.048, 0.012, 0.009, 2, 0.004),
    indicator,
    -0.13,
    0.108,
    0.172,
  );
  add(mechanism, new RoundedBoxGeometry(0.315, 0.08, 0.292, 2, 0.02), graphite, -0.13, 0.354, 0);

  bearing.position.set(0.04, 0.322, 0.082);
  bearing.rotation.set(0.62, 0, -0.53);
  add(bearing, new CylinderGeometry(0.145, 0.13, 0.165, 32), graphite, 0, -0.094, 0);
  add(bearing, new CylinderGeometry(0.151, 0.151, 0.028, 32), brushed, 0, -0.025, 0);
  add(bearing, new CylinderGeometry(0.115, 0.115, 0.018, 32), rubber, 0, -0.006, 0);
  add(rotor, new CylinderGeometry(0.142, 0.155, 0.077, 32), facing, 0, 0.036, 0);
  add(rotor, new CylinderGeometry(0.094, 0.107, 0.025, 32), brushed, 0, 0.077, 0);
  add(rotor, new CylinderGeometry(0.029, 0.029, 0.009, 8), graphite, 0, 0.094, 0);

  for (let index = 0; index < 3; index++) {
    const arm = new Group();
    arm.rotation.y = (index * 2 * Math.PI) / 3 - 0.21;
    add(
      arm,
      new CylinderGeometry(0.044, 0.043, 0.083, 22).rotateZ(Math.PI / 2),
      graphite,
      0.162,
      0,
      0,
    );
    add(arm, new CylinderGeometry(0.03, 0.03, 0.375, 22).rotateZ(Math.PI / 2), brushed, 0.36, 0, 0);
    add(
      arm,
      new CylinderGeometry(0.034, 0.034, 0.018, 22).rotateZ(Math.PI / 2),
      indexRing,
      0.534,
      0,
      0,
    );
    add(arm, new CapsuleGeometry(0.034, 0.089, 5, 16).rotateZ(Math.PI / 2), rubber, 0.6, 0, 0);
    rotor.add(arm);
  }

  rotor.position.y = 0.038;
  bearing.add(rotor);
  mechanism.add(bearing);
  mechanism.rotation.set(0.21, -0.32, 0, 'YXZ');
  object.add(mechanism);

  // Frame the entire sweep, so a rotating arm never runs into the viewport edge.
  const bounds = new Box3();
  const pose = new Box3();
  for (let index = 0; index < 8; index++) {
    rotor.rotation.y = (index * Math.PI) / 12;
    bounds.union(pose.setFromObject(mechanism, true));
  }
  rotor.rotation.y = 0;
  const size = bounds.getSize(new Vector3());
  const center = bounds.getCenter(new Vector3());

  return {
    object,
    rotor,
    size,
    center,
    setIndicator(color: Color) {
      indicator.color.copy(color);
      indicator.emissive.copy(color);
    },
    setBlockedPulse(intensity: number) {
      indicator.emissiveIntensity = 0.14 + intensity * 0.72;
    },
    dispose() {
      geometries.forEach((geometry) => geometry.dispose());
      for (const material of [
        brushed,
        graphite,
        facing,
        rubber,
        indexRing,
        indicator,
        shadowMaterial,
      ])
        material.dispose();
    },
  };
}
