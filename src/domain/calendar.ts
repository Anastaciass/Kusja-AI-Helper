import type { Completion } from './types';

/** Monday-first month grid. `null` is a leading or trailing blank. */
export function buildMonthCells(year: number, monthIndex: number): Array<number | null> {
  const firstWeekday = new Date(year, monthIndex, 1).getDay();
  const offset = (firstWeekday + 6) % 7;
  const days = new Date(year, monthIndex + 1, 0).getDate();
  const cells: Array<number | null> = [];
  for (let index = 0; index < offset; index += 1) cells.push(null);
  for (let day = 1; day <= days; day += 1) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function dayKeyFromParts(year: number, monthIndex: number, day: number): string {
  const month = String(monthIndex + 1).padStart(2, '0');
  const dayText = String(day).padStart(2, '0');
  return `${year}-${month}-${dayText}`;
}

/** Local calendar day, so a late evening does not jump to tomorrow via UTC. */
export function localDayKey(iso: string): string {
  const date = new Date(iso);
  return dayKeyFromParts(date.getFullYear(), date.getMonth(), date.getDate());
}

export function formatClock(iso: string): string {
  const date = new Date(iso);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function completionsInMonth(
  completions: readonly Completion[],
  year: number,
  monthIndex: number,
): Completion[] {
  return completions.filter((item) => {
    const date = new Date(item.completedAt);
    return date.getFullYear() === year && date.getMonth() === monthIndex;
  });
}

export function completionsOnDay(
  completions: readonly Completion[],
  dayKey: string,
): Completion[] {
  return completions
    .filter((item) => localDayKey(item.completedAt) === dayKey)
    .sort((a, b) => a.completedAt.localeCompare(b.completedAt));
}

export function dotCount(count: number): number {
  return Math.max(0, Math.min(3, count));
}
