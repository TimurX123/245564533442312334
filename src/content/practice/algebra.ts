import { Q, fractionAnswer, lin, num, retry, type Generator, type Problem, type Rng } from './core';

/* ───────────── Quadratic equations ───────────── */

/** x² + px + q, with readable signs: "x² − 5x + 6". */
const quad = (a: number, b: number, c: number) => {
  const lead = a === 1 ? 'x²' : a === -1 ? '−x²' : `${num(a)}x²`;
  const rest = lin(b, c);
  if (rest === '0') return lead;
  return rest.startsWith('−') ? `${lead} − ${rest.slice(1)}` : `${lead} + ${rest}`;
};

const nz = (rng: Rng, lo: number, hi: number) => {
  for (;;) {
    const v = rng.int(lo, hi);
    if (v !== 0) return v;
  }
};

export const quadratics: Generator = (rng, level) =>
  retry((): Problem | null => {
    const kind = level < 0.3 ? rng.pick([0, 1]) : level < 0.7 ? rng.pick([0, 2, 3]) : rng.pick([2, 3, 4]);
    if (kind === 0 || kind === 2) {
      // Integer roots; kind 2 adds a leading coefficient.
      const a = kind === 2 ? rng.pick([2, 3, -1, -2]) : 1;
      const r1 = rng.int(-9, 9);
      const r2 = rng.int(-9, 9);
      if (r1 === r2) return null;
      const b = -a * (r1 + r2);
      const c = a * r1 * r2;
      if (b === 0 && c === 0) return null;
      const D = b * b - 4 * a * c;
      const s = Math.sqrt(D);
      const big = Math.max(r1, r2);
      const askBig = rng.chance(0.5);
      return {
        expr: `${quad(a, b, c)} = 0`,
        prompt: askBig ? 'Найди больший корень.' : 'Найди меньший корень.',
        question: fractionAnswer(new Q(askBig ? big : Math.min(r1, r2))),
        hint: a === 1 ? 'По Виету: сумма корней равна второму коэффициенту с обратным знаком, произведение — свободному члену.' : 'Дискриминант: D = b² − 4ac.',
        solution: a === 1 ? `По Виету: x₁ + x₂ = ${num(-b)}, x₁ · x₂ = ${num(c)}.` : undefined,
        lines: [`D = ${b < 0 ? `(${num(b)})` : b}² − 4 · ${a < 0 ? `(${num(a)})` : a} · ${c < 0 ? `(${num(c)})` : c} = ${D}`, `x = {${num(-b)} ± ${s}}/{${num(2 * a)}}`, `x₁ = ${num(Math.min(r1, r2))},  x₂ = ${num(big)}`],
      };
    }
    if (kind === 1) {
      // Incomplete: x² − k² = 0 or x² + kx = 0.
      if (rng.chance(0.5)) {
        const k = rng.int(2, 12);
        return {
          expr: `x² − ${k * k} = 0`,
          prompt: 'Найди положительный корень.',
          question: fractionAnswer(new Q(k)),
          hint: 'Разность квадратов: x² − k² = (x − k)(x + k).',
          lines: [`(x − ${k})(x + ${k}) = 0`, `x = ${k} или x = −${k}`],
        };
      }
      const k = nz(rng, -12, 12);
      return {
        expr: `${quad(1, k, 0)} = 0`,
        prompt: 'Найди ненулевой корень.',
        question: fractionAnswer(new Q(-k)),
        hint: 'Вынеси x за скобку.',
        lines: [`x(${lin(1, k)}) = 0`, `x = 0 или x = ${num(-k)}`],
      };
    }
    if (kind === 3) {
      // Fractional root: (px − q)(x − r) = 0.
      const p = rng.pick([2, 3, 4, 5]);
      const q = nz(rng, -7, 7);
      const r = rng.int(-6, 6);
      const fr = new Q(q, p);
      if (fr.isInt) return null;
      const a = p;
      const b = -(q + p * r);
      const c = q * r;
      const D = b * b - 4 * a * c;
      return {
        expr: `${quad(a, b, c)} = 0`,
        prompt: 'Найди дробный корень.',
        question: fractionAnswer(fr),
        hint: 'D = b² − 4ac, x = (−b ± √D) : 2a.',
        lines: [`D = ${D} = ${Math.sqrt(D)}²`, `x = {${num(-b)} ± ${Math.sqrt(D)}}/{${2 * a}}`, `x₁ = ${fr.toMath()},  x₂ = ${num(r)}`],
      };
    }
    // Sum of squares of roots via Vieta: x₁² + x₂² = (x₁ + x₂)² − 2x₁x₂.
    const pq = [nz(rng, -9, 9), nz(rng, -12, 12)];
    const [p, q] = pq;
    if (p * p - 4 * q < 0) return null;
    const S = -p;
    const P = q;
    const ans = S * S - 2 * P;
    return {
      expr: `${quad(1, p, q)} = 0`,
      prompt: 'Не решая уравнение, найди x₁² + x₂².',
      question: fractionAnswer(new Q(ans)),
      hint: 'x₁² + x₂² = (x₁ + x₂)² − 2x₁x₂, а сумму и произведение даёт теорема Виета.',
      lines: [`x₁ + x₂ = ${num(S)},  x₁x₂ = ${num(P)}`, `x₁² + x₂² = ${S < 0 ? `(${num(S)})` : S}² − 2 · ${P < 0 ? `(${num(P)})` : P} = ${num(ans)}`],
    };
  });

/* ───────────── Powers and roots ───────────── */

const sup = (e: number | string) => (typeof e === 'number' && e >= 0 && e < 10 ? `^${e}` : `^{${typeof e === 'number' ? num(e) : e}}`);

