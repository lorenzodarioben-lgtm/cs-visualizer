/** Shapes the home page swarm can take. Each one is a real structure from the matching room. */
export type Formation = {
  /** x, y, z, width, height, depth, yaw, shade (0-1) for every piece. */
  data: Float32Array;
};

export const STRIDE = 8;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

type Write = (
  i: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  yaw: number,
  shade: number,
) => void;

function build(count: number, fill: (write: Write) => void): Formation {
  const data = new Float32Array(count * STRIDE);
  fill((i, ...values) => {
    if (i < count) data.set(values, i * STRIDE);
  });
  return { data };
}

/** Slot k of the sunflower disc the hero is sorted on. */
export function sunflower(k: number, count: number): [number, number, number] {
  const radius = 11.4 * Math.sqrt((k + 0.5) / count);
  const angle = k * GOLDEN;
  return [Math.cos(angle) * radius, Math.sin(angle) * radius, angle];
}

function random(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** Rows of bars, each caught at a different moment of being sorted. */
function staircase(count: number) {
  const rows = Math.round(Math.sqrt(count / 1.6));
  const columns = Math.floor(count / rows);
  return build(count, (write) => {
    const next = random(7);
    for (let i = 0; i < count; i++) {
      const row = Math.min(rows - 1, Math.floor(i / columns));
      const column = i - row * columns;
      const progress = row / (rows - 1);
      const sorted = column / columns;
      const chaos = next();
      const value =
        column / columns < progress * 1.15 ? sorted : sorted * progress + chaos * (1 - progress);
      const h = 0.25 + value * 6.4;
      const x = (column / columns - 0.5) * 21;
      const z = (row / rows - 0.5) * 15;
      write(i, x, h / 2, z, (21 / columns) * 0.78, h, (15 / rows) * 0.62, 0, value);
    }
  });
}

/** Clusters joined by strings of beads. */
function network(count: number) {
  const nodes: [number, number, number, number][] = [
    [0, 5.4, 0, 2.3],
    [-7.4, 7.4, -1.4, 1.5],
    [-6, 2.2, 3, 1.6],
    [6.4, 8.2, -2, 1.5],
    [7.6, 3, 2.2, 1.7],
    [1.2, 10.2, -3, 1.2],
    [1.4, 1.6, 4.4, 1.3],
    [-10.8, 4.4, 1.6, 1],
    [11.2, 6.2, 0.2, 1],
  ];
  const links = [
    [0, 1],
    [0, 2],
    [0, 3],
    [0, 4],
    [0, 5],
    [0, 6],
    [1, 7],
    [2, 7],
    [3, 8],
    [4, 8],
    [1, 5],
    [3, 5],
    [2, 6],
  ];
  return build(count, (write) => {
    const beads = Math.floor(count * 0.24);
    const total = nodes.reduce((sum, node) => sum + node[3] ** 2, 0);
    let i = 0;
    nodes.forEach(([x, y, z, r], n) => {
      const share =
        n === nodes.length - 1 ? count - beads - i : Math.floor(((count - beads) * r * r) / total);
      for (let k = 0; k < share; k++, i++) {
        const v = 1 - (2 * (k + 0.5)) / share;
        const flat = Math.sqrt(1 - v * v);
        const a = k * GOLDEN;
        const size = r * 0.235;
        write(
          i,
          x + Math.cos(a) * flat * r,
          y + v * r,
          z + Math.sin(a) * flat * r,
          size,
          size,
          size,
          -a,
          n / (nodes.length - 1),
        );
      }
    });
    for (let k = 0; i < count; k++, i++) {
      const [from, to] = links[k % links.length];
      const lane = Math.floor(k / links.length);
      const t = (lane + 0.5) / Math.ceil(beads / links.length);
      const a = nodes[from];
      const b = nodes[to];
      const at = (axis: number) => a[axis] + (b[axis] - a[axis]) * t;
      write(i, at(0), at(1), at(2), 0.17, 0.17, 0.17, 0, 0.5);
    }
  });
}

/** A maze from above, with the way through it raised and lit. */
function maze(count: number) {
  const size = Math.floor(Math.sqrt(count));
  const cells = size % 2 ? size : size - 1;
  const open = new Set<number>();
  const from = new Map<number, number>();
  const next = random(23);
  const id = (row: number, col: number) => row * cells + col;
  const stack = [id(1, 1)];
  open.add(stack[0]);
  while (stack.length) {
    const cell = stack[stack.length - 1];
    const row = Math.floor(cell / cells);
    const col = cell % cells;
    const ways = [
      [0, 2],
      [2, 0],
      [0, -2],
      [-2, 0],
    ].filter(([r, c]) => {
      const nr = row + r;
      const nc = col + c;
      return nr > 0 && nc > 0 && nr < cells - 1 && nc < cells - 1 && !open.has(id(nr, nc));
    });
    if (!ways.length) {
      stack.pop();
      continue;
    }
    const [r, c] = ways[Math.floor(next() * ways.length)];
    const wall = id(row + r / 2, col + c / 2);
    const cellAfter = id(row + r, col + c);
    open.add(wall).add(cellAfter);
    from.set(wall, cell);
    from.set(cellAfter, wall);
    stack.push(cellAfter);
  }
  const route = new Set<number>();
  for (let at: number | undefined = id(cells - 2, cells - 2); at !== undefined; at = from.get(at))
    route.add(at);
  return build(count, (write) => {
    const pitch = 19 / cells;
    for (let i = 0; i < count; i++) {
      if (i >= cells * cells) {
        // Spare pieces wait under the board.
        write(i, 0, 0.05, 0, 0.02, 0.02, 0.02, 0, 0);
        continue;
      }
      const row = Math.floor(i / cells);
      const col = i % cells;
      const wall = !open.has(i);
      const lit = route.has(i);
      const h = wall ? 1 + next() * 0.9 : lit ? 0.62 : 0.12;
      const x = (col - (cells - 1) / 2) * pitch;
      const z = (row - (cells - 1) / 2) * pitch;
      write(i, x, h / 2, z, pitch * 0.94, h, pitch * 0.94, 0, lit ? 1 : wall ? 0.32 : 0.02);
    }
  });
}

/** Five tiers. Every parent is one block built from many. */
function pyramid(count: number) {
  const levels = 5;
  const blocks = 2 ** levels - 1;
  return build(count, (write) => {
    let i = 0;
    for (let block = 0; block < blocks; block++) {
      const level = Math.floor(Math.log2(block + 1));
      const columns = 2 ** level;
      const share = Math.floor(count / levels / columns);
      const side = Math.max(1, Math.floor(Math.cbrt(share)));
      const edge = [3, 2.5, 1.9, 1.35, 0.92][level];
      const x = ((block + 1 - columns + 0.5) / columns - 0.5) * 21;
      const y = 11.4 - level * 2.45;
      const piece = edge / side;
      for (let k = 0; k < share && i < count; k++, i++) {
        const inside = k < side ** 3;
        const a = k % side;
        const b = Math.floor(k / side) % side;
        const c = Math.floor(k / (side * side));
        const at = (n: number) => (n - (side - 1) / 2) * piece;
        if (inside)
          write(
            i,
            x + at(a),
            y + at(b),
            at(c),
            piece * 0.93,
            piece * 0.93,
            piece * 0.93,
            0,
            1 - level / 4,
          );
        else {
          // The rest become the branch up to the parent.
          const t = (k - side ** 3 + 0.5) / Math.max(1, share - side ** 3);
          const parent = (block - 1) >> 1;
          const up = Math.max(0, level - 1);
          const wide = 2 ** up;
          const px = level ? ((parent + 1 - wide + 0.5) / wide - 0.5) * 21 : x;
          write(
            i,
            x + (px - x) * t,
            y + (level ? 2.45 * t : 0),
            0,
            0.13,
            0.13,
            0.13,
            0,
            1 - level / 4,
          );
        }
      }
    }
    for (; i < count; i++) write(i, 0, 11.4, 0, 0.02, 0.02, 0.02, 0, 1);
  });
}

/** Interlocked links running across the room. */
function chain(count: number) {
  const links = 7;
  const share = Math.floor(count / links);
  return build(count, (write) => {
    const around = Math.floor(share / 4);
    for (let i = 0; i < count; i++) {
      const link = Math.min(links - 1, Math.floor(i / share));
      const k = i - link * share;
      const a = (Math.floor(k / 4) / around) * Math.PI * 2;
      const tube = ((k % 4) / 4) * Math.PI * 2 + 0.4;
      const r = 1.72 + Math.cos(tube) * 0.34;
      const lx = Math.cos(a) * r * 1.42;
      const ly = Math.sin(a) * r;
      const lz = Math.sin(tube) * 0.34;
      const flip = link % 2;
      const x = (link - (links - 1) / 2) * 3.5 + lx;
      const y = 5 + (flip ? lz : ly) + Math.sin(link * 0.9) * 0.9;
      write(i, x, y, flip ? ly : lz, 0.36, 0.36, 0.36, 0, link / (links - 1));
    }
  });
}

/** Two rings, two states, and the arcs that lead from one to the other. */
function machine(count: number) {
  return build(count, (write) => {
    const ring = Math.floor(count * 0.36);
    for (let i = 0; i < count; i++) {
      if (i < ring * 2) {
        const side = i < ring ? -1 : 1;
        const k = i % ring;
        const layer = k % 8;
        const a = (Math.floor(k / 8) / Math.floor(ring / 8)) * Math.PI * 2;
        const r = 3.1 + (layer % 2) * 0.46;
        const y = 0.3 + Math.floor(layer / 2) * (side < 0 ? 0.92 : 0.4);
        write(
          i,
          side * 6.6 + Math.cos(a) * r,
          y,
          Math.sin(a) * r,
          0.4,
          side < 0 ? 0.84 : 0.34,
          0.4,
          -a,
          side < 0 ? 0 : 1,
        );
      } else {
        const k = i - ring * 2;
        const half = Math.floor((count - ring * 2) / 2);
        const back = k >= half;
        const t = (k % half) / half;
        const bow = Math.sin(t * Math.PI);
        const lane = (k % 3) - 1;
        write(
          i,
          (t - 0.5) * 13.2,
          back ? 0.2 + bow * 0.3 : 3.6 + bow * 6,
          (back ? 3.4 + bow * 3 : -bow) + lane * 0.32,
          0.24,
          0.24,
          0.24,
          0,
          0.5,
        );
      }
    }
  });
}

export function createFormations(count: number): Formation[] {
  return [
    staircase(count),
    network(count),
    maze(count),
    pyramid(count),
    chain(count),
    machine(count),
  ];
}
