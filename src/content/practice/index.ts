import type { Lesson, PracticeGenerator, PracticeSpec, Step } from '../types';
import { powers, quadratics } from './algebra';
import { generateSet, problemsToSteps, type Generator } from './core';
import { equationsMix, fractionEquations } from './equations';
import { fractionExpressions, fractionsMix, mixedNumbers } from './fractions';

export const GENERATORS: Record<PracticeGenerator, Generator> = {
  fractions: fractionsMix,
  mixedNumbers,
  fractionExpressions,
  equations: equationsMix,
  fractionEquations,
  quadratics,
  powers,
};

/** A fresh set of practice steps; the same seed gives the same set. */
export function generatePractice(spec: PracticeSpec, seed: number): Step[] {
  return problemsToSteps(generateSet(GENERATORS[spec.generator], spec.count, seed));
}

/** A practice lesson: `steps` holds a sample set, the player regenerates them on every visit. */
export function practiceLesson(meta: Omit<Lesson, 'steps' | 'practice'>, spec: PracticeSpec): Lesson {
  return { ...meta, practice: spec, steps: generatePractice(spec, 1) };
}

/** The lesson as it should be played now: practice lessons get new problems. */
export function withFreshPractice(lesson: Lesson, seed: number): Lesson {
  return lesson.practice ? { ...lesson, steps: generatePractice(lesson.practice, seed) } : lesson;
}
