/**
 * Strokes -> 28x28 MNIST-style bitmap.
 *
 * IMPORTANT: this is an exact mirror of `ml/raster.py` (used to render the
 * synthetic training data). If you change the algorithm or any constant here,
 * change it there too, retrain, and regenerate fixtures with `ml/export.py`.
 * `__tests__/rasterize.test.ts` asserts that both implementations agree.
 *
 * Algorithm:
 *  1. Bounding box of all points; uniform scale so that the longer side of the
 *     centre-line becomes FIT = 17 px (with pen thickness the ink spans ~20 px,
 *     like MNIST). Aspect ratio is preserved, so a thin "1" stays thin.
 *  2. The bbox centre goes to (14, 14); polylines are drawn with an
 *     anti-aliased round pen: value = clamp((r - d) / soft + 0.5, 0, 1) where d
 *     is the distance from the pixel centre (i, j) to the nearest segment.
 *  3. Centre of mass of the ink is computed and the image is re-rendered with
 *     an offset that puts the centre of mass at (14, 14) (MNIST convention).
 * Pixel (row j, column i) has its centre at (i, j).
 */

import type { Pt } from './types';

export const SIZE = 28;
export const FIT = 17;
export const CENTER = 14;
export const DEFAULT_RADIUS = 1.3;
export const DEFAULT_SOFT = 1.0;

export type RasterOptions = { radius?: number; soft?: number };

/** Flattened segment list [ax, ay, bx, by, ...] in 28x28 pixel space. */
function transformSegments(strokes: Pt[][]): Float64Array {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let nseg = 0;
  for (const s of strokes) {
    if (s.length === 0) continue;
    nseg += s.length === 1 ? 1 : s.length - 1;
    for (const p of s) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
  }
  const segs = new Float64Array(nseg * 4);
  if (nseg === 0) return segs;
  const ext = Math.max(maxX - minX, maxY - minY);
  const scale = ext < 1e-6 ? 1 : FIT / ext;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  let k = 0;
  const put = (a: Pt, b: Pt) => {
    segs[k++] = (a.x - cx) * scale + CENTER;
    segs[k++] = (a.y - cy) * scale + CENTER;
    segs[k++] = (b.x - cx) * scale + CENTER;
    segs[k++] = (b.y - cy) * scale + CENTER;
  };
  for (const s of strokes) {
    if (s.length === 0) continue;
    if (s.length === 1) {
      put(s[0], s[0]);
      continue;
    }
    for (let i = 0; i + 1 < s.length; i++) put(s[i], s[i + 1]);
  }
  return segs;
}

function render(
  segs: Float64Array,
  ox: number,
  oy: number,
  radius: number,
  soft: number,
  out: Float64Array,
): void {
  out.fill(0);
  const reach = radius + soft / 2; // value is 0 for d >= reach
  const n = segs.length;
  for (let k = 0; k < n; k += 4) {
    const ax = segs[k] + ox;
    const ay = segs[k + 1] + oy;
    const bx = segs[k + 2] + ox;
    const by = segs[k + 3] + oy;
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy;
    const i0 = Math.max(0, Math.ceil(Math.min(ax, bx) - reach));
    const i1 = Math.min(SIZE - 1, Math.floor(Math.max(ax, bx) + reach));
    const j0 = Math.max(0, Math.ceil(Math.min(ay, by) - reach));
    const j1 = Math.min(SIZE - 1, Math.floor(Math.max(ay, by) + reach));
    for (let j = j0; j <= j1; j++) {
      const wy = j - ay;
      const row = j * SIZE;
      for (let i = i0; i <= i1; i++) {
        const wx = i - ax;
        let t = l2 < 1e-12 ? 0 : (wx * dx + wy * dy) / l2;
        if (t < 0) t = 0;
        else if (t > 1) t = 1;
        const qx = i - (ax + t * dx);
        const qy = j - (ay + t * dy);
        const d = Math.sqrt(qx * qx + qy * qy);
        let v = (radius - d) / soft + 0.5;
        if (v <= 0) continue;
        if (v > 1) v = 1;
        if (v > out[row + i]) out[row + i] = v;
      }
    }
  }
}

const work = new Float64Array(SIZE * SIZE);

/**
 * Rasterize strokes (screen coordinates, y down) into a 28x28 Float32Array
 * (row-major, values 0..1). Stroke order and direction do not matter.
 */
export function rasterize(strokes: Pt[][], opts: RasterOptions = {}): Float32Array {
  const radius = opts.radius ?? DEFAULT_RADIUS;
  const soft = opts.soft ?? DEFAULT_SOFT;
  const result = new Float32Array(SIZE * SIZE);
  const segs = transformSegments(strokes);
  if (segs.length === 0) return result;
  render(segs, 0, 0, radius, soft, work);
  let mass = 0;
  let sx = 0;
  let sy = 0;
  for (let j = 0; j < SIZE; j++) {
    for (let i = 0; i < SIZE; i++) {
      const v = work[j * SIZE + i];
      mass += v;
      sx += v * i;
      sy += v * j;
    }
  }
  if (mass > 1e-9) {
    render(segs, CENTER - sx / mass, CENTER - sy / mass, radius, soft, work);
  }
  for (let p = 0; p < SIZE * SIZE; p++) result[p] = work[p];
  return result;
}
