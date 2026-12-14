import { AppState } from 'react-native';

export type SoundCue = 'tap' | 'idea' | 'done' | 'wake';

type Player = {
  seekTo: (seconds: number) => Promise<void>;
  play: () => void;
};

let players: Partial<Record<SoundCue, Player>> | null = null;
let unavailable = false;

/**
 * Short CC0 cues. HomeScreen only calls this when the Sound setting is on.
 * The phone's silent switch still mutes them. A missing native module
 * (an IPA built before expo-audio) fails quietly.
 */
export function playCue(cue: SoundCue): void {
  if (AppState.currentState !== 'active') return;
  const player = ensurePlayers()?.[cue];
  if (!player) return;
  player.seekTo(0).then(() => player.play()).catch(() => undefined);
}

function ensurePlayers(): Partial<Record<SoundCue, Player>> | null {
  if (unavailable) return null;
  if (players) return players;
  try {
    const audio = require('expo-audio') as typeof import('expo-audio');
    void audio.setAudioModeAsync({
      playsInSilentMode: false,
      shouldPlayInBackground: false,
      interruptionMode: 'mixWithOthers',
    });
    players = {
      tap: audio.createAudioPlayer(require('../../assets/sounds/tap.m4a')),
      idea: audio.createAudioPlayer(require('../../assets/sounds/idea.m4a')),
      done: audio.createAudioPlayer(require('../../assets/sounds/done.m4a')),
      wake: audio.createAudioPlayer(require('../../assets/sounds/wake.m4a')),
    };
    return players;
  } catch {
    unavailable = true;
    return null;
  }
}
