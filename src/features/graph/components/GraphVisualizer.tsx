import { DiceFive } from '../../../components/icons';
import { useCallback, useMemo, useState } from 'react';
import { ControlButton } from '../../../components/controls/ControlButton';
import { HeadlineChoice, SegmentedControl } from '../../../components/controls/SegmentedControl';
import { Lab } from '../../../components/lab/Lab';
import { Legend } from '../../../components/lab/Legend';
import { Transport } from '../../../components/lab/Transport';
import {
  speedToDelayMs,
  useAnimationController,
} from '../../../lib/animation/useAnimationController';
import type { Tone } from '../../../stage/palette';
import { GRAPH_EXAMPLES } from '../algorithms/graphExamples';
import { generateTraversalSteps } from '../algorithms/traversalAlgorithms';
import type { GraphExample, TraversalMode, TraversalStep } from '../graphTypes';

const PSEUDOCODE: Record<TraversalMode, string[]> = {
  bfs: [
    'queue.enqueue(start)',
    'while queue is not empty',
    '  current = queue.dequeue()',
    '  visit current',
    '  for each neighbor',
    '    if unvisited: mark and enqueue',
  ],
  dfs: [
    'stack.push(start)',
    'while stack is not empty',
    '  current = stack.pop()',
    '  visit current',
    '  for each neighbor',
    '    if unvisited: push neighbor',
  ],
};

const FACTS = {
  bfs: {
    concept:
      'BFS explores level by level using a queue. It is ideal for shortest paths in unweighted graphs.',
    useCases: ['Unweighted shortest path', 'Broadcast search', 'Web crawling by distance'],
  },
  dfs: {
    concept:
      'DFS explores as far as possible down one branch using a stack, then backtracks to the last choice.',
    useCases: ['Cycle detection', 'Topological sorting foundation', 'Backtracking problems'],
  },
};

const MODES = [
  { value: 'bfs', label: 'Breadth', note: 'level by level' },
  { value: 'dfs', label: 'Depth', note: 'branch by branch' },
] as const;

const LEGEND = [
  { label: 'Current', tone: 'pivot' },
  { label: 'Waiting', tone: 'compare' },
  { label: 'Finished', tone: 'done' },
] as const;

const toneOf = ({ codeLine }: TraversalStep): Tone =>
  codeLine === 3 ? 'pivot' : codeLine === 6 ? 'compare' : codeLine === 2 ? 'done' : 'idle';
const pitchOf = ({ output, frontier }: TraversalStep) =>
  (output.length + frontier.length * 0.5) / 16;

export function GraphVisualizer() {
  const [exampleId, setExampleId] = useState('constellation');
  const [mode, setMode] = useState<TraversalMode>('bfs');
  const [startNode, setStartNode] = useState('A');
  const [speed, setSpeed] = useState(58);
  const graph = GRAPH_EXAMPLES.find((example) => example.id === exampleId) ?? GRAPH_EXAMPLES[0];

  const steps = useMemo(
    () => generateTraversalSteps(graph, startNode, mode),
    [graph, mode, startNode],
  );
  const pace = speedToDelayMs(speed);
  const controller = useAnimationController<TraversalStep>(steps, pace);
  const current = controller.currentStep ?? steps[0];
  const title = mode === 'bfs' ? 'Breadth-first search' : 'Depth-first search';
  const onPick = useCallback((id: string) => setStartNode(id), []);
  const scene = useMemo(
    () => ({ graph, step: current, pace, onPick }),
    [current, graph, onPick, pace],
  );

  return (
    <Lab
      room="graph"
      title={title}
      description="Pick a node to start from. The line at the front is the real queue or stack."
      sign={mode}
      scene={scene}
      narration={current.description}
      pseudocode={PSEUDOCODE[mode]}
      activeLine={current.codeLine}
      facts={{
        ...FACTS[mode],
        timeComplexity: 'O(V + E)',
        spaceComplexity: 'O(V)',
        edgeCases: ['Disconnected components', 'Cycles', 'Missing start node'],
      }}
      picture={`${title} on the ${graph.label} graph, step ${controller.currentStepIndex + 1} of ${steps.length}`}
      flat={<GraphCanvas graph={graph} step={current} onPick={onPick} />}
      overlay={
        <>
          <Legend items={LEGEND} />
          <p className="readout">
            Visited: <b>{current.output.join(' ') || 'none yet'}</b>
          </p>
        </>
      }
      controls={
        <>
          <HeadlineChoice label="Traversal" value={mode} options={MODES} onChange={setMode} />
          <SegmentedControl
            label="Graph"
            value={exampleId}
            options={GRAPH_EXAMPLES.map(({ id, label }) => ({ value: id, label }))}
            onChange={(id) => {
              const next = GRAPH_EXAMPLES.find((item) => item.id === id) ?? GRAPH_EXAMPLES[0];
              setExampleId(next.id);
              setStartNode(next.nodes[0].id);
            }}
          />
          <SegmentedControl
            label="Start node"
            value={startNode}
            options={graph.nodes.map(({ id, label }) => ({ value: id, label }))}
            onChange={setStartNode}
          />
          <ControlButton
            onClick={() => {
              const others = graph.nodes.filter(({ id }) => id !== startNode);
              setStartNode(others[Math.floor(Math.random() * others.length)].id);
            }}
          >
            <DiceFive size={19} weight="fill" aria-hidden="true" /> Random start
          </ControlButton>
        </>
      }
      dock={
        <Transport
          room="graph"
          controller={controller}
          steps={steps}
          toneOf={toneOf}
          pitchOf={pitchOf}
          speed={speed}
          onSpeedChange={setSpeed}
        />
      }
    />
  );
}

function GraphCanvas({
  graph,
  step,
  onPick,
}: {
  graph: GraphExample;
  step: TraversalStep;
  onPick: (id: string) => void;
}) {
  const nodes = Object.fromEntries(graph.nodes.map((node) => [node.id, node]));
  return (
    <svg
      viewBox="0 0 520 340"
      role="img"
      aria-label="Graph traversal canvas"
      className="flat graph-canvas"
    >
      {graph.edges.map(({ from, to }) => {
        const live =
          (step.currentNode === from && step.frontier.includes(to)) ||
          (step.currentNode === to && step.frontier.includes(from));
        return (
          <line
            key={`${from}-${to}`}
            x1={nodes[from].x}
            y1={nodes[from].y}
            x2={nodes[to].x}
            y2={nodes[to].y}
            className="edge"
            data-active={live || undefined}
          />
        );
      })}
      {graph.nodes.map((node) => {
        const tone: Tone =
          step.currentNode === node.id
            ? 'pivot'
            : step.completed.includes(node.id)
              ? 'done'
              : step.frontier.includes(node.id)
                ? 'compare'
                : 'idle';
        return (
          <g className="node" data-tone={tone} key={node.id} onClick={() => onPick(node.id)}>
            <circle cx={node.x} cy={node.y} r="22" />
            <text x={node.x} y={node.y} textAnchor="middle" dominantBaseline="central">
              {node.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
