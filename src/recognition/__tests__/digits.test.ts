import { classifyDigit } from '../index';
import { DIGITS, samplesOf } from './helpers';

/**
 * 300 synthetic handwritten digits in screen coordinates (ml/export.py): half
 * from training templates with unseen random seeds, half from held-out
 * templates never used in training.
 */
describe('classifyDigit on synthetic stroke digits', () => {
  const results = DIGITS.map((d) => ({ d, r: classifyDigit(d.strokes) }));

  it('has >= 93% accuracy over all samples', () => {
    const acc = results.filter(({ d, r }) => r.digit === d.label).length / results.length;
    expect(results.length).toBeGreaterThanOrEqual(250);
    expect(acc).toBeGreaterThanOrEqual(0.93);
  });

  it('has >= 93% accuracy on held-out templates only', () => {
    const ho = results.filter(({ d }) => d.holdout);
    const acc = ho.filter(({ d, r }) => r.digit === d.label).length / ho.length;
    expect(ho.length).toBeGreaterThan(50);
    expect(acc).toBeGreaterThanOrEqual(0.93);
  });

  it('recognises every digit class (>= 85% each)', () => {
    for (let k = 0; k < 10; k++) {
      const cls = results.filter(({ d }) => d.label === k);
      const acc = cls.filter(({ r }) => r.digit === k).length / cls.length;
      expect([k, acc >= 0.85]).toEqual([k, true]);
    }
  });

  it('reads crossed sevens as 7', () => {
    const sevens = samplesOf(7, /crossed/);
    expect(sevens.length).toBeGreaterThan(3);
    for (const s of sevens) expect(classifyDigit(s.strokes).digit).toBe(7);
  });

  it('reads "1" with a long flag (with or without base) as 1', () => {
    const ones = samplesOf(1, /flag/);
    expect(ones.length).toBeGreaterThan(5);
    const ok = ones.filter((s) => classifyDigit(s.strokes).digit === 1).length;
    expect(ok / ones.length).toBeGreaterThanOrEqual(0.9);
  });

  it('returns a probability distribution', () => {
    const r = classifyDigit(DIGITS[0].strokes);
    expect(r.probs).toHaveLength(10);
    expect(r.probs.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5);
    expect(r.confidence).toBe(r.probs[r.digit]);
  });

  it('handles empty input', () => {
    expect(classifyDigit([])).toEqual({ digit: -1, confidence: 0, probs: new Array(10).fill(0) });
  });

  it('is fast (per character, node)', () => {
    const t0 = Date.now();
    for (const d of DIGITS) classifyDigit(d.strokes);
    const perChar = (Date.now() - t0) / DIGITS.length;
    expect(perChar).toBeLessThan(10);
  });
});
