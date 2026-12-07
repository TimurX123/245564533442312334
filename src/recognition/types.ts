/** Screen point (dp / px). y grows downward. */
export type Pt = { x: number; y: number };

export type CharAlternative = { char: string; confidence: number };

export type RecognizedChar = {
  /** '0'..'9', '-' (minus) or ',' (decimal separator). */
  char: string;
  /** 0..1. For digits: softmax probability of the top class. */
  confidence: number;
  /** Next best guesses (digits only), most likely first. */
  alternatives: CharAlternative[];
};

export type RecognitionResult =
  | { kind: 'empty' }
  | { kind: 'number'; text: string; value: number; confidence: number; chars: RecognizedChar[] }
  | {
      kind: 'fraction';
      text: string;
      numerator: string;
      denominator: string;
      value: number;
      confidence: number;
    }
  | { kind: 'unknown'; text: string; confidence: number };

export type DigitPrediction = { digit: number; confidence: number; probs: number[] };
