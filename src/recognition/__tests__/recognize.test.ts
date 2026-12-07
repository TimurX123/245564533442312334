import { recognizeNumber, type Pt, type RecognitionResult } from '../index';
import { compose, composeFraction, line, rng, samplesOf, scramble, place } from './helpers';

const textOf = (r: RecognitionResult) => (r.kind === 'empty' ? '' : r.text);

describe('recognizeNumber: empty input', () => {
  it('returns empty for no strokes', () => {
    expect(recognizeNumber([])).toEqual({ kind: 'empty' });
    expect(recognizeNumber([[], []])).toEqual({ kind: 'empty' });
  });
  it('ignores non-finite points', () => {
    expect(recognizeNumber([[{ x: NaN, y: 1 }], [{ x: 1, y: Infinity }]])).toEqual({ kind: 'empty' });
    const one = [line({ x: 50, y: 10 }, { x: 52, y: 90 })];
    one[0].splice(3, 0, { x: NaN, y: NaN });
    expect(recognizeNumber(one)).toMatchObject({ kind: 'number', text: '1' });
  });
  it('returns empty for a single tap', () => {
    expect(recognizeNumber([[{ x: 10, y: 10 }]])).toEqual({ kind: 'empty' });
    expect(recognizeNumber([[{ x: 10, y: 10 }, { x: 11, y: 11 }]])).toEqual({ kind: 'empty' });
  });
});

describe('recognizeNumber: integers', () => {
  it.each(['7', '42', '125', '907', '2026', '38', '561'])('reads "%s"', (t) => {
    const r = recognizeNumber(compose(t, { seed: t.length * 31 + Number(t) }));
    expect(r.kind).toBe('number');
    if (r.kind !== 'number') return;
    expect(r.text).toBe(t);
    expect(r.value).toBe(Number(t));
    expect(r.chars.map((c) => c.char).join('')).toBe(t);
    expect(r.confidence).toBeGreaterThan(0.3);
    expect(r.confidence).toBeLessThanOrEqual(1);
    for (const c of r.chars) expect(c.alternatives.length).toBe(3);
  });

  it('reads a plain vertical stroke as "1"', () => {
    expect(recognizeNumber([line({ x: 50, y: 10 }, { x: 53, y: 90 })])).toMatchObject({ kind: 'number', text: '1', value: 1 });
  });

  it('reads crossed sevens', () => {
    const r = recognizeNumber(compose('77', { styles: { '7': /crossed/ }, seed: 3 }));
    expect(textOf(r)).toBe('77');
    const r2 = recognizeNumber(compose('271', { styles: { '7': /crossed/ }, seed: 4 }));
    expect(textOf(r2)).toBe('271');
  });

  it('reads "1" with a long flag next to other digits', () => {
    const r = recognizeNumber(compose('11', { styles: { '1': /flag_long|flag_straight_long/ }, seed: 2 }));
    expect(textOf(r)).toBe('11');
    const r2 = recognizeNumber(compose('104', { styles: { '1': /flag_base/, '4': /open/ }, seed: 9 }));
    expect(textOf(r2)).toBe('104');
  });

  it('groups two-stroke digits (4, 5, crossed 7) into one character', () => {
    const r = recognizeNumber(compose('457', { styles: { '4': 'open', '5': 'two_stroke', '7': 'crossed' }, seed: 8 }));
    expect(textOf(r)).toBe('457');
  });

  it('ignores tiny jitter dots', () => {
    const strokes = compose('36', { seed: 12 });
    const r = rng(77);
    const dots: Pt[][] = [];
    for (let i = 0; i < 4; i++) {
      const x = 40 + r() * 150;
      const y = 100 + r() * 30; // upper half of the line, not at the baseline
      dots.push([{ x, y }, { x: x + 1.5, y: y + 1 }]);
    }
    expect(textOf(recognizeNumber([...strokes, ...dots]))).toBe('36');
  });
});

describe('recognizeNumber: signs and decimals', () => {
  it('reads "-7"', () => {
    const r = recognizeNumber(compose('-7', { seed: 21 }));
    expect(r).toMatchObject({ kind: 'number', text: '-7', value: -7 });
    if (r.kind === 'number') expect(r.chars[0]).toMatchObject({ char: '-', alternatives: [] });
  });

  it('reads "-15"', () => {
    expect(recognizeNumber(compose('-15', { seed: 22 }))).toMatchObject({ kind: 'number', text: '-15', value: -15 });
  });

  it('reads "3,5" written with a comma', () => {
    expect(recognizeNumber(compose('3,5', { seed: 23 }))).toMatchObject({ kind: 'number', text: '3,5', value: 3.5 });
  });

  it('reads "3.5" written with a dot as "3,5"', () => {
    expect(recognizeNumber(compose('3.5', { seed: 24 }))).toMatchObject({ kind: 'number', text: '3,5', value: 3.5 });
  });

  it('reads "-0,25"', () => {
    expect(recognizeNumber(compose('-0,25', { seed: 25 }))).toMatchObject({
      kind: 'number',
      text: '-0,25',
      value: -0.25,
    });
  });

  it('reads "12,75"', () => {
    expect(recognizeNumber(compose('12,75', { seed: 26 }))).toMatchObject({ kind: 'number', text: '12,75', value: 12.75 });
  });

  it('returns unknown for two separators', () => {
    const r = recognizeNumber(compose('1,2,3', { seed: 27 }));
    expect(r.kind).toBe('unknown');
    expect(textOf(r)).toBe('1,2,3');
  });

  it('returns unknown for a minus in the middle', () => {
    const r = recognizeNumber(compose('4-2', { seed: 28 }));
    expect(r).toMatchObject({ kind: 'unknown', text: '4-2' });
  });

  it('returns unknown for a lone minus', () => {
    expect(recognizeNumber([line({ x: 0, y: 50 }, { x: 40, y: 51 })])).toMatchObject({ kind: 'unknown', text: '-' });
  });
});

