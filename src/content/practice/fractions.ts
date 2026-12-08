import { Q, fractionAnswer, gcd, lcm, properFraction, retry, type Generator, type Problem, type Rng } from './core';

const PROMPT = 'Вычисли. Ответ — несократимая дробь или целое число.';
const PROMPT_MIXED = 'Вычисли. Ответ запиши неправильной дробью или целым числом.';

/** "= 9/12 = 3/4" style tail: shows the unreduced value only when it differs. */
const finish = (rawN: number, rawD: number): string => {
  const r = new Q(rawN, rawD);
  return r.n === rawN && r.d === rawD ? `= ${r.toMath()}` : `= ${rawN}/${rawD} = ${r.toMath()}`;
};

/* ───────────── a/b ± c/d ───────────── */

export const addSub: Generator = (rng, level) =>
  retry(() => {
    const hi = level < 0.5 ? 10 : 16;
    let a = properFraction(rng, 2, hi);
    let b = properFraction(rng, 2, hi);
    if (a.d === b.d) return null;
    const L = lcm(a.d, b.d);
    if (L > (level < 0.5 ? 36 : 72) || L === Math.max(a.d, b.d)) {
      // One denominator dividing the other is too easy past the first problems.
      if (level > 0.2 || L > 36) return null;
    }
    const minus = rng.chance(0.5);
    if (minus && a.value < b.value) [a, b] = [b, a];
    const op = minus ? '−' : '+';
    const ka = (a.n * L) / a.d;
    const kb = (b.n * L) / b.d;
    const raw = minus ? ka - kb : ka + kb;
    return {
      expr: `${a.toMath()} ${op} ${b.toMath()}`,
      prompt: PROMPT,
      question: fractionAnswer(new Q(raw, L)),
      hint: `Общий знаменатель — НОК(${a.d}, ${b.d}) = ${L}.`,
      lines: [`${a.toMath()} ${op} ${b.toMath()} = ${ka}/${L} ${op} ${kb}/${L}`, finish(raw, L)],
    };
  });

/* ───────────── a/b · c/d and a/b : c/d ───────────── */

export const mulDiv: Generator = (rng, level) =>
  retry(() => {
    const hi = level < 0.5 ? 12 : 25;
    const a = new Q(rng.int(1, hi), rng.int(2, hi));
    const b = new Q(rng.int(1, hi), rng.int(2, hi));
    if (a.isInt || b.isInt || b.n === 1) return null;
    // Cross-cancelling must be possible, and the answer small.
    const g1 = gcd(a.n, b.d);
    const g2 = gcd(b.n, a.d);
    if (g1 === 1 && g2 === 1) return null;
    const r = a.mul(b);
    if (r.d > 40 || r.n > 60) return null;
    const lines: string[] = [];
    let expr: string;
    let hint: string;
    if (rng.chance(0.5)) {
      // Division: show the flipped divisor.
      const divisor = b.inv();
      expr = `${a.toMath()} : ${divisor.toMath()}`;
      lines.push(`${expr} = ${a.toMath()} · ${b.toMath()}`);
      hint = 'Делить на дробь — значит умножать на перевёрнутую дробь.';
    } else {
      expr = `${a.toMath()} · ${b.toMath()}`;
      hint = 'Перед умножением сократи крест-накрест: числитель одной дроби со знаменателем другой.';
    }
    lines.push(`= {${a.n} · ${b.n}}/{${a.d} · ${b.d}} = {${a.n / g1} · ${b.n / g2}}/{${a.d / g2} · ${b.d / g1}}`);
    lines.push(`= ${r.toMath()}`);
    return { expr, prompt: PROMPT, question: fractionAnswer(r), hint, lines };
  });

/* ───────────── Mixed numbers ───────────── */

const mixedOf = (rng: Rng, maxWhole: number) => {
  const f = properFraction(rng, 2, 9);
  return new Q(rng.int(1, maxWhole)).add(f);
};

export const mixedNumbers: Generator = (rng, level) =>
  retry(() => {
    const op = level < 0.35 ? rng.pick(['+', '−'] as const) : level < 0.7 ? rng.pick(['−', '·'] as const) : rng.pick(['·', ':', '−'] as const);
    const big = op === '+' || op === '−';
    let a = mixedOf(rng, big ? 6 : 3);
    let b = mixedOf(rng, big ? 4 : 3);
    if (op === '−' && a.value <= b.value) [a, b] = [b, a];
    if (a.eq(b)) return null;
    const r = op === '+' ? a.add(b) : op === '−' ? a.sub(b) : op === '·' ? a.mul(b) : a.div(b);
    if (r.d > 36 || r.n > 150) return null;
    const lines = [`${a.toMixed()} ${op} ${b.toMixed()} = ${a.toMath()} ${op} ${b.toMath()}`];
    if (op === '+' || op === '−') {
      const L = lcm(a.d, b.d);
      const ka = (a.n * L) / a.d;
      const kb = (b.n * L) / b.d;
      if (a.d !== b.d) lines.push(`= ${ka}/${L} ${op} ${kb}/${L}`);
      lines.push(finish(op === '+' ? ka + kb : ka - kb, L));
    } else {
      const c = op === ':' ? b.inv() : b;
      if (op === ':') lines.push(`= ${a.toMath()} · ${c.toMath()}`);
      lines.push(finish(a.n * c.n, a.d * c.d));
    }
    if (!r.isInt && r.n > r.d) lines.push(`= ${r.toMixed()}`);
    return {
      expr: `${a.toMixed()} ${op} ${b.toMixed()}`,
      prompt: PROMPT_MIXED,
      question: fractionAnswer(r),
      hint: 'Сначала переведи смешанные числа в неправильные дроби: 2 1/3 = 7/3.',
      lines,
    };
  });

