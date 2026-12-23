# Architecture

`cs-visualizer` is organized around one main idea: the algorithm logic should be separate from the React interface.

This keeps the project easier to test, easier to extend, and easier to explain as a portfolio project.

## Core design

Each visualizer has two layers:

1. Pure TypeScript logic
2. React UI components

The pure logic generates a list of visualization steps. The React components render those steps and let the user play, pause, reset, or step through them.

## Step generation

Instead of directly animating inside the algorithm, each algorithm returns structured step objects.

A step usually includes:

- the current data state
- what items are being compared
- what items are being swapped or visited
- a human-readable explanation
- optional pseudocode line information

This makes the animations deterministic and testable.

## Why this matters

For example, a sorting algorithm does not directly move bars on the screen. It produces a sequence of sorting states. The UI then displays those states.

This separation means:

- tests can verify algorithm correctness without a browser
- the UI can be redesigned without rewriting algorithms
- new visualizers can follow the same pattern
- debugging is easier because every animation frame is represented as data

## Shared animation controller

The visualizers use a reusable animation controller pattern for:

- play
- pause
- reset
- next step
- previous step
- speed control
- current step tracking

This avoids duplicating animation state logic across every feature.

## The stage

`src/stage` holds the 3D side. A single `Engine` owns the canvas, camera, light and
final image for the whole site. Each visualizer has a `World` that receives the current step
as plain data and moves its objects there with springs. A world never runs an algorithm.

React talks to it through `useStage`: `show(room, state)` hands over the latest step, and
`frame(insets)` says which part of the screen is free. `palette.ts` defines each room's colours
once, for both WebGL and CSS. The engine loads on demand and stops drawing when nothing moves.

### Transitions

Leaving a room hands its pieces to the next one. The new world's main `Batch` adopts as many as it
needs, so each new object starts where an old one stood, and the rest pour towards the places where
the new objects are forming. Meanwhile the colour wipe in `kit.ts` spreads from the last click, and
the camera turns in the direction of the menu.

### Light

Materials write how much a piece glows into the alpha channel of the picture. `halo.ts` spreads only
that light, in the piece's own colour, through a chain of small images that starts at a quarter of
the screen. Walls, highlights and labels never glow, and the last pass rolls off bright colours
without changing their hue.

### Smoothness

- `prepare()` compiles the first room's shaders before the first frame. `warm()` compiles all the
  others in a quiet moment, so opening a room never waits for the driver. A new material has to be
  added there too.
- Geometry is instanced, and labels share one texture.
- `pace()` lowers the resolution when frames take too long. It draws into part of the same buffer,
  so nothing is allocated again.
- Anything that moves in CSS uses transforms and opacity. Measure with observers, not during scroll.

When WebGL 2 is missing, or the visitor picks 2D, each visualizer renders its flat diagram from
the same step.

## Feature folders

The `src/features` directory contains the main visualizer modules:

- `sorting`
- `graph`
- `pathfinding`
- `heap`
- `linked-list`
- `state-machine`

Each feature keeps its own algorithms, types, components, and tests close together.

## Testing strategy

The tests focus on pure algorithm and state-generation logic.

This is intentional because pure functions are stable, deterministic, and easy to verify.

Interface tests cover routing, controls, keyboard use and the 2D diagrams. They run in jsdom, which has no WebGL.

## Extension strategy

To add a new visualizer:

1. Create a new feature folder.
2. Define the data types.
3. Write pure step-generation logic.
4. Add tests for correctness and edge cases.
5. Build the component on `Lab`, with a flat diagram.
6. Add a world in `src/stage/worlds` and a palette in `src/stage/palette.ts`.
7. Add the feature to `src/features/order.ts` and `src/features/visualizers.tsx`.
