/**
 * On-device handwritten number recognition (pure TS, synchronous).
 *
 *   recognizeNumber(strokes) -> empty | number | fraction | unknown
 *   classifyDigit(strokes)   -> single digit 0..9 with probabilities
 *
 * Pipeline: geometry decides the layout (stacked fraction with a bar, inline
 * "a/b" slash, or a single line), the line is split into characters by
 * x-overlap of strokes, minus and decimal separator are recognised by
 * geometry, every remaining character group is rasterised to a 28x28
 * MNIST-like bitmap (rasterize.ts) and classified by a small CNN (model.ts).
 *
 * Confidence: every character has a confidence in 0..1 (softmax probability
 * for digits, a fixed geometric score for "-" and ","). The overall
 * confidence of a result is the PRODUCT of its character confidences, i.e. an
 * estimate of the probability that the whole answer was read correctly (so
 * longer answers naturally get somewhat lower values).
 *
 * Input: strokes in screen coordinates (dp or px, y grows downward), in the
 * order they were drawn (the order does not matter for the result).
 */
import { digitProbs } from './model';
import { rasterize } from './rasterize';
import {
  boxOf,
  findSlash,
  findStackedFraction,
  isFlat,
  referenceHeight,
  segmentLine,
  strokeInfo,
  strokesWithin,
  type StrokeInfo,
} from './segment';
import type { DigitPrediction, Pt, RecognitionResult, RecognizedChar } from './types';

export type { CharAlternative, DigitPrediction, Pt, RecognitionResult, RecognizedChar } from './types';
export { rasterize } from './rasterize';

/** Confidence assigned to geometrically detected symbols. */
const MINUS_CONFIDENCE = 0.97;
const COMMA_CONFIDENCE = 0.95;
/** If all ink fits into a box smaller than this (px/dp), the input is empty. */
const MIN_INK_EXTENT = 3;

/** Drop empty strokes and non-finite points (defensive: input comes from touch events). */
function nonEmpty(strokes: Pt[][]): Pt[][] {
  const out: Pt[][] = [];
  for (const s of strokes ?? []) {
    if (!Array.isArray(s)) continue;
    const pts = s.every((p) => Number.isFinite(p?.x) && Number.isFinite(p?.y))
      ? s
      : s.filter((p) => Number.isFinite(p?.x) && Number.isFinite(p?.y));
    if (pts.length > 0) out.push(pts);
  }
  return out;
}

/**
 * Classify the given strokes as ONE digit. Returns digit -1 with confidence 0
 * (and all-zero probs) for empty input.
 */
export function classifyDigit(strokes: Pt[][]): DigitPrediction {
  const s = nonEmpty(strokes);
  if (s.length === 0) return { digit: -1, confidence: 0, probs: new Array<number>(10).fill(0) };
  const probs = digitProbs(rasterize(s));
  let digit = 0;
  for (let i = 1; i < probs.length; i++) if (probs[i] > probs[digit]) digit = i;
  return { digit, confidence: probs[digit], probs };
}

function digitChar(strokes: StrokeInfo[]): RecognizedChar {
  const { digit, probs } = classifyDigit(strokes.map((s) => s.pts));
  const alternatives = probs
    .map((p, d) => ({ char: String(d), confidence: p }))
    .filter((a) => a.char !== String(digit))
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 3);
  return { char: String(digit), confidence: probs[digit], alternatives };
}

/**
 * Classify a group of strokes as one digit. If the group is suspiciously wide
 * and not confidently recognised, try to split it into two side-by-side
 * characters (cramped handwriting where neighbouring digits overlap) and keep
 * the split if both halves are confident digits.
 */
