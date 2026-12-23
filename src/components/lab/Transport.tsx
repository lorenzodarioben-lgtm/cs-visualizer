import { ArrowCounterClockwise, Pause, Play, Repeat, SkipBack, SkipForward } from '../icons';
import { useEffect, useMemo, useRef } from 'react';
import type { AnimationController } from '../../lib/animation/useAnimationController';
import { useKeyboardShortcuts } from '../../lib/animation/useKeyboardShortcuts';
import { note } from '../../lib/sound';
import type { RoomKey, Tone } from '../../stage/palette';
import { SliderControl } from '../controls/SliderControl';
import { useSettings } from '../shell/settings';
import { Timeline } from './Timeline';
import { ViewSwitch } from './ViewSwitch';

type TransportProps<T> = {
  room: RoomKey;
  controller: AnimationController<T>;
  steps: readonly T[];
  /** Both must be stable: module functions or memoised. */
  toneOf: (step: T) => Tone;
  /** 0 to 1, for the sound of a step. */
  pitchOf: (step: T) => number;
  speed: number;
  onSpeedChange: (speed: number) => void;
};

export function Transport<T>({
  room,
  controller,
  steps,
  toneOf,
  pitchOf,
  speed,
  onSpeedChange,
}: TransportProps<T>) {
  const { totalSteps, currentStepIndex: index, isPlaying, canGoForward } = controller;
  const { sound } = useSettings();
  useKeyboardShortcuts(controller);
  const tones = useMemo(() => steps.map(toneOf), [steps, toneOf]);

  const heard = useRef<{ steps: readonly T[]; index: number }>({ steps, index });
  useEffect(() => {
    const last = heard.current;
    heard.current = { steps, index };
    if (!sound || last.steps !== steps || last.index === index || !steps[index]) return;
    const tone = tones[index];
    note(pitchOf(steps[index]), tone === 'swap' || tone === 'done');
  }, [index, pitchOf, sound, steps, tones]);

  function toggle() {
    if (isPlaying) controller.pause();
    else if (canGoForward) controller.resume();
    else controller.play();
  }

  const label = isPlaying ? 'Pause' : !canGoForward && totalSteps > 1 ? 'Replay' : 'Play';
  const step = totalSteps === 0 ? 0 : index + 1;
  return (
    <div className="transport" role="group" aria-label="Playback controls">
      <button
        type="button"
        className="play focus-ring"
        onClick={toggle}
        disabled={totalSteps <= 1}
        aria-keyshortcuts="Space"
      >
        {isPlaying ? (
          <Pause size={22} weight="fill" aria-hidden="true" />
        ) : (
          <Play size={22} weight="fill" aria-hidden="true" />
        )}
        <span>{label}</span>
      </button>
      <div className="transport-steps">
        <button
          type="button"
          className="icon-button focus-ring"
          onClick={controller.previous}
          disabled={!controller.canGoBack}
          aria-label="Previous step"
          aria-keyshortcuts="ArrowLeft"
          title="Previous step (left arrow)"
        >
          <SkipBack size={18} weight="fill" aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-button focus-ring"
          onClick={controller.next}
          disabled={!canGoForward}
          aria-label="Next step"
          aria-keyshortcuts="ArrowRight"
          title="Next step (right arrow)"
        >
          <SkipForward size={18} weight="fill" aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-button focus-ring"
          onClick={controller.reset}
          aria-label="Reset to start"
          aria-keyshortcuts="R"
          title="Reset to start (R)"
        >
          <ArrowCounterClockwise size={18} weight="bold" aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-button focus-ring"
          onClick={controller.toggleLoop}
          aria-pressed={controller.loop}
          aria-label="Loop playback"
          title="Loop playback"
        >
          <Repeat size={18} weight="bold" aria-hidden="true" />
        </button>
      </div>
      <Timeline room={room} tones={tones} index={index} onSeek={controller.setStepIndex} />
      <p className="count">
        <span className="sr-only">{`Step ${step} / ${totalSteps}`}</span>
        <span aria-hidden="true">
          <b>{step}</b>/{totalSteps}
        </span>
      </p>
      <div className="transport-speed">
        <SliderControl label="Speed" min={1} max={100} value={speed} onChange={onSpeedChange} />
      </div>
      <ViewSwitch />
    </div>
  );
}
