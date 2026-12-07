import type { Question } from '@/content/types';

export type ParsedAnswer =
  | { kind: 'number'; value: number }
  | { kind: 'fraction'; numerator: number; denominator: number; value: number };

/**
 * Parses what the learner typed or wrote: "42", "-7", "3,5", "3.5", "3/4", "−3/4", " 12 ".
 * Returns null for anything that is not a single number.
 */
export function parseAnswer(raw: string): ParsedAnswer | null {
  const text = raw.replace(/\s+/g, '').replace(/[−–—]/g, '-').replace(',', '.');
  if (!text) return null;
  const frac = /^(-?)(\d+)\/(-?\d+)$/.exec(text);
  if (frac) {
    const sign = frac[1] === '-' ? -1 : 1;
    const n = sign * Number(frac[2]);
    const d = Number(frac[3]);
    if (d === 0) return null;
    // Normalise sign to the numerator.
    const numerator = d < 0 ? -n : n;
    const denominator = Math.abs(d);
    return { kind: 'fraction', numerator, denominator, value: numerator / denominator };
  }
  if (/^-?(\d+\.?\d*|\.\d+)$/.test(text)) {
    return { kind: 'number', value: Number(text) };
  }
  return null;
}

export function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

export type CheckResult = {
  correct: boolean;
  /** Optional nudge shown to the learner when the answer is close but not accepted. */
  feedback?: string;
};

const EPS = 1e-9;

export function checkTextAnswer(question: Question, raw: string): CheckResult {
  const parsed = parseAnswer(raw);
  if (!parsed) return { correct: false, feedback: 'Не получилось прочитать число. Попробуй ещё раз.' };

  if (question.type === 'number') {
    const tol = question.tolerance ?? 0;
    const correct = Math.abs(parsed.value - question.answer) <= tol + EPS;
    return { correct };
  }

  if (question.type === 'fraction') {
    const [an, ad] = question.answer;
    const target = an / ad;
    if (Math.abs(parsed.value - target) > EPS) return { correct: false };
    if (question.requireLowestTerms && parsed.kind === 'fraction' && gcd(parsed.numerator, parsed.denominator) !== 1) {
      return { correct: false, feedback: 'Верно по значению, но дробь можно сократить. Запиши её в несократимом виде.' };
    }
    return { correct: true };
  }

  return { correct: false };
}

/** How the correct answer is shown to the learner. */
export function formatAnswer(question: Question): string {
  if (question.type === 'number') {
    const s = String(question.answer).replace('.', ',').replace('-', '−');
    return question.unit ? `${s}${question.unit === '°' ? '' : ' '}${question.unit}` : s;
  }
  if (question.type === 'fraction') {
    const [n, d] = question.answer;
    return `${n < 0 ? '−' : ''}${Math.abs(n)}/${d}`;
  }
  return '';
}

/** Pretty-prints raw input for display: "-3.5" → "−3,5". */
export function prettyAnswer(raw: string): string {
  return raw.replace(/-/g, '−').replace(/\./g, ',');
}
