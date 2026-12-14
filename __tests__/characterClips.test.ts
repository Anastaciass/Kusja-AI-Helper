import { readFileSync } from 'node:fs';
import contract from '../src/character/contract.json';
import { CLIP_PLANS, clipForState, expressionFor } from '../src/character/clipMap';
import type { CharacterState } from '../src/character/machine';

const states: CharacterState[] = [
  'idle',
  'tap',
  'shake',
  'thinking',
  'ideaFound',
  'completed',
  'drowsy',
  'sleeping',
  'wake',
];

describe('state machine to clip map', () => {
  test('every state has the clip named in the contract', () => {
    expect(Object.keys(CLIP_PLANS).sort()).toEqual([...states].sort());
    for (const state of states) {
      const clip = contract.clips.find((item) => item.state === state);
      if (!clip) throw new Error(state);
      expect(clipForState(state)).toEqual({
        clip: clip.name,
        loop: clip.loop,
        seconds: clip.seconds,
        crossfadeSeconds: clip.crossfadeSeconds,
      });
      expect(expressionFor(state)).toEqual(contract.expressions[state]);
    }
  });

  test('frame ranges last the agreed number of seconds at 24 fps', () => {
    for (const clip of contract.clips) {
      expect((clip.frameEnd - clip.frameStart) / contract.fps).toBeCloseTo(clip.seconds, 5);
    }
    const names = contract.clips.map((clip) => clip.name);
    expect(new Set(names).size).toBe(names.length);
  });
});
