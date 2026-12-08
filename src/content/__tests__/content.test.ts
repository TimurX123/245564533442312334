import { courses, getLesson, nextLessonAfter, suggestNext } from '..';
import { mathToPlain, parseMath } from '@/components/mathParse';
import { parabolaRoots } from '@/widgets/Plane';

import type { Step, WidgetSpec } from '../types';

const allSteps: { where: string; step: Step }[] = courses.flatMap((c) =>
  c.lessons.flatMap((l) => l.steps.map((step, i) => ({ where: `${c.id}/${l.id}#${i + 1}`, step }))),
);

const range = (lo: number, hi: number, step = 1) => {
  const out: number[] = [];
  for (let v = lo; v <= hi + 1e-9; v += step) out.push(Number(v.toFixed(6)));
  return out;
};

/** Can the learner actually reach the widget's goal? */
function goalReachable(w: WidgetSpec): boolean {
  switch (w.kind) {
    case 'fractionPie': {
      if (!w.goal) return true;
      const dens = w.denominatorSlider ? range(w.denominatorSlider.min, w.denominatorSlider.max) : [w.denominator];
      return dens.some((d) => Number.isInteger((w.goal!.numerator * d) / w.goal!.denominator));
    }
    case 'fractionBars': {
      const dens = w.bottom.denominatorSlider ? range(w.bottom.denominatorSlider.min, w.bottom.denominatorSlider.max) : [w.bottom.denominator];
      return dens.some((d) => Number.isInteger((w.top.numerator * d) / w.top.denominator));
    }
    case 'numberLine': {
      if (!w.goal) return true;
      const parts = w.partsSlider ? range(w.partsSlider.min, w.partsSlider.max) : [w.parts];
      const inside = w.goal.value >= w.min && w.goal.value <= w.max;
      return inside && parts.some((p) => Math.abs(Math.round(w.goal!.value * p) - w.goal!.value * p) < 1e-9);
    }
    case 'balance':
      return true;
    case 'pythagoras': {
      if (!w.goal) return true;
      const max = w.max ?? 8;
      return range(1, max).some((a) => range(1, max).some((b) => Math.abs(Math.hypot(a, b) - w.goal!.c) < 1e-9));
    }
    case 'lineGraph':
      return !w.target || (range(-3, 3, 0.5).includes(w.target.k) && range(-5, 5).includes(w.target.b));
    case 'parabola': {
      const targetOk =
        !w.target ||
        (w.target.a !== 0 && range(-2, 2, 0.5).includes(w.target.a) && range(-4, 4).includes(w.target.m) && range(-4, 4).includes(w.target.n));
      if (!w.goal) return targetOk;
      const sl = w.sliders ?? ['a', 'm', 'n'];
      const as = sl.includes('a') ? range(-2, 2, 0.5).filter((v) => v !== 0) : [w.a];
      const ms = sl.includes('m') ? range(-4, 4) : [w.m];
      const ns = sl.includes('n') ? range(-4, 4) : [w.n];
      const startSolved = parabolaRoots(w.a, w.m, w.n).length === w.goal.roots;
      const reachable = as.some((a) => ms.some((m) => ns.some((n) => parabolaRoots(a, m, n).length === w.goal!.roots)));
      return targetOk && reachable && !startSolved;
    }
    case 'diffSquares':
      return w.a > w.b && w.b >= 1 && w.a <= 9 && w.a >= 3;
    case 'completeSquare': {
      const h = w.b / 2;
      const side = Math.sqrt(w.c + h * h);
      return w.b > 0 && w.b % 2 === 0 && w.c > 0 && Number.isInteger(side) && side > h;
    }
    case 'fractionAdd': {
      const l = (w.a[1] * w.b[1]) / gcdOf(w.a[1], w.b[1]);
      return w.a[0] < w.a[1] * 2 && w.b[0] < w.b[1] * 2 && l <= (w.max ?? 24) && w.a[1] !== w.b[1];
    }
    case 'fractionMultiply':
      return w.a[0] <= w.a[1] && w.b[0] <= w.b[1] && w.a[1] <= 8 && w.b[1] <= 8;
    case 'areaModel':
      return w.values.length === (w.mode === 'square' ? 2 : 3) && w.values.every((v) => v >= 1 && v <= (w.max ?? 6));
    case 'handshakes':
      return !w.goal || w.goal.n <= w.max;
    default:
      return true;
  }
}

