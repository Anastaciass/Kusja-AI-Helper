export type CharacterState =
  | 'idle'
  | 'tap'
  | 'shake'
  | 'thinking'
  | 'ideaFound'
  | 'completed'
  | 'drowsy'
  | 'sleeping'
  | 'wake';

export type CharacterEvent =
  | 'tap'
  | 'shake'
  | 'thinking'
  | 'idea-ready'
  | 'done'
  | 'celebration-finished'
  | 'inactive'
  | 'drowsy-elapsed'
  | 'wake-finished';

/**
 * Visual and interaction states. Rendering is someone else's job: this
 * function only decides the next state. Sleep happens after inactivity
 * while the app is open and idle — a visible idea is not put to sleep.
 */
export function transition(state: CharacterState, event: CharacterEvent): CharacterState {
  if (event === 'tap') {
    if (state === 'sleeping' || state === 'drowsy') return 'wake';
    if (state === 'completed') return 'idle';
    if (state === 'ideaFound') return 'ideaFound';
    if (state === 'wake') return 'tap';
    return 'tap';
  }
  if (event === 'shake') {
    if (state === 'ideaFound' || state === 'idle' || state === 'thinking' || state === 'drowsy' || state === 'sleeping' || state === 'wake' || state === 'completed') {
      return 'shake';
    }
    return 'shake';
  }
  if (event === 'thinking') {
    if (state === 'tap' || state === 'shake' || state === 'thinking') return 'thinking';
    return state;
  }
  if (event === 'idea-ready') {
    if (state === 'tap' || state === 'shake' || state === 'thinking' || state === 'idle') return 'ideaFound';
    return state;
  }
  if (event === 'done') {
    if (state === 'ideaFound') return 'completed';
    return state;
  }
  if (event === 'celebration-finished') {
    return state === 'completed' ? 'idle' : state;
  }
  if (event === 'inactive') {
    return state === 'idle' ? 'drowsy' : state;
  }
  if (event === 'drowsy-elapsed') {
    return state === 'drowsy' ? 'sleeping' : state;
  }
  if (event === 'wake-finished') {
    return state === 'wake' ? 'idle' : state;
  }
  return state;
}
