import {
  Color,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
} from 'three';
import type { Kit } from './kit';

export type Tube = {
  from: Vector3;
  to: Vector3;
  radius: number;
  color: Color;
  /** 0 is a quiet pipe, 1 is a pipe with light running through it. */
  flow: number;
  /** How much of the length is drawn, for links that grow into place. */
  grow?: number;
};

const UP = new Vector3(0, 1, 0);
const matrix = new Matrix4();
const middle = new Vector3();
const direction = new Vector3();
const rotation = new Quaternion();
const scale = new Vector3();

/** Links between objects, with pulses of light travelling from start to end. */
export class Tubes {
  readonly mesh: InstancedMesh;
  readonly mirror: InstancedMesh;
  private readonly flows: InstancedBufferAttribute;
  private count = 0;

  constructor(kit: Kit, capacity: number) {
    const geometry = kit.geometry.tube.clone();
    this.flows = new InstancedBufferAttribute(new Float32Array(capacity * 2), 2);
    this.flows.setUsage(DynamicDrawUsage);
    geometry.setAttribute('aFlow', this.flows);
    this.mesh = new InstancedMesh(geometry, kit.tube, capacity);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.mesh.customDepthMaterial = kit.solidDepth;
    this.mirror = new InstancedMesh(geometry, kit.tubeMirror, capacity);
    this.mirror.instanceMatrix = this.mesh.instanceMatrix;
    this.mirror.instanceColor = this.mesh.instanceColor;
    this.mirror.frustumCulled = false;
    this.mirror.scale.y = -1;
  }

  begin() {
    this.count = 0;
  }

  add({ from, to, radius, color, flow, grow = 1 }: Tube) {
    if (this.count >= this.mesh.instanceMatrix.count) return;
    direction.subVectors(to, from);
    const length = direction.length() * grow;
    if (length < 0.001 || radius <= 0.001) return;
    direction.normalize();
    middle.copy(from).addScaledVector(direction, length / 2);
    rotation.setFromUnitVectors(UP, direction);
    matrix.compose(middle, rotation, scale.set(radius * 2, length, radius * 2));
    const i = this.count++;
    this.mesh.setMatrixAt(i, matrix);
    this.mesh.setColorAt(i, color);
    this.flows.setXY(i, flow, length);
  }

  end() {
    this.mesh.count = this.count;
    this.mirror.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
    this.flows.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.dispose();
    this.mirror.dispose();
  }
}