export const powers: Generator = (rng, level) =>
  retry((): Problem | null => {
    const kind = level < 0.3 ? rng.pick([0, 1]) : level < 0.65 ? rng.pick([1, 2, 3]) : rng.pick([2, 3, 4, 5]);
    if (kind === 0 || kind === 1) {
      const a = rng.pick([2, 3, 5, 10]);
      const e = rng.int(a === 2 ? 0 : 0, a === 2 ? 5 : a === 10 ? 3 : 3);
      if (kind === 0) {
        // a^m · a^n : a^k
        const m = rng.int(2, 9);
        const n = rng.int(2, 9);
        const k = m + n - e;
        if (k < 1) return null;
        return {
          expr: `${a}${sup(m)} · ${a}${sup(n)} : ${a}${sup(k)}`,
          prompt: 'Вычисли.',
          question: fractionAnswer(new Q(a ** e)),
          hint: 'При умножении показатели складываются, при делении — вычитаются.',
          lines: [`= ${a}${sup(`${m} + ${n} − ${k}`)} = ${a}${sup(e)} = ${a ** e}`],
        };
      }
      // (a^m)^n : a^k
      const m = rng.int(2, 4);
      const n = rng.int(2, 4);
      const k = m * n - e;
      if (k < 1) return null;
      return {
        expr: `(${a}${sup(m)})${sup(n)} : ${a}${sup(k)}`,
        prompt: 'Вычисли.',
        question: fractionAnswer(new Q(a ** e)),
        hint: 'При возведении степени в степень показатели перемножаются.',
        lines: [`= ${a}${sup(m * n)} : ${a}${sup(k)} = ${a}${sup(e)} = ${a ** e}`],
      };
    }
    if (kind === 2) {
      // Negative exponents: (p/q)^−n
      const base = rng.chance(0.4) ? new Q(rng.pick([2, 3, 4, 5, 10])) : new Q(rng.int(1, 4), rng.int(2, 5));
      if (base.eq(1)) return null;
      const n = rng.int(1, 3);
      const r = base.pow(-n);
      if (r.n > 200 || r.d > 200) return null;
      const shown = base.isInt ? base.toMath() : `(${base.toMath()})`;
      const flipped = base.inv().isInt ? base.inv().toMath() : `(${base.inv().toMath()})`;
      return {
        expr: `${shown}${sup(-n)}`,
        prompt: 'Вычисли. Ответ — целое число или несократимая дробь.',
        question: fractionAnswer(r),
        hint: 'Минус в показателе переворачивает основание: a⁻ⁿ = 1/aⁿ.',
        lines: [`${shown}${sup(-n)} = ${flipped}${sup(n)} = ${r.toMath()}`],
      };
    }
    if (kind === 3) {
      // Fractional exponents: 8^{2/3}
      const table: [number, number][] = [
        [4, 2], [8, 3], [9, 2], [16, 2], [16, 4], [25, 2], [27, 3], [32, 5], [64, 3], [64, 2], [81, 4], [125, 3], [100, 2],
      ];
      const [N, k] = rng.pick(table);
      const rootV = Math.round(N ** (1 / k));
      const m = rng.pick([1, 2, 3, -1, -2].filter((v) => Math.abs(rootV ** v) <= 1000));
      if (m === 1 && rng.chance(0.5)) return null;
      const r = new Q(rootV).pow(m);
      return {
        expr: `${N}${sup(`${m < 0 ? '−' : ''}${Math.abs(m)}/${k}`)}`,
        prompt: 'Вычисли. Ответ — целое число или несократимая дробь.',
        question: fractionAnswer(r),
        hint: `Знаменатель показателя — корень: ${N}${sup(`1/${k}`)} — это корень ${k}-й степени из ${N}.`,
        lines: [`${N}${sup(`1/${k}`)} = ${rootV}`, `${N}${sup(`${m < 0 ? '−' : ''}${Math.abs(m)}/${k}`)} = ${rootV}${sup(m)} = ${r.toMath()}`],
      };
    }
    if (kind === 4) {
      // √a · √b with a·b a perfect square
      const s = rng.int(2, 12);
      const a = rng.pick([2, 3, 5, 6, 7]);
      const sq = s * s;
      const b = sq * a;
      const two = rng.chance(0.5);
      return two
        ? {
            expr: `√{${a}} · √{${b}}`,
            prompt: 'Вычисли.',
            question: fractionAnswer(new Q(s * a)),
            hint: '√a · √b = √(ab).',
            lines: [`= √{${a * b}} = √{${s * a}²} = ${s * a}`],
          }
        : {
            expr: `{√{${b}}}/{√{${a}}}`,
            prompt: 'Вычисли.',
            question: fractionAnswer(new Q(s)),
            hint: '√a : √b = √(a : b).',
            lines: [`= √{${b} : ${a}} = √{${sq}} = ${s}`],
          };
    }
    // Mixed rules: 2^n · 4^m : 8^k  →  powers of 2
    const n = rng.int(1, 6);
    const m = rng.int(1, 4);
    const k = rng.int(1, 4);
    const e = n + 2 * m - 3 * k;
    if (e < -3 || e > 6) return null;
    const r = new Q(2).pow(e);
    return {
      expr: `2${sup(n)} · 4${sup(m)} : 8${sup(k)}`,
      prompt: 'Вычисли. Ответ — целое число или несократимая дробь.',
      question: fractionAnswer(r),
      hint: 'Приведи всё к основанию 2: 4 = 2², 8 = 2³.',
      lines: [`= 2${sup(n)} · 2${sup(2 * m)} : 2${sup(3 * k)}`, `= 2${sup(`${n} + ${2 * m} − ${3 * k}`)} = 2${sup(e)} = ${r.toMath()}`],
    };
  });
