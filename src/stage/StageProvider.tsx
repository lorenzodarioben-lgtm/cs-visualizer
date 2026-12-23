import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useReducedMotion } from '../lib/animation/useReducedMotion';
import type { Theme } from '../lib/theme/useTheme';
import type { Engine, Insets } from './engine';
import { StageContext, type StageApi, type StageStatus } from './stageContext';
import { applyRoom, type RoomKey } from './palette';

type Scene = { room: RoomKey; state: unknown; skin: RoomKey; from?: { x: number; y: number } };

function supported() {
  return typeof WebGL2RenderingContext !== 'undefined';
}

/** Starts downloading with the interface instead of after it. The module cache makes this once. */
const loadEngine = () => import('./engine');
if (supported()) loadEngine().catch(() => {});

/** Owns the single canvas behind the whole site and loads the 3D engine when it is first needed. */
export function StageProvider({
  theme,
  flat,
  children,
}: {
  theme: Theme;
  flat: boolean;
  children: ReactNode;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Engine | null>(null);
  const scene = useRef<Scene | null>(null);
  const insets = useRef<Insets | null>(null);
  const sign = useRef('');
  const themeNow = useRef(theme);
  const repaint = useRef<number | undefined>(undefined);
  const press = useRef<{ x: number; y: number; at: number } | null>(null);
  const [status, setStatus] = useState<StageStatus>(supported() ? 'loading' : 'off');
  const reduced = useReducedMotion();

  const push = useCallback((from?: { x: number; y: number }, wait = 0) => {
    const { current } = scene;
    if (!current) return;
    // When only the lights change, the text turns as the new colour reaches it.
    window.clearTimeout(repaint.current);
    const paint = () => applyRoom(scene.current!.skin, themeNow.current);
    if (wait) repaint.current = window.setTimeout(paint, wait);
    else paint();
    if (!engine.current) return;
    if (insets.current) engine.current.frameWithin(insets.current);
    engine.current.show(current.room, themeNow.current, current.state, from, current.skin);
    engine.current.write(sign.current);
  }, []);

  const origin = useCallback(() => {
    const at = press.current;
    return at && performance.now() - at.at < 900 ? at : undefined;
  }, []);

  useEffect(() => {
    const remember = (event: PointerEvent) => {
      press.current = { x: event.clientX, y: event.clientY, at: performance.now() };
    };
    window.addEventListener('pointerdown', remember, { capture: true, passive: true });
    return () => window.removeEventListener('pointerdown', remember, { capture: true });
  }, []);

  useEffect(() => {
    const host = canvas.current;
    if (!host || !supported()) return;
    let cancelled = false;
    // The home page draws no lettering, so it does not wait for any.
    const lettering = scene.current?.room === 'home' ? null : fontsReady();
    void Promise.all([loadEngine(), lettering])
      .then(([module]) => {
        if (cancelled) return;
        const next = new module.Engine(host, reduced);
        next.onReady = () => setStatus('ready');
        next.onLost = () => setStatus('off');
        engine.current = next;
        push();
      })
      .catch(() => setStatus('off'));
    return () => {
      cancelled = true;
      engine.current?.dispose();
      engine.current = null;
    };
  }, [push, reduced]);

  useEffect(() => {
    if (themeNow.current === theme) return;
    themeNow.current = theme;
    push(origin(), engine.current && !flat && !reduced ? 230 : 0);
  }, [flat, origin, push, reduced, theme]);

  useEffect(() => {
    engine.current?.pause(flat);
  }, [flat, status]);

  const api = useMemo<StageApi>(
    () => ({
      status,
      show(room, state, options = {}) {
        scene.current = { room, state, skin: options.skin ?? room };
        if (options.sign !== undefined) sign.current = options.sign;
        push(options.from ?? origin());
      },
      frame(next) {
        insets.current = next;
        engine.current?.frameWithin(next);
      },
    }),
    [origin, push, status],
  );

  return (
    <StageContext.Provider value={api}>
      <canvas
        key={String(reduced)}
        ref={canvas}
        className="stage-canvas"
        data-ready={(status === 'ready' && !flat) || undefined}
        aria-hidden="true"
      />
      {children}
    </StageContext.Provider>
  );
}

/** Lettering is drawn into textures, so the display face has to be there first. */
function fontsReady(): Promise<unknown> {
  if (!('fonts' in document)) return Promise.resolve();
  const wait = new Promise((resolve) => window.setTimeout(resolve, 1500));
  return Promise.race([document.fonts.load('900 expanded 40px "Anybody Variable"', 'A1'), wait]);
}
