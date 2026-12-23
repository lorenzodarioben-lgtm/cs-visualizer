import { useCallback, useEffect, useState } from 'react';
import { VISUALIZER_ORDER, type VisualizerKey } from '../features/order';

export type Route = 'home' | VisualizerKey;

function read(): Route {
  const key = window.location.hash.replace(/^#\/?/, '');
  return (VISUALIZER_ORDER as readonly string[]).includes(key) ? (key as VisualizerKey) : 'home';
}

/** Hash routing, so every visualizer has a link and the back button works on any static host. */
export function useRoute(): [Route, (route: Route) => void] {
  const [route, setRoute] = useState<Route>(read);

  useEffect(() => {
    const sync = () => setRoute(read());
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  const go = useCallback((next: Route) => {
    if (next === read()) return;
    window.history.pushState(null, '', next === 'home' ? '#/' : `#/${next}`);
    setRoute(next);
  }, []);

  useEffect(() => {
    const sync = () => setRoute(read());
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  return [route, go];
}
