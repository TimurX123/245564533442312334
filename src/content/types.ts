import type { AccentName } from '@/theme';

/* ───────────── Interactive widgets ───────────── */

export type FractionPieSpec = {
  kind: 'fractionPie';
  shape?: 'circle' | 'bar';
  denominator: number;
  /** Initially shaded parts. */
  shaded?: number;
  /** Lets the learner change the number of parts with a slider. */
  denominatorSlider?: { min: number; max: number };
  /** Goal: shaded / parts must equal this fraction. */
  goal?: { numerator: number; denominator: number };
  /** Hide the live "3/8" readout (when it would give the answer away). */
  hideReadout?: boolean;
};

export type FractionBarsSpec = {
  kind: 'fractionBars';
  /** Reference bar (read-only). */
  top: { numerator: number; denominator: number };
  /** Learner's bar: tap pieces to shade, slider to re-cut. */
  bottom: { denominator: number; denominatorSlider?: { min: number; max: number } };
  /** Goal: shade the same amount as the top bar. */
  goal?: 'equal';
};

export type NumberLineSpec = {
  kind: 'numberLine';
  min: number;
  max: number;
  /** Number of equal parts each unit is cut into. */
  parts: number;
  start?: number;
  /** Show fraction labels under ticks (true) or only whole numbers. */
  fractionLabels?: boolean;
  goal?: { value: number };
  /** Allows the learner to change `parts` with a slider. */
  partsSlider?: { min: number; max: number };
};

export type BalanceSpec = {
  kind: 'balance';
  /** Hidden value of x (used to compute the tilt). */
  x: number;
  left: { x: number; units: number };
  right: { x: number; units: number };
  goal?: 'isolate';
};

export type TriangleSpec = {
  kind: 'triangle';
  /** Shows the parallel-line proof overlay toggle. */
  proof?: boolean;
};

export type PythagorasSpec = {
  kind: 'pythagoras';
  a: number;
  b: number;
  /** Squares slider bounds. */
  max?: number;
  goal?: { c: number };
};

export type LineGraphSpec = {
  kind: 'lineGraph';
  k: number;
  b: number;
  target?: { k: number; b: number };
  /** Which sliders are shown. */
  sliders?: ('k' | 'b')[];
};

export type ParabolaSpec = {
  kind: 'parabola';
  a: number;
  m: number;
  n: number;
  target?: { a: number; m: number; n: number };
  sliders?: ('a' | 'm' | 'n')[];
  /** Marks where the parabola crosses the x-axis and lists the roots. */
  showRoots?: boolean;
  /** Goal: the equation a(x − m)² + n = 0 must have exactly this many roots. */
  goal?: { roots: 0 | 1 | 2 };
};

/** A rectangle cut into labelled pieces: a(b + c) = ab + ac, or (a + b)² = a² + 2ab + b². */
export type AreaModelSpec = {
  kind: 'areaModel';
  mode: 'distribute' | 'square';
  /** Starting lengths: distribute → [a, b, c]; square → [a, b]. */
  values: number[];
  /** Upper bound of the sliders (default 6). */
  max?: number;
};

/** a² − b²: move the cut-off strip and the square becomes an (a + b) × (a − b) rectangle. */
export type DiffSquaresSpec = {
  kind: 'diffSquares';
  a: number;
  b: number;
  goal?: 'rearrange';
};

/** Al-Khwarizmi's picture for x² + bx = c: halve the strip, complete the corner, read off x. */
export type CompleteSquareSpec = {
  kind: 'completeSquare';
  /** Even, so the strip halves into whole numbers. */
  b: number;
  c: number;
  goal?: 'solve';
};

export type OddSquaresSpec = { kind: 'oddSquares'; n: number; max: number };
export type HandshakesSpec = { kind: 'handshakes'; n: number; max: number; goal?: { n: number } };
export type ShearSpec = { kind: 'shear'; base: number; height: number };
export type CirclePiSpec = { kind: 'circlePi' };