function readGlyph(strokes: StrokeInfo[], lineHeight: number, depth = 0): RecognizedChar[] {
  const whole = digitChar(strokes);
  if (depth >= 3 || strokes.length < 2) return [whole];
  const box = boxOf(strokes);
  const width = box.maxX - box.minX;
  // wider than any single digit -> always try; moderately wide -> only if unsure
  const veryWide = width >= 1.15 * lineHeight;
  if (!veryWide && (width < 0.8 * lineHeight || whole.confidence >= 0.95)) return [whole];
  const sorted = [...strokes].sort((a, b) => a.cx - b.cx);
  let best: { left: StrokeInfo[]; right: StrokeInfo[]; l: RecognizedChar; r: RecognizedChar } | null = null;
  for (let k = 1; k < sorted.length; k++) {
    const left = sorted.slice(0, k);
    const right = sorted.slice(k);
    const bl = boxOf(left);
    const br = boxOf(right);
    const wl = bl.maxX - bl.minX;
    const wr = br.maxX - br.minX;
    const overlap = Math.min(bl.maxX, br.maxX) - Math.max(bl.minX, br.minX);
    if (overlap > 0.5 * Math.min(wl, wr) + 0.05 * lineHeight) continue; // not side by side
    if (bl.maxY - bl.minY < 0.5 * lineHeight || br.maxY - br.minY < 0.5 * lineHeight) continue; // fragments
    const l = digitChar(left);
    const r = digitChar(right);
    if (!best || l.confidence * r.confidence > best.l.confidence * best.r.confidence) best = { left, right, l, r };
  }
  if (
    best &&
    Math.min(best.l.confidence, best.r.confidence) >= 0.85 &&
    (veryWide || best.l.confidence * best.r.confidence > whole.confidence + 0.15)
  ) {
    return [...readGlyph(best.left, lineHeight, depth + 1), ...readGlyph(best.right, lineHeight, depth + 1)];
  }
  return [whole];
}

type Token = { strokes: StrokeInfo[] | null; chars: RecognizedChar[] };

/** Recognise one line of characters (no fraction layout). */
function readLine(items: StrokeInfo[], H: number): RecognizedChar[] {
  const { items: line, lineHeight } = segmentLine(items, H);
  const toks: Token[] = line.map((it): Token => {
    if (it.type === 'minus') return { strokes: null, chars: [{ char: '-', confidence: MINUS_CONFIDENCE, alternatives: [] }] };
    if (it.type === 'comma') return { strokes: null, chars: [{ char: ',', confidence: COMMA_CONFIDENCE, alternatives: [] }] };
    return { strokes: it.strokes, chars: readGlyph(it.strokes, lineHeight) };
  });
  // Merge pass: two neighbouring characters that touch and overlap in x, one
  // of them much shorter than the line, may be one digit drawn in two strokes
  // (e.g. a "9" whose stem was drawn beside the loop rather than through it).
  // Merge if the merged glyph is a confident digit.
  for (let i = 0; i + 1 < toks.length; i++) {
    const a = toks[i];
    const b = toks[i + 1];
    if (!a.strokes || !b.strokes || a.chars.length !== 1 || b.chars.length !== 1) continue;
    const ba = boxOf(a.strokes);
    const bb = boxOf(b.strokes);
    if (Math.min(ba.maxX, bb.maxX) < Math.max(ba.minX, bb.minX)) continue; // no x-overlap
    if (Math.max(ba.maxX, bb.maxX) - Math.min(ba.minX, bb.minX) > lineHeight) continue; // too wide for one digit
    if (Math.min(ba.maxY - ba.minY, bb.maxY - bb.minY) > 0.7 * lineHeight) continue; // both full-height
    const touching = a.strokes.some((s) => b.strokes!.some((o) => strokesWithin(s, o, 0.05 * lineHeight)));
    if (!touching) continue;
    const strokes = [...a.strokes, ...b.strokes];
    const merged = digitChar(strokes);
    if (merged.confidence >= 0.85 && merged.confidence > a.chars[0].confidence * b.chars[0].confidence - 0.1) {
      toks.splice(i, 2, { strokes, chars: [merged] });
      i--;
    }
  }
  return toks.flatMap((t) => t.chars);
}

const product = (chars: RecognizedChar[]) => chars.reduce((p, c) => p * c.confidence, 1);
const textOf = (chars: RecognizedChar[]) => chars.map((c) => c.char).join('');

const NUMBER_RE = /^-?\d+(,\d+)?$/;
const INTEGER_RE = /^-?\d+$/;

function lineResult(chars: RecognizedChar[]): RecognitionResult {
  if (chars.length === 0) return { kind: 'empty' };
  const text = textOf(chars);
  const confidence = product(chars);
  if (!NUMBER_RE.test(text)) return { kind: 'unknown', text, confidence };
  return { kind: 'number', text, value: Number(text.replace(',', '.')), confidence, chars };
}

