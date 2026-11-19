import {
  ArrowCounterClockwise,
  Pause,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
} from '@phosphor-icons/react';
import type { CSSProperties } from 'react';
import { ControlButton } from '../controls/ControlButton';
import { SliderControl } from '../controls/SliderControl';
import type { AnimationController } from '../../lib/animation/useAnimationController';
import { useKeyboardShortcuts } from '../../lib/animation/useKeyboardShortcuts';

type PlaybackControlsProps<T> = {
  controller: AnimationController<T>;
  speed: number;
  onSpeedChange: (speed: number) => void;
};

export function PlaybackControls<T>({
  controller,
  speed,
  onSpeedChange,
}: PlaybackControlsProps<T>) {
  const { totalSteps, currentStepIndex, isPlaying } = controller;
  useKeyboardShortcuts(controller);
  const atEnd = !controller.canGoForward;
  const stepNumber = totalSteps === 0 ? 0 : currentStepIndex + 1;
  const progress = totalSteps > 1 ? (currentStepIndex / (totalSteps - 1)) * 100 : 0;
  const playLabel = isPlaying ? 'Pause' : atEnd && totalSteps > 1 ? 'Replay' : 'Play';

  function handlePlayPause() {
    if (isPlaying) {
      controller.pause();
    } else if (atEnd) {
      controller.play();
    } else {
      controller.resume();
    }
  }

  return (
    <div className="playback" aria-label="Playback controls" role="group">
      <div className="playback-row">
        <ControlButton
          variant="primary"
          onClick={handlePlayPause}
          aria-keyshortcuts="Space"
          disabled={totalSteps <= 1}
          className="playback-primary"
        >
          {isPlaying ? (
            <Pause size={18} weight="fill" aria-hidden="true" />
          ) : (
            <Play size={18} weight="fill" aria-hidden="true" />
          )}
          {playLabel}
        </ControlButton>
        <ControlButton
          className="transport-icon"
          onClick={controller.previous}
          disabled={!controller.canGoBack}
          aria-label="Previous step"
          aria-keyshortcuts="ArrowLeft"
          title="Previous step (←)"
        >
          <SkipBack size={16} weight="fill" aria-hidden="true" />
          <span>Back</span>
        </ControlButton>
        <ControlButton
          className="transport-icon"
          onClick={controller.next}
          disabled={!controller.canGoForward}
          aria-label="Next step"
          aria-keyshortcuts="ArrowRight"
          title="Next step (→)"
        >
          <SkipForward size={16} weight="fill" aria-hidden="true" />
          <span>Next</span>
        </ControlButton>
        <ControlButton
          className="transport-icon"
          variant="ghost"
          onClick={controller.reset}
          aria-label="Reset to start"
          aria-keyshortcuts="R"
          title="Reset to start (R)"
        >
          <ArrowCounterClockwise size={17} aria-hidden="true" />
          <span>Reset</span>
        </ControlButton>
        <ControlButton
          className="transport-icon"
          variant="ghost"
          onClick={controller.toggleLoop}
          aria-pressed={controller.loop}
          aria-label="Toggle loop playback"
          title="Loop playback"
        >
          <Repeat size={17} aria-hidden="true" />
          <span>Loop</span>
        </ControlButton>
      </div>
      <div className="playback-sliders">
        <label className="playback-timeline">
          <span className="control-label">Timeline</span>
          <span className="playback-count">
            Step {stepNumber} / {totalSteps}
          </span>
          <input
            type="range"
            min={0}
            max={Math.max(0, totalSteps - 1)}
            value={currentStepIndex}
            onChange={(event) => controller.setStepIndex(Number(event.target.value))}
            disabled={totalSteps <= 1}
            aria-label="Jump to step"
            aria-valuetext={`Step ${stepNumber} of ${totalSteps}`}
            className="range-input focus-ring"
            style={{ '--range-progress': `${progress}%` } as CSSProperties}
          />
        </label>
        <SliderControl
          label="Speed"
          min={1}
          max={100}
          value={speed}
          suffix="%"
          onChange={onSpeedChange}
        />
      </div>
      <p className="playback-shortcuts">
        <span>
          <kbd>Space</kbd> play/pause
        </span>
        <span>
          <kbd>←</kbd> <kbd>→</kbd> step
        </span>
        <span>
          <kbd>R</kbd> reset
        </span>
      </p>
    </div>
  );
}
