import { useLocalStorage } from '../../lib/utils/useLocalStorage';

export type DepthView = 'depth' | 'flat';

function isDepthView(value: unknown): value is DepthView {
  return value === 'depth' || value === 'flat';
}

export function useDepthView() {
  return useLocalStorage<DepthView>('cs-visualizer:depth-view', 'depth', isDepthView);
}
