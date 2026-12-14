export const INACTIVITY_MS = 60_000;
export const DROWSY_MS = 4_000;
export const TAP_REACTION_MS = 420;
export const CELEBRATION_MS = 2_400;
export const WAKE_MS = 800;
/** Ignore another shake until this long has passed. */
export const SHAKE_COOLDOWN_MS = 1_500;
/**
 * Change in acceleration (in g, including gravity) that counts as a shake.
 * Raise this if a walk triggers it. Lower it if a real shake does nothing.
 */
export const SHAKE_DELTA_THRESHOLD = 1.6;
export const AI_TIMEOUT_MS = 20_000;
