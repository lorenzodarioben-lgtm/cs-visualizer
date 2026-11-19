import {
  ACESFilmicToneMapping,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DynamicDrawUsage,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  OrthographicCamera,
  Quaternion,
  Scene,
  Vector3,
  WebGLRenderer,
  type BufferGeometry,
} from 'three';
import {
  createDepthGeometry,
  createDepthTrim,
  createTurnstileModel,
  type DepthShape,
} from './depthModels';
import { createInstrumentMaterials, instrumentColors } from './depthMaterials';

type Surface = {
  element: Element;
  color: Color;
  startColor: Color;
  displayedColor: Color;
  trimColor: Color;
  activity: number;
  startActivity: number;
  displayedActivity: number;
  layer: number;
  node: string | null;
};

type Batch = {
  geometry: BufferGeometry;
  surfaces: Surface[];
  mesh?: InstancedMesh<BufferGeometry, MeshStandardMaterial>;
  trimGeometry?: BufferGeometry;
  trim?: InstancedMesh<BufferGeometry, MeshStandardMaterial>;
};

type Anchor = { center: Vector3; half: Vector3; sphere: boolean };

export type DepthScene = {
  sync: (durationMs: number) => void;
  dispose: () => void;
};

function setupLighting(scene: Scene) {
  scene.add(new HemisphereLight('#f1edff', '#77708b', 1.31));
  const key = new DirectionalLight('#fff4e7', 1.87);
  key.position.set(-120, 185, 170);
  scene.add(key);
  const fill = new DirectionalLight('#bfc9ff', 0.64);
  fill.position.set(150, 10, 65);
  scene.add(fill);
  const edge = new DirectionalLight('#c9abff', 0.92);
  edge.position.set(50, 80, -125);
  scene.add(edge);
}