/**
 * Build a fraction result. `before`/`after` are characters found left/right of
 * a stacked fraction (other than a leading minus); if present the answer is
 * not a plain fraction (e.g. a mixed number) and the result is "unknown".
 */
function fractionResult(
  num: RecognizedChar[],
  den: RecognizedChar[],
  outerMinus: RecognizedChar | null,
  before: RecognizedChar[] = [],
  after: RecognizedChar[] = [],
): RecognitionResult {
  const numText = textOf(num);
  const denText = textOf(den);
  const all = [...(outerMinus ? [outerMinus] : []), ...before, ...num, ...den, ...after];
  const confidence = product(all);
  let text = `${outerMinus ? '-' : ''}${numText || '?'}/${denText || '?'}`;
  if (before.length) text = `${textOf(before)} ${text}`;
  if (after.length) text = `${text} ${textOf(after)}`;
  if (before.length || after.length || !INTEGER_RE.test(numText) || !INTEGER_RE.test(denText)) {
    return { kind: 'unknown', text, confidence };
  }
  let negative = !!outerMinus;
  if (numText.startsWith('-')) negative = !negative;
  if (denText.startsWith('-')) negative = !negative;
  const n = numText.replace('-', '');
  const d = denText.replace('-', '');
  if (Number(d) === 0) return { kind: 'unknown', text, confidence };
  const numerator = (negative ? '-' : '') + n;
  return {
    kind: 'fraction',
    text: `${numerator}/${d}`,
    numerator,
    denominator: d,
    value: Number(numerator) / Number(d),
    confidence,
  };
}

/**
 * Recognise a handwritten number.
 *
 * - integers: "42", negatives "-7", decimals with a Russian comma "3,5",
 *   "-0,25" (a dot or a comma near the baseline is accepted as separator);
 * - fractions written on paper (bar with numerator above and denominator
 *   below; a minus may precede the bar) or inline with a tall slash "3/4".
 *   For negative fractions the sign is carried by `numerator` ("-3"), the
 *   denominator is always positive; `value` = numerator / denominator;
 * - anything that does not form a valid number -> kind "unknown" with a
 *   best-effort text (e.g. "1,2,3").
 */
export function recognizeNumber(strokes: Pt[][]): RecognitionResult {
  const items = nonEmpty(strokes).map(strokeInfo);
  if (items.length === 0) return { kind: 'empty' };
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const s of items) {
    minX = Math.min(minX, s.minX);
    maxX = Math.max(maxX, s.maxX);
    minY = Math.min(minY, s.minY);
    maxY = Math.max(maxY, s.maxY);
  }
  if (Math.max(maxX - minX, maxY - minY) < MIN_INK_EXTENT) return { kind: 'empty' };

  const H = referenceHeight(items);

  const stacked = findStackedFraction(items, H);
  if (stacked) {
    const noise = (s: StrokeInfo) => s.ext < 0.15 * H;
    const left = stacked.left.filter((s) => !noise(s));
    const right = stacked.right.filter((s) => !noise(s));
    let outerMinus: RecognizedChar | null = null;
    let before: RecognizedChar[] = [];
    if (left.length > 0) {
      const m = left[0];
      if (left.length === 1 && isFlat(m, 0.35) && m.w >= 0.15 * H && Math.abs(m.cy - stacked.bar.cy) <= 0.5 * H) {
        outerMinus = { char: '-', confidence: MINUS_CONFIDENCE, alternatives: [] };
      } else {
        before = readLine(left, H);
        if (before.length === 0) before = [{ char: '?', confidence: 0.5, alternatives: [] }];
      }
    }
    let after: RecognizedChar[] = [];
    if (right.length > 0) {
      after = readLine(right, H);
      if (after.length === 0) after = [{ char: '?', confidence: 0.5, alternatives: [] }];
    }
    return fractionResult(
      readLine(stacked.numerator, H),
      readLine(stacked.denominator, H),
      outerMinus,
      before,
      after,
    );
  }

  const slash = findSlash(items, H);
  if (slash) {
    return fractionResult(readLine(slash.left, H), readLine(slash.right, H), null);
  }

  return lineResult(readLine(items, H));
}
