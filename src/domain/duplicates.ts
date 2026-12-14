export function normalizeTitle(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokens(value: string): Set<string> {
  return new Set(
    normalizeTitle(value)
      .split(' ')
      .filter((word) => word.length > 2),
  );
}

/** True when two titles are the same idea wearing slightly different clothes. */
export function isNearDuplicate(title: string, recent: readonly string[]): boolean {
  const next = normalizeTitle(title);
  if (next.length < 4) return false;
  const nextTokens = tokens(title);
  return recent.some((previous) => {
    const prev = normalizeTitle(previous);
    if (!prev) return false;
    if (next === prev) return true;
    if (next.length > 12 && prev.length > 12 && (next.includes(prev) || prev.includes(next))) {
      return true;
    }
    const prevTokens = tokens(previous);
    if (nextTokens.size === 0 || prevTokens.size === 0) return false;
    let shared = 0;
    for (const word of nextTokens) {
      if (prevTokens.has(word)) shared += 1;
    }
    const union = nextTokens.size + prevTokens.size - shared;
    return union > 0 && shared / union >= 0.72;
  });
}
