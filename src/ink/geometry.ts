import { getStroke } from 'perfect-freehand';

import type { InkPoint, InkStroke } from './types';

const r = (n: number) => Math.round(n * 10) / 10;

/** perfect-freehand outline polygon → smooth closed SVG path. */
export function outlineToPath(outline: number[][]): string {
  const len = outline.length;
  if (len < 2) return '';
  let d = `M${r(outline[0][0])},${r(outline[0][1])} Q`;
  for (let i = 0; i < len; i++) {
    const [x0, y0] = outline[i];
    const [x1, y1] = outline[(i + 1) % len];
    d += `${r(x0)},${r(y0)} ${r((x0 + x1) / 2)},${r((y0 + y1) / 2)} `;
  }
  return d + 'Z';
}

export function strokeToPath(stroke: Pick<InkStroke, 'points' | 'size' | 'pen' | 'opacity'>, complete = true): string {
  const highlighter = stroke.opacity < 1;
  const outline = getStroke(stroke.points, {
    size: stroke.size,
    thinning: highlighter ? 0 : stroke.pen ? 0.6 : 0.45,
    smoothing: 0.55,
    streamline: stroke.pen ? 0.35 : 0.5,
    simulatePressure: !stroke.pen,
    start: { cap: true, taper: 0 },
    end: { cap: true, taper: 0 },
    last: complete,
  });
  return outlineToPath(outline);
}

function distToSegment(px: number, py: number, a: InkPoint, b: InkPoint): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  let t = len2 ? ((px - a[0]) * dx + (py - a[1]) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
}

/** Does a circle at (x, y) with radius `radius` touch the stroke? */
export function hitsStroke(stroke: InkStroke, x: number, y: number, radius: number): boolean {
  const reach = radius + stroke.size / 2;
  const pts = stroke.points;
  if (pts.length === 1) return Math.hypot(x - pts[0][0], y - pts[0][1]) <= reach;
  for (let i = 1; i < pts.length; i++) {
    if (distToSegment(x, y, pts[i - 1], pts[i]) <= reach) return true;
  }
  return false;
}