function gcdOf(a: number, b: number): number {
  return b ? gcdOf(b, a % b) : a;
}

function hasGoal(w: WidgetSpec): boolean {
  switch (w.kind) {
    case 'fractionPie':
    case 'numberLine':
    case 'pythagoras':
    case 'handshakes':
      return !!w.goal;
    case 'fractionBars':
    case 'balance':
      return !!w.goal;
    case 'lineGraph':
      return !!w.target;
    case 'parabola':
      return !!w.target || !!w.goal;
    case 'diffSquares':
    case 'completeSquare':
    case 'fractionAdd':
      return !!w.goal;
    default:
      return false;
  }
}

describe('course content', () => {
  it('has unique course and lesson ids', () => {
    const ids = courses.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const c of courses) {
      const lids = c.lessons.map((l) => l.id);
      expect(new Set(lids).size).toBe(lids.length);
      expect(c.lessons.length).toBeGreaterThan(0);
    }
  });

  it.each(allSteps)('$where is well-formed', ({ step }) => {
    const widgets = step.blocks.flatMap((b) => (b.type === 'widget' ? [b.widget] : []));
    for (const w of widgets) expect(goalReachable(w)).toBe(true);

    const q = step.question;
    if (!q) return;
    if (q.type === 'choice') {
      expect(q.options.filter((o) => o.correct)).toHaveLength(1);
      for (const o of q.options) expect(o.text || o.visual).toBeTruthy();
    }
    if (q.type === 'widget') {
      expect(widgets).toHaveLength(1);
      expect(hasGoal(widgets[0])).toBe(true);
    }
    if (q.type === 'fraction') expect(q.answer[1]).not.toBe(0);
  });

  it('starts every balance in equilibrium', () => {
    for (const { step, where } of allSteps) {
      for (const b of step.blocks) {
        if (b.type === 'widget' && b.widget.kind === 'balance') {
          const w = b.widget;
          expect([where, w.left.x * w.x + w.left.units]).toEqual([where, w.right.x * w.x + w.right.units]);
        }
      }
    }
  });

  it('writes every formula with balanced braces', () => {
    for (const { step, where } of allSteps) {
      const formulas = [
        ...step.blocks.flatMap((b) => (b.type === 'math' ? [b.text] : b.type === 'steps' ? b.lines.map((l) => l.math) : [])),
        ...(step.solutionMath ?? []),
      ];
      for (const f of formulas) expect([where, f, mathToPlain(parseMath(f)).match(/[{}]/)]).toEqual([where, f, null]);
    }
  });

  it('every lesson ends with something to answer', () => {
    for (const c of courses) for (const l of c.lessons) expect(l.steps.some((s) => s.question)).toBe(true);
  });
});

describe('navigation helpers', () => {
  it('finds lessons and the next one', () => {
    const first = courses[0];
    expect(getLesson(first.id, first.lessons[0].id)?.lesson).toBe(first.lessons[0]);
    expect(nextLessonAfter(first.id, first.lessons[0].id)).toBe(first.lessons[1]);
    expect(nextLessonAfter(first.id, first.lessons[first.lessons.length - 1].id)).toBeUndefined();
    expect(getLesson('nope', 'nope')).toBeUndefined();
  });

  it('suggests the first unfinished lesson of the latest course', () => {
    expect(suggestNext({})?.lesson).toBe(courses[0].lessons[0]);
    const geo = courses.find((c) => c.id === 'geometry')!;
    const next = suggestNext({ [`geometry/${geo.lessons[0].id}`]: { completedAt: '2026-12-01T10:00:00Z' } });
    expect(next?.lesson).toBe(geo.lessons[1]);
  });
});
