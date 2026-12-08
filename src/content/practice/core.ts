import type { Question, Step } from '../types';

/* ───────────── Exact fractions ───────────── */

export function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

export const lcm = (a: number, b: number) => Math.abs(a * b) / gcd(a, b);

/** A rational number in lowest terms with a positive denominator. */
export class Q {
  readonly n: number;
  readonly d: number;

  constructor(n: number, d = 1) {
    if (d === 0) throw new Error('zero denominator');
    const g = gcd(n, d) || 1;
    const s = d < 0 ? -1 : 1;
    this.n = (s * n) / g || 0;
    this.d = (s * d) / g;
  }

  static of(x: Q | number): Q {
    return x instanceof Q ? x : new Q(x);
  }

  add(o: Q | number) {
    const b = Q.of(o);
    return new Q(this.n * b.d + b.n * this.d, this.d * b.d);
  }
  sub(o: Q | number) {
    const b = Q.of(o);
    return new Q(this.n * b.d - b.n * this.d, this.d * b.d);
  }
  mul(o: Q | number) {
    const b = Q.of(o);
    return new Q(this.n * b.n, this.d * b.d);
  }
  div(o: Q | number) {
    const b = Q.of(o);
    return new Q(this.n * b.d, this.d * b.n);
  }
  neg() {
    return new Q(-this.n, this.d);
  }
  inv() {
    return new Q(this.d, this.n);
  }
  pow(e: number): Q {
    if (e < 0) return this.inv().pow(-e);
    return new Q(this.n ** e, this.d ** e);
  }
  get isInt() {
    return this.d === 1;
  }
  get value() {
    return this.n / this.d;
  }
  eq(o: Q | number) {
    const b = Q.of(o);
    return this.n === b.n && this.d === b.d;
  }
  /** For formula lines: "3/4", "−3/4", "5". */
  toMath(): string {
    const sign = this.n < 0 ? '−' : '';
    return this.d === 1 ? `${sign}${Math.abs(this.n)}` : `${sign}${Math.abs(this.n)}/${this.d}`;
  }
  /** Like toMath, but wrapped in brackets when negative (for use after an operator). */
  toMathParen(): string {
    return this.n < 0 ? `(${this.toMath()})` : this.toMath();
  }
  /** "2 1/3" for improper fractions, otherwise toMath(). */
  toMixed(): string {
    const a = Math.abs(this.n);
    if (this.d === 1 || a < this.d) return this.toMath();
    const whole = Math.floor(a / this.d);
    return `${this.n < 0 ? '−' : ''}${whole} ${a % this.d}/${this.d}`;
  }
}

/** −5 → "−5" (typographic minus). */
export const num = (v: number) => (v < 0 ? `−${Math.abs(v)}` : String(v));

/** a·x + b as text: "3x − 5", "x + 2", "−x", "4". */
export function lin(a: number | Q, b: number | Q, x = 'x'): string {
  const A = Q.of(a);
  const B = Q.of(b);
  let s = '';
  if (!A.eq(0)) {
    if (A.eq(1)) s = x;
    else if (A.eq(-1)) s = `−${x}`;
    // A fractional coefficient is braced so "1/2x" is not read as 1 over 2x.
    else s = A.isInt ? `${A.toMath()}${x}` : `${A.n < 0 ? '−' : ''}{${A.n < 0 ? A.neg().toMath() : A.toMath()}}${x}`;
  }
  if (B.eq(0)) return s || '0';
  if (!s) return B.toMath();
  return `${s} ${B.n < 0 ? '−' : '+'} ${B.n < 0 ? B.neg().toMath() : B.toMath()}`;
}

/* ───────────── Seeded randomness ───────────── */

export type Rng = {
  /** Integer in [lo, hi]. */
  int(lo: number, hi: number): number;
  pick<T>(xs: readonly T[]): T;
  chance(p: number): boolean;
};

export function makeRng(seed: number): Rng {
  let a = seed >>> 0 || 1;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (xs) => xs[Math.floor(next() * xs.length)],
    chance: (p) => next() < p,
  };
}

/** A random proper fraction in lowest terms with denominator in [dLo, dHi]. */
export function properFraction(rng: Rng, dLo = 2, dHi = 9): Q {
  for (;;) {
    const d = rng.int(dLo, dHi);
    const n = rng.int(1, d - 1);
    if (gcd(n, d) === 1) return new Q(n, d);
  }
}

/* ───────────── Problems → lesson steps ───────────── */

export type Problem = {
  /** The expression or equation, shown as a formula line. */
  expr: string;
  prompt: string;
  question: Question;
  hint?: string;
  /** Short text above the worked lines. */
  solution?: string;
  /** Worked calculation, one formula per line. */
  lines: string[];
};

/** level: 0 (first problem of the set) … 1 (last). */
export type Generator = (rng: Rng, level: number) => Problem;

/** A fraction-type question accepting integers too, in lowest terms. */
export const fractionAnswer = (q: Q): Question => ({ type: 'fraction', answer: [q.n, q.d], requireLowestTerms: true });

export function problemsToSteps(problems: Problem[], kicker = 'Пример'): Step[] {
  return problems.map((p, i) => ({
    kicker: `${kicker} ${i + 1} из ${problems.length}`,
    blocks: [{ type: 'math', text: p.expr }],
    prompt: p.prompt,
    question: p.question,
    hint: p.hint,
    solution: p.solution,
    solutionMath: p.lines,
  }));
}

/** Runs a generator `count` times with rising difficulty, skipping repeats and bad draws. */
export function generateSet(gen: Generator, count: number, seed: number): Problem[] {
  const rng = makeRng(seed);
  const out: Problem[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < count; i++) {
    const level = count === 1 ? 0 : i / (count - 1);
    let p = gen(rng, level);
    for (let tries = 0; seen.has(p.expr) && tries < 20; tries++) p = gen(rng, level);
    seen.add(p.expr);
    out.push(p);
  }
  return out;
}

/** Retries `make` until it returns a problem (generators return null for draws they reject). */
export function retry<T>(make: () => T | null, limit = 400): T {
  for (let i = 0; i < limit; i++) {
    const r = make();
    if (r) return r;
  }
  throw new Error('generator could not find a suitable problem');
}
