/** A blink that closes, holds, and opens once per cycle. 0 is open. */
export function blinkAmount(timeSeconds: number): number {
  const local = timeSeconds % 4.6;
  const start = 3.7;
  if (local < start || local > start + 0.34) return 0;
  const t = local - start;
  if (t < 0.08) return t / 0.08;
  if (t < 0.16) return 1;
  return Math.max(0, 1 - (t - 0.16) / 0.18);
}

/** A short ear flick, then quiet, repeating. Radians. */
export function earTwitchRadians(timeSeconds: number): number {
  const local = timeSeconds % 6.2;
  if (local > 0.22) return 0;
  return Math.sin((local / 0.22) * Math.PI) * 0.14;
}

export function wantsLook(state: string): boolean {
  return state !== 'drowsy' && state !== 'sleeping';
}

export function wantsHover(state: string): boolean {
  return state === 'idle' || state === 'thinking';
}
