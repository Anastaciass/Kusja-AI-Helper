import contract from './contract.json';
import type { CharacterState } from './machine';

export type ClipPlan = {
  clip: string;
  loop: boolean;
  seconds: number;
  crossfadeSeconds: number;
};

type ClipJson = {
  name: string;
  state: CharacterState;
  seconds: number;
  loop: boolean;
  crossfadeSeconds: number;
};

const clips = contract.clips as ClipJson[];

function planFor(state: CharacterState): ClipPlan {
  const clip = clips.find((item) => item.state === state);
  if (!clip) throw new Error(`No animation clip for ${state}`);
  return {
    clip: clip.name,
    loop: clip.loop,
    seconds: clip.seconds,
    crossfadeSeconds: clip.crossfadeSeconds,
  };
}

/** Every visual state has one clip. The phone, not the GLB, decides whether it loops. */
export const CLIP_PLANS: Record<CharacterState, ClipPlan> = {
  idle: planFor('idle'),
  tap: planFor('tap'),
  shake: planFor('shake'),
  thinking: planFor('thinking'),
  ideaFound: planFor('ideaFound'),
  completed: planFor('completed'),
  drowsy: planFor('drowsy'),
  sleeping: planFor('sleeping'),
  wake: planFor('wake'),
};

export function clipForState(state: CharacterState): ClipPlan {
  return CLIP_PLANS[state];
}

/**
 * Shape-key weights for a state. The renderer writes these after the clip
 * updates, so curves inside the GLB do not drive the face on the phone.
 * Blink stays out of the idle weights: the renderer blinks on its own.
 */
export function expressionFor(state: CharacterState): Readonly<Record<string, number>> {
  const table = contract.expressions as Record<string, Record<string, number> | undefined>;
  const weights = table[state];
  if (!weights) throw new Error(`No expression for ${state}`);
  return weights;
}