/** Two fractions with different denominators; re-cut both bars until the pieces line up. */
export type FractionAddSpec = {
  kind: 'fractionAdd';
  a: [number, number];
  b: [number, number];
  /** Subtract instead of add. */
  op?: '+' | '−';
  /** Largest number of pieces on the slider (default 24). */
  max?: number;
  /** Goal: find a common denominator. */
  goal?: 'common';
};

/** Unit square: a/b of the width times c/d of the height, the overlap is the product. */
export type FractionMultiplySpec = {
  kind: 'fractionMultiply';
  a: [number, number];
  b: [number, number];
  /** Let the learner change both fractions (default true). */
  sliders?: boolean;
};

export type WidgetSpec =
  | FractionPieSpec
  | FractionAddSpec
  | FractionMultiplySpec
  | FractionBarsSpec
  | NumberLineSpec
  | BalanceSpec
  | TriangleSpec
  | PythagorasSpec
  | LineGraphSpec
  | ParabolaSpec
  | OddSquaresSpec
  | HandshakesSpec
  | ShearSpec
  | CirclePiSpec
  | AreaModelSpec
  | DiffSquaresSpec
  | CompleteSquareSpec;

/* ───────────── Static mini visuals (for choice options) ───────────── */

export type MiniVisual =
  | { kind: 'pie'; numerator: number; denominator: number }
  | { kind: 'bar'; numerator: number; denominator: number }
  | { kind: 'dots'; count: number; columns?: number };

/* ───────────── Lesson blocks ───────────── */

export type Block =
  /** Paragraph. Supports **bold**, *italic* and line breaks. */
  | { type: 'text'; text: string }
  /** Centered formula line; tokens like 3/4 are drawn as stacked fractions. */
  | { type: 'math'; text: string }
  | { type: 'note'; text: string; tone?: 'idea' | 'warning' | 'fun' }
  | { type: 'widget'; widget: WidgetSpec }
  | { type: 'visual'; visual: MiniVisual; caption?: string }
  /**
   * Worked example: formula lines revealed one tap at a time, each with an optional comment.
   * The learner can try to guess the next line before opening it.
   */
  | { type: 'steps'; title?: string; lines: WorkedLine[] };

export type WorkedLine = { math: string; note?: string };

/* ───────────── Questions ───────────── */

export type ChoiceOption = {
  text?: string;
  visual?: MiniVisual;
  correct?: boolean;
  /** Shown when this option is picked. */
  why?: string;
};

export type Question =
  | { type: 'choice'; options: ChoiceOption[]; layout?: 'list' | 'grid' }
  | {
      type: 'number';
      answer: number;
      /** Absolute tolerance, for answers like 3,14. */
      tolerance?: number;
      /** Unit shown next to the input, e.g. "°" or "см". */
      unit?: string;
    }
  | {
      type: 'fraction';
      answer: [number, number];
      /** If true, 6/8 is not accepted for 3/4. */
      requireLowestTerms?: boolean;
    }
  /** The goal lives inside the step's widget. */
  | { type: 'widget' };

export type Step = {
  /** Small label above the step: «Исследуй», «Задача», ... */
  kicker?: string;
  blocks: Block[];
  /** Bold question line shown right above the answer area. */
  prompt?: string;
  question?: Question;
  hint?: string;
  /** Shown after the answer is checked (or revealed). */
  solution?: string;
  /** Formula lines shown in the solution box under the text (a worked calculation). */
  solutionMath?: string[];
};

export type Lesson = {
  id: string;
  title: string;
  summary: string;
  /** Emoji used on the lesson node. */
  icon: string;
  steps: Step[];
  /**
   * Practice lesson: fresh problems are generated each time it is opened.
   * `steps` then holds one sample set (used for counts and tests).
   */
  practice?: PracticeSpec;
};

export type PracticeSpec = { generator: PracticeGenerator; count: number };
export type PracticeGenerator = 'fractions' | 'mixedNumbers' | 'fractionExpressions' | 'equations' | 'fractionEquations' | 'quadratics' | 'powers';

export type Course = {
  id: string;
  title: string;
  tagline: string;
  description: string;
  accent: AccentName;
  icon: string;
  level: string;
  lessons: Lesson[];
};
