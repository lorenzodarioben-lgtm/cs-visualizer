import { Color, MeshStandardMaterial } from 'three';

const stateTint: Record<string, number> = {
  default: 0.16,
  current: 0.54,
  frontier: 0.31,
  visited: 0.42,
  completed: 0.43,
  compared: 0.56,
  swapped: 0.61,
  selected: 0.66,
  disabled: 0.06,
};

export function createInstrumentMaterials() {
  return {
    body: new MeshStandardMaterial({ metalness: 0.13, roughness: 0.76 }),
    trim: new MeshStandardMaterial({
      metalness: 0.21,
      roughness: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
    cable: new MeshStandardMaterial({ metalness: 0.12, roughness: 0.64 }),
    signal: new MeshStandardMaterial({
      color: '#f9d590',
      emissive: '#ab6e31',
      emissiveIntensity: 0.34,
      roughness: 0.67,
    }),
  };
}

export function instrumentColors(element: Element) {
  const style = getComputedStyle(element);
  const ink = new Color(style.getPropertyValue('--depth-ink').trim() || '#796cae');
  const base = new Color(style.getPropertyValue('--instrument-body').trim() || '#51466f');
  const state = element.closest('[data-depth-state]')?.getAttribute('data-depth-state');
  const ring = element.hasAttribute('data-depth-visited')
    ? new Color(style.getPropertyValue('--active').trim() || '#7ed8c9')
    : ink;
  const selected = !!element.closest('[data-inspecting]');
  const tint = selected
    ? stateTint.selected
    : state
      ? (stateTint[state] ?? stateTint.default)
      : 0.68;
  return {
    body: base.clone().lerp(ink, tint),
    trim: base.lerp(ring, Math.min(0.92, tint + 0.31)),
  };
}
