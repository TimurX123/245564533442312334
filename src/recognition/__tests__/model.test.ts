import modelCases from './fixtures/model.json';
import { decodeBase64Int8, digitLogits, digitProbs, modelInfo } from '../model';

type ModelCase = { name: string; image: number[]; logits: number[]; probs: number[] };
// Images + outputs of the int8 model computed by PyTorch in ml/export.py.
const CASES = modelCases as ModelCase[];

describe('model: parity with PyTorch', () => {
  it.each(CASES.map((c) => [c.name, c]))('%s', (_name, c) => {
    const img = Float32Array.from(c.image);
    const logits = Array.from(digitLogits(img));
    for (let i = 0; i < 10; i++) expect(Math.abs(logits[i] - c.logits[i])).toBeLessThan(1e-3);
    const probs = digitProbs(img);
    for (let i = 0; i < 10; i++) expect(Math.abs(probs[i] - c.probs[i])).toBeLessThan(1e-4);
    expect(probs.indexOf(Math.max(...probs))).toBe(c.probs.indexOf(Math.max(...c.probs)));
  });

  it('probabilities sum to 1', () => {
    const p = digitProbs(Float32Array.from(CASES[0].image));
    expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
  });

  it('reports its architecture', () => {
    const info = modelInfo();
    expect(info.ch).toHaveLength(3);
    expect(info.params).toBeGreaterThan(1000);
  });
});

describe('decodeBase64Int8', () => {
  it('decodes signed bytes', () => {
    // bytes 0, 1, 127, 128(-128), 255(-1) -> "AAF/gP8="
    expect(Array.from(decodeBase64Int8('AAF/gP8='))).toEqual([0, 1, 127, -128, -1]);
    expect(Array.from(decodeBase64Int8('AAF/'))).toEqual([0, 1, 127]);
  });
  it('rejects garbage', () => {
    expect(() => decodeBase64Int8('A$==')).toThrow();
  });
});