/* ───────────── Expressions: order of operations, multi-storey fractions ───────────── */

type Template = (rng: Rng) => Problem | null;

const small = (rng: Rng) => (rng.chance(0.2) ? new Q(rng.int(1, 3)) : properFraction(rng, 2, 8));
const ok = (r: Q) => r.n > 0 && r.d <= 48 && r.n <= 120;

const templates: Template[] = [
  // (A + B) · C
  (rng) => {
    const [A, B, C] = [small(rng), small(rng), properFraction(rng, 2, 9)];
    const S = A.add(B);
    const r = S.mul(C);
    if (!ok(r) || A.isInt || B.isInt) return null;
    return {
      expr: `(${A.toMath()} + ${B.toMath()}) · ${C.toMath()}`,
      prompt: PROMPT,
      question: fractionAnswer(r),
      hint: 'Сначала скобки.',
      lines: [`= ${S.toMath()} · ${C.toMath()}`, `= ${r.toMath()}`],
    };
  },
  // A − B · C
  (rng) => {
    const [A, B, C] = [small(rng), properFraction(rng, 2, 9), properFraction(rng, 2, 9)];
    const P = B.mul(C);
    const r = A.sub(P);
    if (!ok(r)) return null;
    return {
      expr: `${A.toMath()} − ${B.toMath()} · ${C.toMath()}`,
      prompt: PROMPT,
      question: fractionAnswer(r),
      hint: 'Умножение раньше вычитания.',
      lines: [`= ${A.toMath()} − ${P.toMath()}`, `= ${r.toMath()}`],
    };
  },
  // A : B + C
  (rng) => {
    const [A, B, C] = [properFraction(rng, 2, 9), properFraction(rng, 2, 9), small(rng)];
    const D = A.div(B);
    const r = D.add(C);
    if (!ok(r)) return null;
    return {
      expr: `${A.toMath()} : ${B.toMath()} + ${C.toMath()}`,
      prompt: PROMPT,
      question: fractionAnswer(r),
      hint: 'Деление раньше сложения.',
      lines: [`= ${A.toMath()} · ${B.inv().toMath()} + ${C.toMath()}`, `= ${D.toMath()} + ${C.toMath()}`, `= ${r.toMath()}`],
    };
  },
  // (A − B) : (C + D)
  (rng) => {
    const [A, B, C, D] = [small(rng), properFraction(rng, 2, 9), properFraction(rng, 2, 9), properFraction(rng, 2, 9)];
    const S = A.sub(B);
    const T = C.add(D);
    if (S.n <= 0) return null;
    const r = S.div(T);
    if (!ok(r)) return null;
    return {
      expr: `(${A.toMath()} − ${B.toMath()}) : (${C.toMath()} + ${D.toMath()})`,
      prompt: PROMPT,
      question: fractionAnswer(r),
      hint: 'Посчитай обе скобки, потом раздели.',
      lines: [`= ${S.toMath()} : ${T.toMath()}`, `= ${S.toMath()} · ${T.inv().toMath()}`, `= ${r.toMath()}`],
    };
  },
  // {A + B}/{C − D}
  (rng) => {
    const [A, B, C, D] = [small(rng), properFraction(rng, 2, 9), small(rng), properFraction(rng, 2, 9)];
    const S = A.add(B);
    const T = C.sub(D);
    if (T.n <= 0) return null;
    const r = S.div(T);
    if (!ok(r)) return null;
    return {
      expr: `{${A.toMath()} + ${B.toMath()}}/{${C.toMath()} − ${D.toMath()}}`,
      prompt: PROMPT,
      question: fractionAnswer(r),
      hint: 'Многоэтажная дробь — это деление верха на низ. Посчитай этажи по отдельности.',
      lines: [`= {${S.toMath()}}/{${T.toMath()}}`, `= ${S.toMath()} · ${T.inv().toMath()}`, `= ${r.toMath()}`],
    };
  },
  // a + 1/{b + 1/{c + 1/d}}: a three-storey continued fraction, counted bottom-up
  (rng) => {
    const [a, b, c, d] = [rng.int(0, 2), rng.int(1, 3), rng.int(1, 3), rng.int(2, 4)];
    const l1 = new Q(c).add(new Q(1, d));
    const l2 = new Q(b).add(l1.inv());
    const r = l2.inv().add(a);
    if (!ok(r)) return null;
    return {
      expr: `${a ? `${a} + ` : ''}1/{${b} + 1/{${c} + 1/${d}}}`,
      prompt: PROMPT,
      question: fractionAnswer(r),
      hint: 'Считай снизу вверх: сначала самый нижний этаж.',
      lines: [
        `${c} + 1/${d} = ${l1.toMath()}`,
        `${b} + 1/{${l1.toMath()}} = ${b} + ${l1.inv().toMath()} = ${l2.toMath()}`,
        `${a ? `${a} + ` : ''}1/{${l2.toMath()}} = ${r.toMath()}`,
      ],
    };
  },
];

export const fractionExpressions: Generator = (rng, level) => {
  // Early problems: one or two operations; later: multi-storey ones.
  const pool = level < 0.4 ? templates.slice(0, 3) : level < 0.7 ? templates.slice(1, 5) : templates.slice(3);
  return retry(() => rng.pick(pool)(rng));
};

/* ───────────── The mixed bag for the course-wide practice ───────────── */

export const fractionsMix: Generator = (rng, level) => {
  const gens: Generator[] =
    level < 0.3 ? [addSub, mulDiv] : level < 0.6 ? [addSub, mulDiv, mixedNumbers] : [mixedNumbers, fractionExpressions, fractionExpressions];
  return rng.pick(gens)(rng, level);
};