export function createDepthScene(
  canvas: HTMLCanvasElement,
  stage: HTMLElement,
  reducedMotion: boolean,
  mountedAt = performance.now(),
): DepthScene | null {
  let renderer: WebGLRenderer;
  try {
    const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
    if (!context) return null;
    renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  } catch {
    return null;
  }

  const camera = new OrthographicCamera(0, 1, 1, 0, 0.1, 1800);
  camera.position.z = 480;
  const scene = new Scene();
  setupLighting(scene);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setClearColor(0, 0);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.03;

  const materials = createInstrumentMaterials();
  const batches = new Map<DepthShape, Batch>();
  const transform = new Matrix4();
  const anchors = new Map<string, Anchor>();
  let previous = new Map<Element, Surface>();

  const edgeGeometry = new CylinderGeometry(0.5, 0.5, 1, 12);
  const arrowGeometry = new CylinderGeometry(0.035, 0.5, 1, 10);
  const pulse = new Mesh(edgeGeometry, materials.signal);
  pulse.visible = false;
  scene.add(pulse);
  let edges: SVGLineElement[] = [];
  let edgeMesh: InstancedMesh<BufferGeometry, MeshStandardMaterial> | undefined;
  let arrowMesh: InstancedMesh<BufferGeometry, MeshStandardMaterial> | undefined;
  const up = new Vector3(0, 1, 0);
  const start = new Vector3();
  const end = new Vector3();
  const direction = new Vector3();
  const midpoint = new Vector3();
  const edgeScale = new Vector3();
  const edgeRotation = new Quaternion();

  const modelAnchor = stage.querySelector<HTMLElement>('[data-turnstile-turns]');
  const model = modelAnchor ? createTurnstileModel() : null;
  if (model) scene.add(model.object);
  let modelTarget = 0;
  let modelStart = 0;
  let modelStarted = 0;
  let modelDuration = 0;
  let blockedEvent: string | undefined;
  let blockedAt = -Infinity;

  let frame = 0;
  let animationStart = 0;
  let animationDuration = 0;
  let width = 0;
  let height = 0;
  let available = true;
  let visible = true;
  let moving = false;
  const measuring =
    import.meta.env.DEV && new URLSearchParams(window.location.search).has('measure3d');
  const renderTimes: number[] = [];
  const frameIntervals: number[] = [];
  const syncTimes: number[] = [];
  let lastFrame = 0;
  let firstFrameMs: number | undefined;
  let maxCalls = 0;

  function sample(values: number[], value: number) {
    values.push(value);
    if (values.length > 300) values.shift();
  }

  function summary(values: number[]) {
    const ordered = [...values].sort((a, b) => a - b);
    return {
      count: ordered.length,
      p50: +(ordered[Math.floor((ordered.length - 1) * 0.5)] ?? 0).toFixed(2),
      p95: +(ordered[Math.floor((ordered.length - 1) * 0.95)] ?? 0).toFixed(2),
    };
  }

  function schedule() {
    if (available && visible && !frame) frame = requestAnimationFrame(render);
  }

  function attachment(anchor: Anchor | undefined, length: number) {
    if (!anchor) return 0;
    const { half } = anchor;
    const distance = anchor.sphere
      ? half.x
      : Math.min(
          half.x / Math.abs(direction.x),
          half.y / Math.abs(direction.y),
          half.z / Math.abs(direction.z),
        ) * 0.88;
    return Math.min(length * 0.46, Math.max(0, distance - 0.8));
  }

  function drawEdges(bounds: DOMRect, progress: number) {
    const mesh = edgeMesh;
    pulse.visible = false;
    if (!mesh) return;
    edges.forEach((line, index) => {
      const from = anchors.get(line.dataset.depthFrom ?? '');
      const to = anchors.get(line.dataset.depthTo ?? '');
      const matrix = from && to ? null : line.getScreenCTM();
      if ((!matrix && (!from || !to)) || line.hasAttribute('data-depth-hide')) {
        mesh.setMatrixAt(index, transform.makeScale(0, 0, 0));
        arrowMesh?.setMatrixAt(index, transform);
        return;
      }
      const forwardArrow = line.hasAttribute('data-depth-arrow');
      if (from) start.copy(from.center);
      else if (matrix) project(start, matrix, line.x1.baseVal.value, line.y1.baseVal.value, -10);
      if (to) end.copy(to.center);
      else if (matrix)
        project(end, matrix, line.x2.baseVal.value, line.y2.baseVal.value, from?.center.z ?? -10);
      if (forwardArrow) {
        start.z += (from?.half.z ?? 0) * 0.37;
        end.z += (to?.half.z ?? from?.half.z ?? 0) * 0.37;
      }
      direction.subVectors(end, start);
      const fullLength = direction.length();
      direction.normalize();
      start.addScaledVector(direction, attachment(from, fullLength));
      end.addScaledVector(direction, -attachment(to, fullLength));
      const size = start.distanceTo(end);
      edgeRotation.setFromUnitVectors(up, direction);
      const diameter =
        line.hasAttribute('data-active') || line.hasAttribute('data-tone') ? 3.1 : 2.05;
      const arrowLength = forwardArrow ? Math.min(size * 0.25, 9) : 0;
      edgeScale.set(diameter, size - arrowLength * 0.75, diameter);
      midpoint.copy(start).addScaledVector(direction, edgeScale.y / 2);
      mesh.setMatrixAt(index, transform.compose(midpoint, edgeRotation, edgeScale));
      if (arrowMesh) {
        midpoint.copy(end).addScaledVector(direction, -arrowLength / 2);
        edgeScale.set(8 * Number(forwardArrow), arrowLength, 8 * Number(forwardArrow));
        arrowMesh.setMatrixAt(index, transform.compose(midpoint, edgeRotation, edgeScale));
      }
      if (line.dataset.depthSignal && !pulse.visible && size > 5 && progress < 1) {
        const t = line.dataset.depthSignal === 'reverse' ? 1 - progress : progress;
        pulse.position.copy(start).lerp(end, 0.07 + t * 0.86);
        pulse.quaternion.copy(edgeRotation);
        pulse.scale.set(diameter + 1.8, Math.min(size * 0.2, 13), diameter + 1.8);
        pulse.visible = true;
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (arrowMesh) arrowMesh.instanceMatrix.needsUpdate = true;

    function project(point: Vector3, matrix: DOMMatrix, x: number, y: number, z: number) {
      point.set(
        matrix.a * x + matrix.c * y + matrix.e - bounds.left,
        bounds.bottom - (matrix.b * x + matrix.d * y + matrix.f),
        z,
      );
    }
  }

  function drawSurfaces(bounds: DOMRect, eased: number) {
    for (const [shape, { mesh, trim, surfaces }] of batches) {
      if (!mesh) continue;
      surfaces.forEach((surface, index) => {
        const rect = surface.element.getBoundingClientRect();
        const size = Math.min(rect.width, rect.height);
        const centerX = rect.left - bounds.left + rect.width / 2;
        const centerY = bounds.bottom - rect.bottom + rect.height / 2;
        const activity = surface.startActivity + (surface.activity - surface.startActivity) * eased;
        surface.displayedActivity = activity;
        const terrain = shape === 'wall' || shape === 'tile' || shape === 'pin';
        // Rotated shapes were normalized before instancing. Terrain uses an
        // inset footprint, independent of height, color, camera or lighting.
        const fit = terrain ? 0.86 : shape === 'orb' ? 0.94 + activity * 0.055 : 0.98;
        const projectedWidth = shape === 'orb' ? size * fit : rect.width * fit;
        const projectedHeight =
          shape === 'orb' ? projectedWidth : rect.height * (shape === 'beam' ? 1 : fit);
        const volume =
          shape === 'orb' ? projectedWidth : Math.min(rect.width * (0.4 + activity * 0.13), 42);
        const layer = surface.layer + (shape === 'orb' ? activity * 5 : 0);
        transform
          .makeScale(projectedWidth, projectedHeight, volume)
          .setPosition(centerX, centerY, layer);
        mesh.setMatrixAt(index, transform);
        if (trim) trim.setMatrixAt(index, transform);
        if (surface.node) {
          let anchor = anchors.get(surface.node);
          if (!anchor) {
            anchor = { center: new Vector3(), half: new Vector3(), sphere: shape === 'orb' };
            anchors.set(surface.node, anchor);
          }
          anchor.center.set(centerX, centerY, layer);
          anchor.half.set(projectedWidth / 2, projectedHeight / 2, volume / 2);
        }
        surface.displayedColor.copy(surface.startColor).lerp(surface.color, eased);
        mesh.setColorAt(index, surface.displayedColor);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      if (trim) trim.instanceMatrix.needsUpdate = true;
    }
  }

  function render(now: number) {
    frame = 0;
    if (!available || !visible || !canvas.clientWidth || !canvas.clientHeight) return;
    const began = measuring ? performance.now() : 0;
    if (width !== canvas.clientWidth || height !== canvas.clientHeight) {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      camera.right = width;
      camera.top = height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    }

    const bounds = canvas.getBoundingClientRect();
    const progress =
      animationDuration === 0 ? 1 : Math.min(1, (now - animationStart) / animationDuration);
    drawSurfaces(bounds, 1 - (1 - Math.max(0, progress)) ** 3);
    drawEdges(bounds, progress);

    let modelProgress = 1;
    let blockedProgress = 1;
    if (modelAnchor && model) {
      const rect = modelAnchor.getBoundingClientRect();
      const scale = Math.min(
        (rect.width * 0.84) / model.size.x,
        (rect.height * 0.87) / model.size.y,
        240,
      );
      model.object.visible = scale > 0;
      model.object.scale.setScalar(scale);
      model.object.position.set(
        rect.left - bounds.left + rect.width * 0.5 - model.center.x * scale,
        bounds.bottom - rect.bottom + rect.height / 2 - model.center.y * scale,
        0,
      );
      modelProgress = modelDuration === 0 ? 1 : Math.min(1, (now - modelStarted) / modelDuration);
      const t = Math.max(0, modelProgress);
      const easing = t * t * (3 - 2 * t);
      model.rotor.rotation.y = modelStart + (modelTarget - modelStart) * easing;
      blockedProgress = Math.max(0, Math.min(1, (now - blockedAt) / 300));
      model.setBlockedPulse(Math.sin(blockedProgress * Math.PI));
      if (measuring) canvas.dataset.turnstileAngle = String(model.rotor.rotation.y);
    }

    renderer.render(scene, camera);
    if (!stage.dataset.renderer) {
      stage.dataset.renderer = 'webgl';
      schedule();
    }
    const active = (moving && progress < 1) || modelProgress < 1 || blockedProgress < 1;
    if (measuring) {
      const ended = performance.now();
      firstFrameMs ??= ended - mountedAt;
      sample(renderTimes, ended - began);
      if (lastFrame) sample(frameIntervals, now - lastFrame);
      lastFrame = active ? now : 0;
      maxCalls = Math.max(maxCalls, renderer.info.render.calls);
      canvas.dataset.depthMetrics = JSON.stringify({
        firstFrameMs: +firstFrameMs.toFixed(1),
        maxCalls,
        render: summary(renderTimes),
        sync: summary(syncTimes),
        frameInterval: summary(frameIntervals),
      });
    }
    if (active) schedule();
  }

  function instances(geometry: BufferGeometry, material: MeshStandardMaterial, count: number) {
    const capacity = 2 ** Math.ceil(Math.log2(Math.max(8, count)));
    const mesh = new InstancedMesh(geometry, material, capacity);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    scene.add(mesh);
    return mesh;
  }

  function remove(mesh?: InstancedMesh) {
    if (!mesh) return;
    scene.remove(mesh);
    mesh.dispose();
  }

  function updateBatch(batch: Batch) {
    const count = batch.surfaces.length;
    if (count > (batch.mesh?.instanceMatrix.count ?? 0)) {
      remove(batch.mesh);
      remove(batch.trim);
      batch.mesh = instances(batch.geometry, materials.body, count);
      if (batch.trimGeometry) batch.trim = instances(batch.trimGeometry, materials.trim, count);
    }
    if (!batch.mesh) return;
    batch.mesh.count = count;
    const trim = batch.trim;
    if (trim) {
      trim.count = count;
      batch.surfaces.forEach(({ trimColor }, index) => trim.setColorAt(index, trimColor));
      if (trim.instanceColor) trim.instanceColor.needsUpdate = true;
    }
  }

  function syncEdges() {
    edges = Array.from(stage.querySelectorAll<SVGLineElement>('[data-depth-edge]'));
    if (edges.length > (edgeMesh?.instanceMatrix.count ?? 0)) {
      remove(edgeMesh);
      edgeMesh = instances(edgeGeometry, materials.cable, edges.length);
    }
    if (
      edges.some((edge) => edge.hasAttribute('data-depth-arrow')) &&
      edges.length > (arrowMesh?.instanceMatrix.count ?? 0)
    ) {
      remove(arrowMesh);
      arrowMesh = instances(arrowGeometry, materials.cable, edges.length);
    }
    if (arrowMesh) arrowMesh.count = edges.length;
    if (!edgeMesh) return;
    const mesh = edgeMesh;
    mesh.count = edges.length;
    edges.forEach((edge, index) => {
      const color = new Color(
        getComputedStyle(edge).getPropertyValue('--depth-edge-ink').trim() || '#62587d',
      );
      mesh.setColorAt(index, color);
      arrowMesh?.setColorAt(index, color);
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    if (arrowMesh?.instanceColor) arrowMesh.instanceColor.needsUpdate = true;
  }

  function sync(durationMs: number) {
    const began = measuring ? performance.now() : 0;
    const next = new Map<Element, Surface>();
    anchors.clear();
    moving =
      !!stage.querySelector('[data-motion-node]') &&
      stage.getAnimations({ subtree: true }).length > 0;
    for (const batch of batches.values()) batch.surfaces = [];
    for (const element of stage.querySelectorAll('[data-depth-shape]')) {
      const shape = element.getAttribute('data-depth-shape') as DepthShape;
      let batch = batches.get(shape);
      if (!batch) {
        batch = {
          geometry: createDepthGeometry(shape),
          trimGeometry: createDepthTrim(shape),
          surfaces: [],
        };
        batches.set(shape, batch);
      }
      const { body: color, trim: trimColor } = instrumentColors(element);
      const activity = Number(element.getAttribute('data-depth')) || 0;
      const startActivity = previous.get(element)?.displayedActivity ?? activity;
      const startColor = previous.get(element)?.displayedColor ?? color;
      moving ||= Math.abs(startActivity - activity) > 0.01 || !startColor.equals(color);
      const surface = {
        element,
        color,
        startColor,
        trimColor,
        displayedColor: startColor.clone(),
        activity,
        startActivity,
        displayedActivity: startActivity,
        layer: Number(element.getAttribute('data-depth-layer')) || 0,
        node: element.getAttribute('data-depth-node'),
      };
      batch.surfaces.push(surface);
      next.set(element, surface);
    }
    previous = next;
    for (const batch of batches.values()) updateBatch(batch);
    syncEdges();
    moving ||= edges.some((edge) => edge.hasAttribute('data-depth-signal'));
    animationStart = performance.now();
    animationDuration = reducedMotion ? 0 : durationMs;

    if (modelAnchor && model) {
      const indicator =
        getComputedStyle(modelAnchor).getPropertyValue('--depth-indicator').trim() || '#ffc471';
      model.setIndicator(new Color(indicator));
      const nextBlocked = modelAnchor.dataset.blockedEvent;
      if (durationMs && !reducedMotion && nextBlocked && blockedEvent !== nextBlocked) {
        blockedAt = animationStart;
      }
      blockedEvent = nextBlocked;
      const target = ((Number(modelAnchor.dataset.turnstileTurns) || 0) * Math.PI * 2) / 3;
      if (target !== modelTarget) {
        modelStart = model.rotor.rotation.y;
        modelDuration = reducedMotion || durationMs === 0 || target < modelTarget ? 0 : 540;
        modelTarget = target;
        modelStarted = animationStart;
      }
    }
    if (measuring) sample(syncTimes, performance.now() - began);
    schedule();
  }

  function contextLost(event: Event) {
    event.preventDefault();
    available = false;
    delete stage.dataset.renderer;
  }

  function contextRestored() {
    available = true;
    sync(0);
  }

  const resize = new ResizeObserver(schedule);
  const theme = new MutationObserver(() => sync(0));
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  });
  resize.observe(stage);
  if (modelAnchor) resize.observe(modelAnchor);
  theme.observe(document.documentElement, { attributeFilter: ['class'] });
  intersection.observe(stage);
  stage.addEventListener('scroll', schedule, true);
  canvas.addEventListener('webglcontextlost', contextLost);
  canvas.addEventListener('webglcontextrestored', contextRestored);

  return {
    sync,
    dispose() {
      cancelAnimationFrame(frame);
      resize.disconnect();
      theme.disconnect();
      intersection.disconnect();
      stage.removeEventListener('scroll', schedule, true);
      canvas.removeEventListener('webglcontextlost', contextLost);
      canvas.removeEventListener('webglcontextrestored', contextRestored);
      delete stage.dataset.renderer;
      for (const batch of batches.values()) {
        batch.mesh?.dispose();
        batch.trim?.dispose();
        batch.geometry.dispose();
        batch.trimGeometry?.dispose();
      }
      edgeMesh?.dispose();
      arrowMesh?.dispose();
      edgeGeometry.dispose();
      arrowGeometry.dispose();
      Object.values(materials).forEach((material) => material.dispose());
      model?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
