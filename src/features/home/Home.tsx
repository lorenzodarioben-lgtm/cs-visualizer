import { ArrowRight } from '../../components/icons';
import { useEffect, useRef, useState } from 'react';
import { homeScene } from '../../stage/homeScene';
import type { RoomKey } from '../../stage/palette';
import { useStage } from '../../stage/stageContext';
import type { VisualizerKey } from '../order';

type Chapter = { key: VisualizerKey; title: string; body: string; action: string };

const CHAPTERS: Chapter[] = [
  {
    key: 'sorting',
    title: 'Sorting',
    body: 'Bubble, selection, insertion, merge and quick. Drag the bars to build a nasty case, then race all five on it.',
    action: 'Open sorting',
  },
  {
    key: 'graph',
    title: 'Graphs',
    body: 'Breadth-first or depth-first from any node, with the queue or stack laid out on the floor as it fills and drains.',
    action: 'Open graphs',
  },
  {
    key: 'pathfinding',
    title: 'Paths',
    body: 'Raise walls, drop heavy ground, carve a maze. A*, Dijkstra and BFS each find their own way across it.',
    action: 'Open pathfinding',
  },
  {
    key: 'heap',
    title: 'Heaps',
    body: 'Insert and extract while the tree repairs itself in the air and its backing array keeps up below.',
    action: 'Open heaps',
  },
  {
    key: 'linked-list',
    title: 'Lists',
    body: 'Insert, delete, search and reverse. Watch each pointer let go of one node and take hold of another.',
    action: 'Open linked lists',
  },
  {
    key: 'state-machine',
    title: 'States',
    body: 'A working turnstile. Drop a coin, shove an arm, and see which transitions the machine accepts.',
    action: 'Open the turnstile',
  },
];

const LAST = CHAPTERS.length + 1;

export function Home({
  last,
  go,
}: {
  last: VisualizerKey | null;
  go: (key: VisualizerKey) => void;
}) {
  const { status, show, frame } = useStage();
  const root = useRef<HTMLElement>(null);
  const [chapter, setChapter] = useState(0);
  const direction = useRef(1);

  useEffect(() => {
    const host = root.current;
    if (!host) return;
    let previous = window.scrollY;
    // Measured when the layout changes, never while scrolling.
    let middles: number[] = [];
    let width = 0;
    let height = 0;
    const measure = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      middles = [...host.querySelectorAll<HTMLElement>('[data-chapter]')].map(
        (section) => section.offsetTop + section.offsetHeight / 2,
      );
      read();
    };
    const read = () => {
      const { scrollY } = window;
      const line = scrollY + height * 0.5;
      // Progress runs evenly from the middle of one section to the middle of the next.
      let progress = 0;
      for (let i = 0; i < middles.length - 1; i++)
        if (line > middles[i])
          progress = i + Math.min(1, (line - middles[i]) / (middles[i + 1] - middles[i]));
      homeScene.progress = progress;
      direction.current = scrollY >= previous ? 1 : -1;
      previous = scrollY;
      setChapter(Math.round(progress));

      if (width < 900)
        frame({ top: 70, left: 0, right: 0, bottom: height * (progress < 0.5 ? 0.5 : 0.44) });
      else {
        // The subject steps aside for the text, which swaps sides every chapter.
        const side = (i: number) => (i === 0 ? 0 : i === LAST ? 0.42 : i % 2 ? 0.42 : -0.42);
        const from = Math.floor(progress);
        const t = progress - from;
        const lean =
          side(from) + (side(Math.min(LAST, from + 1)) - side(from)) * t * t * (3 - 2 * t);
        frame({
          top: 80,
          bottom: 20 + Math.max(0, 1 - progress) * height * 0.3,
          left: Math.max(0, lean) * width,
          right: Math.max(0, -lean) * width,
        });
      }
    };
    measure();
    window.addEventListener('scroll', read, { passive: true });
    window.addEventListener('resize', measure);
    // Late fonts can change how tall the page is.
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(host);
    return () => {
      observer?.disconnect();
      window.removeEventListener('scroll', read);
      window.removeEventListener('resize', measure);
    };
  }, [frame]);

  const skin: RoomKey = CHAPTERS[chapter - 1]?.key ?? 'home';
  const opened = useRef(false);
  useEffect(() => {
    show(
      'home',
      {},
      {
        sign: '',
        skin,
        // Colour rises from below when scrolling down and falls from above when scrolling up.
        from: opened.current
          ? { x: window.innerWidth / 2, y: direction.current > 0 ? window.innerHeight : 0 }
          : undefined,
      },
    );
    opened.current = true;
  }, [show, skin]);

  const first = CHAPTERS.find(({ key }) => key === last) ?? CHAPTERS[0];
  return (
    <main ref={root} className="home" id="workspace" tabIndex={-1}>
      <section className="hero" data-chapter="">
        <h1>
          <span>Watch algorithms</span> <span>think</span>
        </h1>
        <div className="hero-foot">
          <p>
            Six data structures and algorithms you can play, pause, rewind and poke. The blocks
            above are being sorted right now.
          </p>
          <button type="button" className="cta focus-ring" onClick={() => go(first.key)}>
            {last ? `Back to ${first.title.toLowerCase()}` : first.action}
            <ArrowRight size={24} weight="bold" aria-hidden="true" />
          </button>
        </div>
        {status === 'off' ? null : <SortCounter />}
      </section>

      {CHAPTERS.map(({ key, title, body, action }, index) => (
        <section
          key={key}
          className="chapter"
          data-chapter=""
          data-side={index % 2 ? 'right' : 'left'}
          data-current={chapter === index + 1 || undefined}
        >
          <div>
            <h2>{title}</h2>
            <p>{body}</p>
            <button type="button" className="cta focus-ring" onClick={() => go(key)}>
              {action}
              <ArrowRight size={24} weight="bold" aria-hidden="true" />
            </button>
          </div>
        </section>
      ))}

      <section className="index" data-chapter="" aria-label="All visualizers">
        <ul>
          {CHAPTERS.map(({ key, title }) => (
            <li key={key}>
              <button type="button" className="focus-ring" onClick={() => go(key)}>
                {title}
              </button>
            </li>
          ))}
        </ul>
        <p>
          Built in the open with React, TypeScript and Three.js.{' '}
          <a
            className="focus-ring"
            href="https://github.com/lorenzodarioben-lgtm/cs-visualizer"
            target="_blank"
            rel="noreferrer noopener"
          >
            Read the source
          </a>
        </p>
      </section>
    </main>
  );
}

/** Live count from the Shell sort running in the hero. */
function SortCounter() {
  const value = useRef<HTMLElement>(null);
  const state = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let frame = 0;
    let shown = -1;
    const tick = () => {
      if (
        value.current &&
        state.current &&
        homeScene.progress < 1 &&
        homeScene.comparisons !== shown
      ) {
        shown = homeScene.comparisons;
        value.current.textContent = homeScene.comparisons.toLocaleString('en-US');
      }
      if (state.current) {
        const label = homeScene.sorting ? 'Shell sort, live' : 'Sorted. Shuffling soon';
        if (state.current.textContent !== label) state.current.textContent = label;
      }
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <p className="counter" aria-hidden="true">
      <b ref={value}>0</b>
      <span>comparisons</span>
      <span ref={state}>Shell sort, live</span>
    </p>
  );
}
