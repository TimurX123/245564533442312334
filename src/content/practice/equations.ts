import { Q, fractionAnswer, lcm, lin, num, retry, type Generator, type Rng } from './core';

const PROMPT = 'Реши уравнение. x = ?';
const ANSWER_NOTE = 'Ответ — целое число или несократимая дробь.';

const nz = (rng: Rng, lo: number, hi: number) => {
  for (;;) {
    const v = rng.int(lo, hi);
    if (v !== 0) return v;
  }
};

/** Solution x: an integer early on, sometimes a fraction later. */
const root = (rng: Rng, level: number) => (level > 0.5 && rng.chance(0.35) ? new Q(nz(rng, -9, 9), rng.pick([2, 3, 4, 5])) : new Q(nz(rng, -9, 9)));

/** "a·x = b" → "x = b/a" lines. */
const isolate = (a: Q, b: Q): string[] => {
  const x = b.div(a);
  return a.eq(1) ? [`x = ${x.toMath()}`] : [`${lin(a, 0)} = ${b.toMath()}`, `x = ${b.toMath()} : ${a.toMathParen()} = ${x.toMath()}`];
};

/* ───────────── Linear: ax + b = c, ax + b = cx + d, brackets ───────────── */

export const linearEquations: Generator = (rng, level) =>
  retry(() => {
    const x = root(rng, level);
    const kind = level < 0.25 ? 0 : level < 0.6 ? rng.pick([0, 1, 1]) : rng.pick([1, 2, 2]);
    if (kind === 0) {
      const a = nz(rng, -9, 9);
      const b = nz(rng, -20, 20);
      const c = x.mul(a).add(b);
      if (!c.isInt || a === 1) return null;
      return {
        expr: `${lin(a, b)} = ${c.toMath()}`,
        prompt: PROMPT,
        question: fractionAnswer(x),
        hint: `Перенеси ${num(b)} в правую часть с противоположным знаком.`,
        solution: ANSWER_NOTE,
        lines: isolate(new Q(a), c.sub(b)),
      };
    }
    if (kind === 1) {
      const a = nz(rng, -9, 9);
      const c = nz(rng, -9, 9);
      if (a === c) return null;
      const b = nz(rng, -15, 15);
      const d = x.mul(a - c).add(b);
      if (!d.isInt) return null;
      return {
        expr: `${lin(a, b)} = ${lin(c, d)}`,
        prompt: PROMPT,
        question: fractionAnswer(x),
        hint: 'Иксы — в левую часть, числа — в правую. Переносишь — меняй знак.',
        solution: ANSWER_NOTE,
        lines: [`${lin(a, 0)} ${c < 0 ? '+' : '−'} ${lin(Math.abs(c), 0)} = ${d.toMath()} ${b < 0 ? '+' : '−'} ${Math.abs(b)}`, ...isolate(new Q(a - c), d.sub(b))],
      };
    }
    // p(x + q) − r(x − s) = t
    const p = rng.int(2, 7);
    const r = rng.int(2, 7);
    if (p === r) return null;
    const q = nz(rng, -8, 8);
    const s = nz(rng, -8, 8);
    const t = x.add(q).mul(p).sub(x.sub(s).mul(r));
    if (!t.isInt) return null;
    const left = `${p}(${lin(1, q)}) − ${r}(${lin(1, -s)})`;
    const constant = p * q + r * s;
    return {
      expr: `${left} = ${t.toMath()}`,
      prompt: PROMPT,
      question: fractionAnswer(x),
      hint: 'Раскрой скобки. Минус перед скобкой меняет знаки внутри неё.',
      solution: ANSWER_NOTE,
      lines: [`${p}x ${p * q < 0 ? '−' : '+'} ${Math.abs(p * q)} − ${r}x ${r * s < 0 ? '−' : '+'} ${Math.abs(r * s)} = ${t.toMath()}`, `${lin(p - r, constant)} = ${t.toMath()}`, ...isolate(new Q(p - r), t.sub(constant))],
    };
  });

/* ───────────── Equations with fractions ───────────── */

