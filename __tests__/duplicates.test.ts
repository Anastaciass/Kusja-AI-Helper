import { isNearDuplicate } from '../src/domain/duplicates';
import { transition } from '../src/character/machine';
import { pickLine, linePool } from '../src/character/lines';
import { mulberry32 } from '../src/domain/random';

describe('near duplicates', () => {
  test('treats punctuation and case as the same title', () => {
    expect(
      isNearDuplicate('Draw your morning coffee in five lines!', [
        'draw your morning coffee in five lines',
      ]),
    ).toBe(true);
  });

  test('allows a different exercise', () => {
    expect(isNearDuplicate('A bicycle from straight above', ['Draw your morning coffee in five lines'])).toBe(
      false,
    );
  });
});

describe('character state machine', () => {
  test('sleeps only from idle, and a tap wakes without starting from sleep', () => {
    expect(transition('idle', 'inactive')).toBe('drowsy');
    expect(transition('drowsy', 'drowsy-elapsed')).toBe('sleeping');
    expect(transition('sleeping', 'tap')).toBe('wake');
    expect(transition('wake', 'wake-finished')).toBe('idle');
    expect(transition('ideaFound', 'inactive')).toBe('ideaFound');
  });

  test('shake asks for a new activity, done celebrates', () => {
    expect(transition('idle', 'shake')).toBe('shake');
    expect(transition('sleeping', 'shake')).toBe('shake');
    expect(transition('shake', 'idea-ready')).toBe('ideaFound');
    expect(transition('ideaFound', 'done')).toBe('completed');
    expect(transition('completed', 'celebration-finished')).toBe('idle');
  });
});

describe('lines', () => {
  test('does not repeat the same line immediately', () => {
    const pool = linePool('ideaFound', 'ru');
    const rng = mulberry32(9);
    let previous: string | null = null;
    for (let index = 0; index < 30; index += 1) {
      const next = pickLine(pool, previous, rng);
      expect(next).not.toBe(previous);
      expect(pool).toContain(next);
      previous = next;
    }
  });

  test('Russian idle lines include a feminine Kusja', () => {
    const joined = linePool('idle', 'ru').join(' ');
    expect(joined).toMatch(/рада/);
    expect(linePool('ideaFound', 'ru').join(' ')).toMatch(/выбрала|это для тебя/);
  });
});
