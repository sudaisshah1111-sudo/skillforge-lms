const { calculateProgress, isLessonUnlocked } = require('../src/utils/progress');

describe('calculateProgress', () => {
  test('returns 0 when the course has no lessons', () => {
    expect(calculateProgress(0, 0)).toBe(0);
  });
  test('returns 0 when nothing is completed', () => {
    expect(calculateProgress(0, 4)).toBe(0);
  });
  test('rounds to the nearest whole percent', () => {
    expect(calculateProgress(1, 3)).toBe(33);
    expect(calculateProgress(2, 3)).toBe(67);
  });
  test('returns 100 when every lesson is completed', () => {
    expect(calculateProgress(5, 5)).toBe(100);
  });
  test('never goes above 100', () => {
    expect(calculateProgress(6, 5)).toBe(100);
  });
});

describe('isLessonUnlocked', () => {
  const ordered = ['a', 'b', 'c'];

  test('every lesson is open when sequential unlock is off', () => {
    expect(isLessonUnlocked(ordered, new Set(), 'c', false)).toBe(true);
  });
  test('the first lesson is always open', () => {
    expect(isLessonUnlocked(ordered, new Set(), 'a', true)).toBe(true);
  });
  test('the second lesson is locked until the first is completed', () => {
    expect(isLessonUnlocked(ordered, new Set(), 'b', true)).toBe(false);
    expect(isLessonUnlocked(ordered, new Set(['a']), 'b', true)).toBe(true);
  });
  test('the third lesson needs both earlier lessons completed', () => {
    expect(isLessonUnlocked(ordered, new Set(['a']), 'c', true)).toBe(false);
    expect(isLessonUnlocked(ordered, new Set(['a', 'b']), 'c', true)).toBe(true);
  });
  test('an unknown lesson id is locked', () => {
    expect(isLessonUnlocked(ordered, new Set(['a', 'b', 'c']), 'zzz', true)).toBe(false);
  });
});