export const fractionEquations: Generator = (rng, level) =>
  retry(() => {
    const kind = level < 0.3 ? 0 : level < 0.65 ? rng.pick([0, 1, 2]) : rng.pick([1, 2, 3]);
    if (kind === 0) {
      // x/a ± x/b = c
      const a = rng.int(2, 6);
      const b = rng.int(2, 9);
      if (a === b) return null;
      const L = lcm(a, b);
      if (L > 36) return null;
      const minus = rng.chance(0.35);
      const coef = minus ? L / a - L / b : L / a + L / b;
      if (coef === 0) return null;
      const x = new Q(nz(rng, -4, 4) * L);
      const c = x.div(a).add(minus ? x.div(b).neg() : x.div(b));
      if (!c.isInt) return null;
      return {
        expr: `x/${a} ${minus ? '−' : '+'} x/${b} = ${c.toMath()}`,
        prompt: PROMPT,
        question: fractionAnswer(x),
        hint: `Умножь обе части на общий знаменатель ${L}.`,
        solution: `Умножаем обе части на ${L}, чтобы избавиться от дробей.`,
        lines: [`${L / a}x ${minus ? '−' : '+'} ${L / b}x = ${c.mul(L).toMath()}`, ...isolate(new Q(coef), c.mul(L))],
      };
    }
    if (kind === 1) {
      // (x + p)/a = (x + q)/b  →  b(x + p) = a(x + q)
      const a = rng.int(2, 7);
      const b = rng.int(2, 7);
      if (a === b) return null;
      const p = nz(rng, -9, 9);
      const q = nz(rng, -9, 9);
      const x = new Q(a * q - b * p, b - a);
      if (x.d > 6) return null;
      return {
        expr: `{${lin(1, p)}}/${a} = {${lin(1, q)}}/${b}`,
        prompt: PROMPT,
        question: fractionAnswer(x),
        hint: 'Это пропорция: произведение крайних равно произведению средних.',
        solution: `Перемножаем крест-накрест: ${b}(${lin(1, p)}) = ${a}(${lin(1, q)}).`,
        lines: [`${lin(b, b * p)} = ${lin(a, a * q)}`, ...isolate(new Q(b - a), new Q(a * q - b * p))],
      };
    }
    if (kind === 2) {
      // x/a − (x + p)/b = c
      const a = rng.int(2, 6);
      const b = rng.int(2, 6);
      if (a === b) return null;
      const L = lcm(a, b);
      const p = nz(rng, -6, 6);
      const x = new Q(nz(rng, -12, 12));
      const c = x.div(a).sub(x.add(p).div(b));
      if (!c.isInt) return null;
      const ka = L / a;
      const kb = L / b;
      if (ka === kb) return null;
      return {
        expr: `x/${a} − {${lin(1, p)}}/${b} = ${c.toMath()}`,
        prompt: PROMPT,
        question: fractionAnswer(x),
        hint: `Умножь всё на ${L}. Минус перед дробью относится ко всему числителю.`,
        solution: `Умножаем обе части на ${L}.`,
        lines: [`${ka}x − ${kb}(${lin(1, p)}) = ${c.mul(L).toMath()}`, `${lin(ka - kb, -kb * p)} = ${c.mul(L).toMath()}`, ...isolate(new Q(ka - kb), c.mul(L).add(kb * p))],
      };
    }
    // a/(x + p) = b/(x + q)  →  a(x + q) = b(x + p)
    const a = rng.int(1, 9);
    const b = rng.int(1, 9);
    if (a === b) return null;
    const p = nz(rng, -6, 6);
    const q = nz(rng, -6, 6);
    if (p === q) return null;
    const x = new Q(b * p - a * q, a - b);
    if (!x.isInt || x.add(p).eq(0) || x.add(q).eq(0)) return null;
    return {
      expr: `${a}/{${lin(1, p)}} = ${b}/{${lin(1, q)}}`,
      prompt: PROMPT,
      question: fractionAnswer(x),
      hint: 'Перемножь крест-накрест. И проверь, что знаменатели не обнуляются.',
      solution: `Крест-накрест: ${a}(${lin(1, q)}) = ${b}(${lin(1, p)}). При найденном x знаменатели не равны нулю.`,
      lines: [`${lin(a, a * q)} = ${lin(b, b * p)}`, ...isolate(new Q(a - b), new Q(b * p - a * q))],
    };
  });

export const equationsMix: Generator = (rng, level) => (level < 0.45 ? linearEquations(rng, level) : rng.chance(0.5) ? linearEquations(rng, level) : fractionEquations(rng, level));
