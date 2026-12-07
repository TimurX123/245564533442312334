import { checkTextAnswer, formatAnswer, parseAnswer } from '../answers';
import { displayStreak, nextStreak, plural } from '../../state/streak';

describe('parseAnswer', () => {
  it.each([
    ['42', 42],
    ['-7', -7],
    ['−7', -7],
    ['3,5', 3.5],
    ['3.5', 3.5],
    [' 1 2 ', 12],
    [',5', 0.5],
  ])('parses %p as %p', (raw, value) => {
    expect(parseAnswer(raw)).toEqual({ kind: 'number', value });
  });

  it('parses fractions and normalises the sign', () => {
    expect(parseAnswer('3/4')).toEqual({ kind: 'fraction', numerator: 3, denominator: 4, value: 0.75 });
    expect(parseAnswer('−3/4')).toMatchObject({ numerator: -3, denominator: 4 });
    expect(parseAnswer('3/-4')).toMatchObject({ numerator: -3, denominator: 4 });
  });

  it.each(['', 'abc', '3,5,1', '1/0', '--1', '3/'])('rejects %p', (raw) => {
    expect(parseAnswer(raw)).toBeNull();
  });
});

describe('checkTextAnswer', () => {
  it('checks integers and decimals', () => {
    expect(checkTextAnswer({ type: 'number', answer: 7 }, '7').correct).toBe(true);
    expect(checkTextAnswer({ type: 'number', answer: 7 }, '8').correct).toBe(false);
    expect(checkTextAnswer({ type: 'number', answer: 0.5 }, '1/2').correct).toBe(true);
    expect(checkTextAnswer({ type: 'number', answer: 3.14, tolerance: 0.01 }, '3,15').correct).toBe(true);
    expect(checkTextAnswer({ type: 'number', answer: 3.14, tolerance: 0.01 }, '3,2').correct).toBe(false);
  });

  it('accepts equivalent fractions unless lowest terms are required', () => {
    expect(checkTextAnswer({ type: 'fraction', answer: [3, 4] }, '6/8').correct).toBe(true);
    expect(checkTextAnswer({ type: 'fraction', answer: [3, 4] }, '0,75').correct).toBe(true);
    const strict = checkTextAnswer({ type: 'fraction', answer: [3, 4], requireLowestTerms: true }, '6/8');
    expect(strict.correct).toBe(false);
    expect(strict.feedback).toMatch(/сократить/);
    expect(checkTextAnswer({ type: 'fraction', answer: [3, 4], requireLowestTerms: true }, '3/4').correct).toBe(true);
    expect(checkTextAnswer({ type: 'fraction', answer: [5, 8] }, '3/8').correct).toBe(false);
  });

  it('explains unreadable input', () => {
    expect(checkTextAnswer({ type: 'number', answer: 1 }, '??').feedback).toBeDefined();
  });

  it('formats answers the Russian way', () => {
    expect(formatAnswer({ type: 'number', answer: -2.5 })).toBe('−2,5');
    expect(formatAnswer({ type: 'number', answer: 70, unit: '°' })).toBe('70°');
    expect(formatAnswer({ type: 'fraction', answer: [5, 8] })).toBe('5/8');
  });
});

describe('streak', () => {
  it('grows on consecutive days and resets after a gap', () => {
    let s = { count: 0, lastDay: null as string | null, best: 0 };
    s = nextStreak(s, '2026-12-01');
    s = nextStreak(s, '2026-12-02');
    s = nextStreak(s, '2026-12-02');
    expect(s.count).toBe(2);
    expect(displayStreak(s, '2026-12-03')).toBe(2);
    expect(displayStreak(s, '2026-12-05')).toBe(0);
    s = nextStreak(s, '2026-12-05');
    expect(s).toEqual({ count: 1, lastDay: '2026-12-05', best: 2 });
  });

  it('crosses month boundaries', () => {
    const s = nextStreak({ count: 3, lastDay: '2026-11-30', best: 3 }, '2026-12-01');
    expect(s.count).toBe(4);
  });

  it('declines Russian nouns', () => {
    const f: [string, string, string] = ['день', 'дня', 'дней'];
    expect([1, 2, 5, 11, 21, 22, 25, 111].map((n) => plural(n, f))).toEqual([
      'день', 'дня', 'дней', 'дней', 'день', 'дня', 'дней', 'дней',
    ]);
  });
});
