import type { Activity } from './types';
import { pickIndex } from './random';

/**
 * Pick one enabled activity with equal probability.
 * The previous activity is skipped when more than one is enabled, so a tap
 * does not hand back the same card immediately. One enabled activity may repeat.
 */
export function selectActivity(
  activities: readonly Activity[],
  previousId: string | null,
  rng: () => number = Math.random,
): Activity | null {
  const enabled = activities.filter((activity) => activity.enabled);
  if (enabled.length === 0) return null;
  const pool =
    previousId && enabled.length > 1
      ? enabled.filter((activity) => activity.id !== previousId)
      : enabled;
  return pool[pickIndex(pool.length, rng)] ?? null;
}
