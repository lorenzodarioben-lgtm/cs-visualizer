import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { Header } from './components/shell/Header';
import { isBoolean, isView, SettingsContext, type View } from './components/shell/settings';
import { GraphVisualizer } from './features/graph/components/GraphVisualizer';
import { HeapVisualizer } from './features/heap/components/HeapVisualizer';
import { Home } from './features/home/Home';
import { LinkedListVisualizer } from './features/linked-list/components/LinkedListVisualizer';
import { PathfindingVisualizer } from './features/pathfinding/components/PathfindingVisualizer';
import { SortingVisualizer } from './features/sorting/components/SortingVisualizer';
import { StateMachineVisualizer } from './features/state-machine/components/StateMachineVisualizer';
import { isVisualizerKey, VISUALIZERS, type VisualizerKey } from './features/visualizers';
import { useTheme } from './lib/theme/useTheme';
import { useRoute } from './lib/useRoute';
import { useLocalStorage } from './lib/utils/useLocalStorage';
import { StageProvider } from './stage/StageProvider';

const PAGES: Record<VisualizerKey, () => React.JSX.Element> = {
  sorting: SortingVisualizer,
  graph: GraphVisualizer,
  pathfinding: PathfindingVisualizer,
  heap: HeapVisualizer,
  'linked-list': LinkedListVisualizer,
  'state-machine': StateMachineVisualizer,
};

const isLast = (value: unknown): value is VisualizerKey | null =>
  value === null || isVisualizerKey(value);

export default function App() {
  const [route, go] = useRoute();
  const [last, setLast] = useLocalStorage<VisualizerKey | null>(
    'cs-visualizer:active',
    null,
    isLast,
  );
  const [view, setView] = useLocalStorage<View>('cs-visualizer:view', 'depth', isView);
  const [sound, setSound] = useLocalStorage('cs-visualizer:sound', false, isBoolean);
  const [previous] = useState(last);
  const { theme, toggleTheme } = useTheme();
  const settings = useMemo(
    () => ({ theme, toggleTheme, view, setView, sound, setSound }),
    [setSound, setView, sound, theme, toggleTheme, view],
  );

  useLayoutEffect(() => {
    document.documentElement.dataset.page = route === 'home' ? 'home' : 'lab';
    window.scrollTo(0, 0);
  }, [route]);

  useEffect(() => {
    if (route !== 'home') setLast(route);
    const label = VISUALIZERS.find(({ key }) => key === route)?.label;
    document.title = label ? `${label} | CS Visualizer` : 'CS Visualizer';
  }, [route, setLast]);

  // 1 to 6 jump between visualizers, 0 goes home.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.target instanceof Element && event.target.closest('input, textarea, select'))
        return;
      if (event.key === '0') go('home');
      const item = VISUALIZERS[Number(event.key) - 1];
      if (item) go(item.key);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [go]);

  const Page = route === 'home' ? null : PAGES[route];
  return (
    <SettingsContext.Provider value={settings}>
      <StageProvider theme={theme} flat={route !== 'home' && view === 'flat'}>
        <a className="skip-link focus-ring" href="#workspace">
          Skip to content
        </a>
        <Header route={route} go={go} />
        {Page ? <Page key={route} /> : <Home last={last ?? previous} go={go} />}
      </StageProvider>
    </SettingsContext.Provider>
  );
}
