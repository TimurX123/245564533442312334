import { GENERATORS, generatePractice } from '..';
import { Q, generateSet, lin } from '../core';

/**
 * An independent evaluator for the formula syntax the generators print, so every generated answer
 * is checked against the expression the learner actually sees.
 *   + − · :   implicit multiplication (3x, 2(x + 1))   a/b and {…}/{…}   ^n ^{…}   ² ³   √{…}   "2 1/3"
 */
function evaluate(src: string, x = NaN): number {
  const s = src.replace(/\s+/g, ' ').trim();
  let i = 0;
  const peek = () => s[i];
  const skip = () => {
    while (s[i] === ' ') i++;
  };
  const expect = (ch: string) => {
    skip();
    if (s[i] !== ch) throw new Error(`expected ${ch} at ${i} in "${s}"`);
    i++;
  };

  function expr(): number {
    let v = term();
    for (;;) {
      skip();
      if (peek() === '+') {
        i++;
        v += term();
      } else if (peek() === '−' || peek() === '-') {
        i++;
        v -= term();
      } else return v;
    }
  }
  function term(): number {
    let v = unary();
    for (;;) {
      skip();
      const c = peek();
      if (c === '·') {
        i++;
        v *= unary();
      } else if (c === ':') {
        i++;
        v /= unary();
      } else if (c !== undefined && s[i - 1] !== ' ' && /[\d(x{√]/.test(c) && /[\d)x²³}]/.test(s[i - 1])) {
        // Implicit multiplication: 3x, 2(x + 1), x(x − 3).
        v *= unary();
      } else return v;
    }
  }
  function power(): number {
    let v = frac();
    for (;;) {
      if (peek() === '²') {
        i++;
        v = v ** 2;
      } else if (peek() === '³') {
        i++;
        v = v ** 3;
      } else if (peek() === '^') {
        i++;
        let e: number;
        if (peek() === '{') {
          i++;
          e = expr();
          expect('}');
        } else {
          let j = i;
          if (s[j] === '−') j++;
          while (/\d/.test(s[j])) j++;
          e = Number(s.slice(i, j).replace('−', '-'));
          i = j;
        }
        v = v ** e;
      } else return v;
    }
  }
  function unary(): number {
    skip();
    if (peek() === '−' || peek() === '-') {
      i++;
      return -unary();
    }
    return power();
  }
  /** A primary, possibly followed by "/primary" (a stacked fraction binds tightest). */
  function frac(): number {
    const v = primary();
    if (peek() === '/') {
      i++;
      return v / primary();
    }
    return v;
  }
  function primary(): number {
    skip();
    const c = peek();
    if (c === '(') {
      i++;
      const v = expr();
      expect(')');
      return v;
    }
    if (c === '{') {
      i++;
      const v = expr();
      expect('}');
      return v;
    }
    if (c === '√') {
      i++;
      if (peek() === '{') {
        i++;
        const v = expr();
        expect('}');
        return Math.sqrt(v);
      }
      return Math.sqrt(primary());
    }
    if (c === 'x') {
      i++;
      return x;
    }
    let j = i;
    while (/[\d,]/.test(s[j])) j++;
    if (j === i) throw new Error(`unexpected "${c}" at ${i} in "${s}"`);
    const v = Number(s.slice(i, j).replace(',', '.'));
    i = j;
    // A mixed number "2 1/3" binds like a single number.
    const mixed = /^ (\d+)\/(\d+)/.exec(s.slice(i));
    if (mixed) {
      i += mixed[0].length;
      return v + Number(mixed[1]) / Number(mixed[2]);
    }
    return v;
  }

  const v = expr();
  skip();
  if (i !== s.length) throw new Error(`trailing input at ${i} in "${s}"`);
  return v;
}

describe('the test evaluator itself', () => {
  it('reads the syntax', () => {
    expect(evaluate('1/2 + 1/3')).toBeCloseTo(5 / 6);
    expect(evaluate('2 1/3 · 3')).toBeCloseTo(7);
    expect(evaluate('{1 + 1/2}/{1 − 1/4}')).toBeCloseTo(2);
    expect(evaluate('1 + 1/{1 + 1/2}')).toBeCloseTo(5 / 3);
    expect(evaluate('3x − 5', 2)).toBe(1);
    expect(evaluate('2(x + 1) − 3(x − 2)', 4)).toBe(4);
    expect(evaluate('2 2/5 · 1 1/8')).toBeCloseTo(2.7);
    expect(evaluate('x² − 5x + 6', 3)).toBe(0);
    expect(evaluate('2^5 · 2^{−3}')).toBe(4);
    expect(evaluate('8^{2/3}')).toBeCloseTo(4);
    expect(evaluate('{√{50}}/{√{2}}')).toBeCloseTo(5);
    expect(evaluate('(2/3)^{−2}')).toBeCloseTo(9 / 4);
    expect(evaluate('{x − 3}/4', 7)).toBe(1);
    expect(evaluate('−x² + 1', 3)).toBe(-8);
  });
});

