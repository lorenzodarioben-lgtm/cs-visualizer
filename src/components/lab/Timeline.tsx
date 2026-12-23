import { useEffect, useRef, type CSSProperties } from 'react';
import { ROOMS, type RoomKey, type Tone } from '../../stage/palette';
import { useSettings } from '../shell/settings';

const HEIGHTS: Partial<Record<Tone, number>> = {
  idle: 0.22,
  compare: 0.42,
  active: 0.42,
  visit: 0.6,
  pivot: 0.78,
  swap: 1,
  done: 0.7,
};

type TimelineProps = {
  room: RoomKey;
  tones: readonly Tone[];
  index: number;
  onSeek: (index: number) => void;
};

/** The whole run at a glance: one stroke per step, coloured by what that step does. */
export function Timeline({ room, tones, index, onSeek }: TimelineProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { theme } = useSettings();
  const total = tones.length;

  useEffect(() => {
    const host = canvas.current;
    if (!host || typeof ResizeObserver === 'undefined') return;
    const draw = () => {
      const context = host.getContext('2d');
      const { clientWidth: width, clientHeight: height } = host;
      if (!context || !width || !total) return;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      host.width = Math.round(width * ratio);
      host.height = Math.round(height * ratio);
      context.scale(ratio, ratio);
      const palette = ROOMS[room][theme];
      // With more steps than room for them, each stroke shows its most eventful step.
      const columns = Math.min(total, Math.floor(width / 3));
      const pitch = width / Math.max(1, columns);
      const stroke = Math.max(1, Math.min(12, pitch * 0.68));
      const spread = (width - stroke) / Math.max(1, columns - 1);
      for (let column = 0; column < columns; column++) {
        const from = Math.floor((column * total) / columns);
        const to = Math.max(from + 1, Math.floor(((column + 1) * total) / columns));
        let tone = tones[from];
        for (let i = from + 1; i < to; i++)
          if ((HEIGHTS[tones[i]] ?? 0) > (HEIGHTS[tone] ?? 0)) tone = tones[i];
        const tall = Math.max(3, (HEIGHTS[tone] ?? 0.3) * height);
        context.fillStyle = tone === 'idle' ? palette.plateInk : palette.tones[tone];
        context.globalAlpha = tone === 'idle' ? 0.45 : 1;
        context.beginPath();
        context.roundRect(column * spread, height - tall, stroke, tall, stroke / 3);
        context.fill();
      }
    };
    const observer = new ResizeObserver(draw);
    observer.observe(host);
    return () => observer.disconnect();
  }, [room, theme, tones, total]);

  const progress = total > 1 ? index / (total - 1) : 0;
  return (
    <div className="timeline" style={{ '--progress': progress } as CSSProperties}>
      <canvas ref={canvas} aria-hidden="true" />
      <div className="timeline-shade" aria-hidden="true" />
      <input
        type="range"
        min={0}
        max={Math.max(0, total - 1)}
        value={index}
        disabled={total <= 1}
        aria-label="Jump to step"
        aria-valuetext={`Step ${total === 0 ? 0 : index + 1} of ${total}`}
        onChange={(event) => onSeek(Number(event.target.value))}
      />
    </div>
  );
}
