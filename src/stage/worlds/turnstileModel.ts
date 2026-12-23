import {
  CapsuleGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  type BufferGeometry,
  type Material,
} from 'three';
import type { Kit } from '../kit';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/** A tripod turnstile: painted cabinet, chrome arms and a coin slot on top. */
export function createTurnstile(kit: Kit) {
  const object = new Group();
  const rotor = new Group();
  const geometries: BufferGeometry[] = [];
  const paint = kit.prop('paint');
  const dark = kit.prop('dark');
  const chrome = kit.prop('chrome', true);
  const rubber = kit.prop('rubber');
  const lamp = kit.prop('lamp');
  chrome.color.set('#eef1ff');
  rubber.color.set('#141414');
  lamp.emissiveIntensity = 0.45;

  const add = (
    owner: Group,
    geometry: BufferGeometry,
    material: Material,
    x: number,
    y: number,
    z: number,
  ) => {
    geometries.push(geometry);
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.customDepthMaterial = kit.solidDepth;
    mesh.receiveShadow = true;
    owner.add(mesh);
    return mesh;
  };

  add(object, new RoundedBoxGeometry(3.3, 0.34, 3.5, 4, 0.14), dark, 0, 0.17, 0);
  add(object, new RoundedBoxGeometry(2.3, 5.2, 2.5, 6, 0.42), paint, 0, 2.9, 0);
  add(object, new RoundedBoxGeometry(2.6, 0.42, 2.8, 4, 0.18), dark, 0, 5.62, 0);
  // Coin slot and lamp.
  add(object, new RoundedBoxGeometry(1.15, 0.16, 0.5, 3, 0.07), chrome, 0, 5.88, 0.35);
  add(object, new RoundedBoxGeometry(0.72, 0.1, 0.12, 2, 0.04), rubber, 0, 5.95, 0.35);
  add(object, new CylinderGeometry(0.34, 0.34, 0.24, 32), lamp, 0, 5.92, -0.7);
  // Front plate, with a second lamp you can read from across the room.
  add(object, new RoundedBoxGeometry(1.5, 1.1, 0.16, 3, 0.07), dark, 0, 1.9, 1.24);
  add(object, new RoundedBoxGeometry(1.06, 0.34, 0.12, 3, 0.055), lamp, 0, 1.9, 1.32);

  // The hub leans out at 45 degrees, so one of the three arms always lies flat across the way.
  const hub = new Group();
  hub.position.set(1.1, 4.1, 0.4);
  hub.rotation.z = -Math.PI / 4;
  add(hub, new CylinderGeometry(0.78, 0.92, 0.5, 48), dark, 0, 0.05, 0);
  add(hub, new CylinderGeometry(0.7, 0.7, 0.16, 48), chrome, 0, 0.38, 0);
  add(rotor, new CylinderGeometry(0.52, 0.62, 0.46, 48), chrome, 0, 0, 0);
  for (let index = 0; index < 3; index++) {
    const arm = new Group();
    arm.rotation.y = (index * Math.PI * 2) / 3;
    const reach = new Group();
    // Arms sweep a cone whose edge passes through the horizontal.
    reach.rotation.z = Math.PI / 4;
    add(reach, new CylinderGeometry(0.15, 0.15, 2.9, 24).rotateZ(Math.PI / 2), chrome, 1.75, 0, 0);
    add(reach, new CapsuleGeometry(0.19, 0.46, 8, 20).rotateZ(Math.PI / 2), rubber, 3.2, 0, 0);
    arm.add(reach);
    rotor.add(arm);
  }
  rotor.position.y = 0.6;
  hub.add(rotor);
  object.add(hub);

  return {
    object,
    rotor,
    paint,
    dark,
    lamp,
    dispose() {
      for (const geometry of geometries) geometry.dispose();
    },
  };
}
