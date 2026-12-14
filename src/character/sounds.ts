export type SoundCue = 'tap' | 'idea' | 'done' | 'wake';

/**
 * TODO: add original audio, or CC0 audio with an attribution file.
 * No sound files are shipped. Calling this does nothing on purpose.
 * The Settings switch is saved so it can be honored once audio exists.
 */
export function playCue(_cue: SoundCue): void {
  // Intentionally empty.
}
