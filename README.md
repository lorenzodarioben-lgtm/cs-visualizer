<div align="center">

<h1><a href="https://cs-visualizer-three.vercel.app/"><img src="docs/media/banner.svg" width="100%" alt="CS Visualizer. Watch algorithms think." /></a></h1>

**An interactive 3D playground for data structures and algorithms.**<br />
Play, pause, rewind and poke six of them, with every step explained as it happens.

[![CI](https://github.com/lorenzodarioben-lgtm/cs-visualizer/actions/workflows/ci.yml/badge.svg)](https://github.com/lorenzodarioben-lgtm/cs-visualizer/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/lorenzodarioben-lgtm/cs-visualizer?color=ff4a26)](https://github.com/lorenzodarioben-lgtm/cs-visualizer/releases/latest)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![Three.js WebGL 2](https://img.shields.io/badge/Three.js-WebGL_2-2433ff?logo=threedotjs&logoColor=white)
[![144 tests passing](https://img.shields.io/badge/tests-144_passing-44cc11?logo=vitest&logoColor=white)](docs/testing.md)
[![MIT license](https://img.shields.io/badge/license-MIT-007ec6)](LICENSE)

[![Open the live site](https://img.shields.io/badge/Open_the_live_site-ffe01a?style=for-the-badge&logo=vercel&logoColor=black)](https://cs-visualizer-three.vercel.app/)
[![Watch in 1080p 60 fps](https://img.shields.io/badge/Watch_in_1080p_60_fps-ff4a26?style=for-the-badge)](https://cs-visualizer-three.vercel.app/demo.mp4)
[![How it is built](https://img.shields.io/badge/How_it_is_built-2433ff?style=for-the-badge)](docs/architecture.md)

<a href="https://cs-visualizer-three.vercel.app/">
  <img src="docs/media/demo.webp" width="100%" alt="A tour of CS Visualizer. 1,600 blocks sort themselves and pour into each data structure, five sorts race, a graph is traversed, a maze is solved, the lights go out, and a turnstile takes a coin." />
</a>

<sub>The banner at the top is a real run too: 317 steps from the same quicksort the site uses.</sub>

</div>

## Six rooms

Every algorithm has a room of its own colour. Pick another and its colour floods in from where you clicked, while the pieces you were watching fly over and become the next structure.

<table>
  <tr>
    <td width="50%"><a href="https://cs-visualizer-three.vercel.app/#/sorting"><img src="docs/media/sorting.webp" alt="Five sorting algorithms racing on the same array" /></a></td>
    <td width="50%"><a href="https://cs-visualizer-three.vercel.app/#/graph"><img src="docs/media/graph.webp" alt="Breadth-first search lighting up a graph, with its queue on the floor" /></a></td>
  </tr>
  <tr>
    <td valign="top"><b>Sorting.</b> Bubble, selection, insertion, merge and quick. Drag a bar to change its value, type your own array, or race all five.<br /><br /><a href="https://cs-visualizer-three.vercel.app/#/sorting"><img src="https://img.shields.io/badge/Open_sorting-2433ff?style=for-the-badge" alt="Open sorting" /></a></td>
    <td valign="top"><b>Graph traversal.</b> Breadth-first or depth-first from any node you click, with the real queue or stack on the floor.<br /><br /><a href="https://cs-visualizer-three.vercel.app/#/graph"><img src="https://img.shields.io/badge/Open_graphs-ff5530?style=for-the-badge" alt="Open graphs" /></a></td>
  </tr>
  <tr>
    <td><a href="https://cs-visualizer-three.vercel.app/#/pathfinding"><img src="docs/media/pathfinding.webp" alt="A* finding its way through a maze" /></a></td>
    <td><a href="https://cs-visualizer-three.vercel.app/#/heap"><img src="docs/media/heap.webp" alt="A heap comparing a parent with its children in the dark" /></a></td>
  </tr>
  <tr>
    <td valign="top"><b>Pathfinding.</b> Draw walls and heavy ground straight onto the board, carve a maze, then compare A*, Dijkstra and BFS.<br /><br /><a href="https://cs-visualizer-three.vercel.app/#/pathfinding"><img src="https://img.shields.io/badge/Open_pathfinding-c4f135?style=for-the-badge" alt="Open pathfinding" /></a></td>
    <td valign="top"><b>Heap.</b> Min or max. Insert, extract, peek and heapify, as a tree in the air and as the array it lives in.<br /><br /><a href="https://cs-visualizer-three.vercel.app/#/heap"><img src="https://img.shields.io/badge/Open_heaps-ffb01f?style=for-the-badge" alt="Open heaps" /></a></td>
  </tr>
  <tr>
    <td><a href="https://cs-visualizer-three.vercel.app/#/linked-list"><img src="docs/media/linked-list.webp" alt="A linked list being reversed, one pointer at a time" /></a></td>
    <td><a href="https://cs-visualizer-three.vercel.app/#/state-machine"><img src="docs/media/state-machine.webp" alt="A turnstile moving from locked to unlocked" /></a></td>
  </tr>
  <tr>
    <td valign="top"><b>Linked list.</b> Insert, delete, search and reverse, and watch every pointer change hands.<br /><br /><a href="https://cs-visualizer-three.vercel.app/#/linked-list"><img src="https://img.shields.io/badge/Open_linked_lists-ff93cc?style=for-the-badge" alt="Open linked lists" /></a></td>
    <td valign="top"><b>State machine.</b> A working turnstile. Click the coin slot, shove an arm, follow the transition table.<br /><br /><a href="https://cs-visualizer-three.vercel.app/#/state-machine"><img src="https://img.shields.io/badge/Open_the_turnstile-00c0ad?style=for-the-badge" alt="Open the turnstile" /></a></td>
  </tr>
</table>

<details>
<summary><b>How fast is each one?</b></summary>
<br />

| Algorithm              | Average    | Worst      | Good to know                                 |
| ---------------------- | ---------- | ---------- | -------------------------------------------- |
| Bubble sort            | O(n²)      | O(n²)      | O(n) if the array is already sorted          |
| Selection sort         | O(n²)      | O(n²)      | Never makes more than n − 1 swaps            |
| Insertion sort         | O(n²)      | O(n²)      | O(n) if the array is already sorted          |
| Merge sort             | O(n log n) | O(n log n) | Always the same, but needs a second array    |
| Quick sort             | O(n log n) | O(n²)      | Sorts in place; the pivot decides everything |
| BFS and DFS            | O(V + E)   | O(V + E)   | The only difference is a queue or a stack    |
| Dijkstra               | O(E log V) | O(E log V) | With a priority queue; handles heavy ground  |
| Heap insert or extract | O(log n)   | O(log n)   | Peek is O(1), heapify is O(n)                |
| Linked list search     | O(n)       | O(n)       | Inserting at the head is O(1)                |

</details>

## Take control

> [!TIP]
> Open [sorting](https://cs-visualizer-three.vercel.app/#/sorting), press **Race all five**, then drag the timeline backwards to watch five sorts undo themselves.

- **Scrub the whole run.** The timeline draws one stroke per step, coloured by what that step does. Drag it in either direction.
- **Follow the reasoning.** Each step explains itself in a sentence and points at its line of pseudocode.
- **Lights on, lights off.** Two themes for every room.
- **Grab things.** Pull a bar taller, paint a maze, click a node, push the turnstile arm.
- **3D or 2D.** Every diagram has a flat version, used automatically where WebGL 2 is missing.

| Key                | Action               |
| ------------------ | -------------------- |
| `Space`            | Play or pause        |
| `←` `→` or `H` `L` | Step back or forward |
| `R`                | Reset                |
| `1` to `6`         | Open a visualizer    |
| `0`                | Home                 |

Everything works from the keyboard, including painting the maze. `prefers-reduced-motion` is respected, and sound is optional and off by default.

## How it works

The algorithms never touch the screen. Each one is a pure function that returns its entire run as a list of steps, and everything you see is drawn from that list. That is why you can jump to any moment, play it backwards, and test the logic without a browser.

```mermaid
flowchart LR
  A["Algorithm<br/>pure function"] --> B["Steps<br/>typed list"]
  B --> C["Playback<br/>play, scrub, loop"]
  C --> D["3D room"]
  C --> E["2D diagram"]
  C --> F["Explanation<br/>and pseudocode"]
```

```ts
const steps = generateSortSteps('quick', [42, 8, 15, 4, 23]);

steps[7].description; // what is happening, in words
steps[7].codeLine; //    the line of pseudocode it belongs to
```

### Built to stay smooth

- **One canvas for the whole site.** Rooms change inside a single WebGL context, so nothing reloads between pages.
- **Shaders are compiled ahead of time**, on the driver's own threads: the first room before it appears, the rest while you look at it.
- **Blocks are instanced.** The 1,600 blocks on the home page are a single draw call.
- **Page motion uses transforms**, so scrolling never waits for layout.
- **Drawing stops when nothing moves**, and resolution adapts if a device cannot keep up.

## Run it locally

```bash
git clone https://github.com/lorenzodarioben-lgtm/cs-visualizer.git
cd cs-visualizer
npm install
npm run dev
```

Then open http://localhost:5173. You need Node 20.19 or newer. There are no API keys and no external services.

| Command           | What it does                           |
| ----------------- | -------------------------------------- |
| `npm test`        | Runs the test suite                    |
| `npm run lint`    | Checks the code with ESLint            |
| `npm run build`   | Checks types and builds for production |
| `npm run preview` | Serves the production build            |

## Find your way around

```txt
src/
  features/          one folder per algorithm: pure logic, interface, tests
  stage/             the 3D engine: camera, light, glow, springs
    worlds/          one 3D room per visualizer, plus the home page
    palette.ts       every room's colours, shared by WebGL and CSS
  components/        controls, timeline, layout, header
  lib/               playback, theme, sound, routing
```

The 144 tests cover the correctness and edge cases of every algorithm, the playback controller, and the interface itself, including keyboard use and the 2D fallback.

**Stack:** React 19, TypeScript, Three.js, Vite, hand-written GLSL and CSS, Vitest.

**More:** [architecture](docs/architecture.md), [testing](docs/testing.md), [roadmap](docs/roadmap.md), [contributing](CONTRIBUTING.md), [changelog](CHANGELOG.md).

## About

This project is a showcase of the cumulative knowledge I have gained over several units and trimesters at university, aiming for a High Distinction.

Released under the [MIT license](LICENSE).