const SEEDS = Array.from({ length: 60 }, (_, k) => 1000 + k * 7919);

describe.each(Object.keys(GENERATORS) as (keyof typeof GENERATORS)[])('practice generator "%s"', (name) => {
  const sets = SEEDS.map((seed) => generateSet(GENERATORS[name], 12, seed));

  it('produces answers that match the expression shown', () => {
    for (const set of sets) {
      for (const p of set) {
        expect(p.question.type).toBe('fraction');
        if (p.question.type !== 'fraction') continue;
        const [n, d] = p.question.answer;
        expect(d).toBeGreaterThan(0);
        const ans = n / d;
        if (name === 'quadratics') {
          // Recover a, b, c from the polynomial shown, then check what the prompt asks for.
          const f = (v: number) => evaluate(p.expr.split('=')[0], v);
          const c = f(0);
          const a = (f(1) + f(-1)) / 2 - c;
          const b = (f(1) - f(-1)) / 2;
          const D = b * b - 4 * a * c;
          expect(D).toBeGreaterThanOrEqual(0);
          const roots = [(-b - Math.sqrt(D)) / (2 * a), (-b + Math.sqrt(D)) / (2 * a)].sort((u, v) => u - v);
          const close = (u: number) => Math.abs(u - ans) < 1e-9;
          const want: Record<string, boolean> = {
            'Найди больший корень.': close(roots[1]),
            'Найди меньший корень.': close(roots[0]),
            'Найди положительный корень.': roots.some((r) => r > 0 && close(r)),
            'Найди ненулевой корень.': roots.some((r) => r !== 0 && close(r)),
            'Найди дробный корень.': roots.some((r) => !Number.isInteger(Math.round(r * 1e9) / 1e9) && close(r)),
            'Не решая уравнение, найди x₁² + x₂².': close(roots[0] ** 2 + roots[1] ** 2),
          };
          expect([p.expr, p.prompt, want[p.prompt]]).toEqual([p.expr, p.prompt, true]);
        } else if (p.expr.includes('=')) {
          // An equation in x: the answer must satisfy it.
          const [left, right] = p.expr.split('=');
          const diff = evaluate(left, ans) - evaluate(right, ans);
          expect([p.expr, ans, Math.abs(diff) < 1e-9]).toEqual([p.expr, ans, true]);
        } else {
          expect([p.expr, Math.abs(evaluate(p.expr) - ans) < 1e-9]).toEqual([p.expr, true]);
        }
      }
    }
  });

  it('gives answers in lowest terms and keeps numbers readable', () => {
    for (const set of sets) {
      for (const p of set) {
        if (p.question.type !== 'fraction') continue;
        const [n, d] = p.question.answer;
        const q = new Q(n, d);
        expect([q.n, q.d]).toEqual([n, d]);
        expect(Math.abs(n)).toBeLessThanOrEqual(1000);
        expect(d).toBeLessThanOrEqual(200);
        expect(p.lines.length).toBeGreaterThan(0);
        expect(p.expr).not.toMatch(/NaN|undefined|Infinity|\+ −|− −|\+ \+/);
        for (const l of p.lines) expect(l).not.toMatch(/NaN|undefined|Infinity/);
      }
    }
  });

  it('does not repeat a problem within a set and is deterministic per seed', () => {
    for (const set of sets) expect(new Set(set.map((p) => p.expr)).size).toBe(set.length);
    expect(generatePractice({ generator: name, count: 8 }, 42)).toEqual(generatePractice({ generator: name, count: 8 }, 42));
  });
});

describe('equations have exactly one solution', () => {
  it.each(['equations', 'fractionEquations'] as const)('%s', (name) => {
    for (const seed of SEEDS) {
      for (const p of generateSet(GENERATORS[name], 12, seed)) {
        const [left, right] = p.expr.split('=');
        const f = (x: number) => evaluate(left, x) - evaluate(right, x);
        // Linear in x (after clearing denominators): a different x must not satisfy it.
        const [n, d] = p.question.type === 'fraction' ? p.question.answer : [0, 1];
        const probe = n / d + 1.37;
        expect(Math.abs(f(probe))).toBeGreaterThan(1e-9);
      }
    }
  });
});

describe('formatting helpers', () => {
  it('prints linear expressions with typographic signs', () => {
    expect(lin(3, -5)).toBe('3x − 5');
    expect(lin(1, 2)).toBe('x + 2');
    expect(lin(-1, 0)).toBe('−x');
    expect(lin(0, 4)).toBe('4');
    expect(lin(new Q(1, 2), new Q(-3, 4))).toBe('{1/2}x − 3/4');
    expect(lin(new Q(-2, 3), 1)).toBe('−{2/3}x + 1');
  });
});
