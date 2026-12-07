/** [x, y, pressure 0..1] */
export type InkPoint = [number, number, number];

export type InkStroke = {
  id: number;
  points: InkPoint[];
  color: string;
  size: number;
  opacity: number;
  /** True when drawn with a stylus: real pressure is used instead of simulated. */
  pen: boolean;
};

export type InkTool = 'pen' | 'highlighter' | 'eraser';

export const INK_COLORS = ['#151A2D', '#2F6BFF', '#E5484D'] as const;