describe('recognizeNumber: fractions', () => {
  it('reads stacked "3/4"', () => {
    const r = recognizeNumber(composeFraction('3', '4', { seed: 31 }));
    expect(r).toMatchObject({ kind: 'fraction', text: '3/4', numerator: '3', denominator: '4', value: 0.75 });
  });

  it('reads stacked "-2/5" (minus before the bar)', () => {
    const r = recognizeNumber(composeFraction('2', '5', { seed: 32, minus: true }));
    expect(r).toMatchObject({ kind: 'fraction', text: '-2/5', numerator: '-2', denominator: '5', value: -0.4 });
  });

  it('reads stacked "10/12"', () => {
    const r = recognizeNumber(composeFraction('10', '12', { seed: 33 }));
    expect(r).toMatchObject({ kind: 'fraction', text: '10/12', numerator: '10', denominator: '12' });
    if (r.kind === 'fraction') expect(r.value).toBeCloseTo(10 / 12, 10);
  });

  it('reads a stacked fraction with a crossed 7 and a two-stroke 5', () => {
    const r = recognizeNumber(composeFraction('7', '15', { seed: 34, styles: { '7': 'crossed', '5': 'two_stroke' } }));
    expect(textOf(r)).toBe('7/15');
  });

  it('does not depend on stroke order (bar drawn first or last)', () => {
    const strokes = composeFraction('3', '8', { seed: 35 });
    // composeFraction emits numerator, bar, denominator
    const barIndex = strokes.findIndex((s) => s.length > 20 && Math.abs(s[0].y - s[s.length - 1].y) < 10);
    expect(barIndex).toBeGreaterThan(0);
    const barFirst = [strokes[barIndex], ...strokes.filter((_, i) => i !== barIndex)];
    const barLast = [...strokes.filter((_, i) => i !== barIndex), strokes[barIndex]];
    expect(textOf(recognizeNumber(strokes))).toBe('3/8');
    expect(textOf(recognizeNumber(barFirst))).toBe('3/8');
    expect(textOf(recognizeNumber(barLast))).toBe('3/8');
    expect(textOf(recognizeNumber(scramble(strokes, 1)))).toBe('3/8');
    expect(textOf(recognizeNumber(scramble(strokes, 2)))).toBe('3/8');
  });

  it('returns unknown with best-effort text for a mixed number', () => {
    const frac = composeFraction('3', '4', { seed: 37, left: 140 });
    const whole = compose('2', { seed: 38, left: 40, top: 100, height: 70 });
    const r = recognizeNumber([...whole, ...frac]);
    expect(r).toMatchObject({ kind: 'unknown', text: '2 3/4' });
  });

  it('returns unknown for a zero denominator', () => {
    expect(recognizeNumber(composeFraction('3', '0', { seed: 36 })).kind).toBe('unknown');
  });

  it('reads inline "3/4" with a tall slash', () => {
    const H = 70;
    const three = place(samplesOf(3)[0].strokes, 40, 100, H);
    const four = place(samplesOf(4, 'closed')[0].strokes, 40 + three.width + 0.9 * H, 100, H);
    const sx = 40 + three.width + 0.15 * H;
    const slash = line({ x: sx, y: 100 + 1.25 * H }, { x: sx + 0.6 * H, y: 100 - 0.25 * H }, 1, rng(3));
    const r = recognizeNumber([...three.strokes, slash, ...four.strokes]);
    expect(r).toMatchObject({ kind: 'fraction', text: '3/4', value: 0.75 });
  });
});

describe('recognizeNumber: robustness', () => {
  it('is independent of stroke order and direction', () => {
    for (const [t, seed] of [
      ['457', 41],
      ['-3,5', 42],
      ['71', 43],
    ] as const) {
      const strokes = compose(t, { seed, styles: { '4': 'open', '5': 'two_stroke', '7': 'crossed' } });
      const expected = t;
      expect(textOf(recognizeNumber(strokes))).toBe(expected);
      expect(textOf(recognizeNumber(scramble(strokes, 1)))).toBe(expected);
      expect(textOf(recognizeNumber(scramble(strokes, 9)))).toBe(expected);
    }
  });

  it('handles the 5 top bar drawn last', () => {
    const strokes = compose('55', { seed: 44, styles: { '5': 'two_stroke' } });
    // compose emits [body, bar, body, bar]; move both bars to the end
    const reordered = [strokes[0], strokes[2], strokes[1], strokes[3]];
    expect(textOf(recognizeNumber(reordered))).toBe('55');
  });

  it('is scale invariant', () => {
    for (const height of [30, 80, 200]) {
      expect(textOf(recognizeNumber(compose('2,5', { seed: 45, height })))).toBe('2,5');
    }
  });

  it('reads random 1-4 digit numbers (>= 85% exact)', () => {
    const r = rng(2024);
    let ok = 0;
    const N = 60;
    for (let i = 0; i < N; i++) {
      const len = 1 + Math.floor(r() * 4);
      let t = String(1 + Math.floor(r() * 9));
      for (let k = 1; k < len; k++) t += String(Math.floor(r() * 10));
      if (r() < 0.2) t = '-' + t;
      if (r() < 0.2 && t.replace('-', '').length > 1) t = t.slice(0, -1) + ',' + t.slice(-1);
      if (textOf(recognizeNumber(compose(t, { seed: 1000 + i }))) === t) ok++;
    }
    expect(ok / N).toBeGreaterThanOrEqual(0.85);
  });
});
