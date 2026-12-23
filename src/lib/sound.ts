let context: AudioContext | null = null;

/** One short note. `pitch` runs from 0 to 1 across three octaves of a pentatonic scale. */
export function note(pitch: number, bright = false): void {
  context ??= new AudioContext();
  if (context.state === 'suspended') void context.resume();
  const scale = [0, 2, 4, 7, 9];
  const step = Math.round(Math.min(1, Math.max(0, pitch)) * 15);
  const semitone = Math.floor(step / 5) * 12 + scale[step % 5];
  const now = context.currentTime;
  const voice = context.createOscillator();
  const level = context.createGain();
  voice.type = bright ? 'triangle' : 'sine';
  voice.frequency.value = 196 * 2 ** (semitone / 12);
  level.gain.setValueAtTime(0, now);
  level.gain.linearRampToValueAtTime(bright ? 0.09 : 0.06, now + 0.006);
  level.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
  voice.connect(level).connect(context.destination);
  voice.start(now);
  voice.stop(now + 0.18);
}
