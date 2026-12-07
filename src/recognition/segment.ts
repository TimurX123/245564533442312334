/**
 * Geometry: strokes -> layout (plain line of characters, stacked fraction,
 * inline-slash fraction) and line -> character groups / minus / comma.
 *
 * All thresholds are relative to a reference character height, so the code is
 * independent of the absolute scale of the input (screen dp/px).
 */
import type { Pt } from './types';

export type StrokeInfo = {
  pts: Pt[];
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
  /** max(w, h) */
  ext: number;
  /** polyline length */
  len: number;
};

export function strokeInfo(pts: Pt[]): StrokeInfo {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let len = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
    if (i > 0) len += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y);
  }
  const w = maxX - minX;
  const h = maxY - minY;
  return { pts, minX, maxX, minY, maxY, w, h, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, ext: Math.max(w, h), len };
}

export type Box = { minX: number; maxX: number; minY: number; maxY: number };

export function boxOf(items: StrokeInfo[]): Box {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const s of items) {
    if (s.minX < minX) minX = s.minX;
    if (s.maxX > maxX) maxX = s.maxX;
    if (s.minY < minY) minY = s.minY;
    if (s.maxY > maxY) maxY = s.maxY;
  }
  return { minX, maxX, minY, maxY };
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const v = [...values].sort((a, b) => a - b);
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

/**
 * Reference character height: median height of the "tall" strokes (at least
 * half as tall as the tallest one). Flat strokes (minus, bars) are ignored.
 * Never smaller than 30% of the widest stroke, so that a lone minus still
 * gets a sensible scale.
 */
export function referenceHeight(items: StrokeInfo[]): number {
  let maxH = 0;
  let maxW = 0;
  for (const s of items) {
    if (s.h > maxH) maxH = s.h;
    if (s.w > maxW) maxW = s.w;
  }
  const tall = items.filter((s) => s.h >= 0.5 * maxH).map((s) => s.h);
  return Math.max(median(tall), 0.3 * maxW, 1e-6);
}

/** Flat and fairly straight horizontal stroke (minus / fraction bar / 5-bar / 7-crossbar). */
export function isFlat(s: StrokeInfo, maxRatio = 0.3): boolean {
  return s.w > 0 && s.h <= maxRatio * s.w && s.len <= 1.35 * Math.hypot(s.w, s.h) + 1e-9;
}

function distPointSeg(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  let t = l2 < 1e-12 ? 0 : ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function distPointPolyline(p: Pt, pts: Pt[]): number {
  if (pts.length === 1) return Math.hypot(p.x - pts[0].x, p.y - pts[0].y);
  let best = Infinity;
  for (let i = 0; i + 1 < pts.length; i++) {
    const d = distPointSeg(p, pts[i], pts[i + 1]);
    if (d < best) best = d;
  }
  return best;
}

/**
 * Are two polylines within `thr` of each other? (point-to-segment both ways,
 * with a bounding-box pre-filter and early exit — this runs in the
 * interpreter on every candidate pair, so it must be cheap.)
 */
export function strokesWithin(a: StrokeInfo, b: StrokeInfo, thr: number): boolean {
  if (a.minX - b.maxX > thr || b.minX - a.maxX > thr || a.minY - b.maxY > thr || b.minY - a.maxY > thr) return false;
  const near = (p: Pt, o: StrokeInfo) =>
    p.x >= o.minX - thr && p.x <= o.maxX + thr && p.y >= o.minY - thr && p.y <= o.maxY + thr;
  for (const p of a.pts) if (near(p, b) && distPointPolyline(p, b.pts) <= thr) return true;
  for (const p of b.pts) if (near(p, a) && distPointPolyline(p, a.pts) <= thr) return true;
  return false;
}

// ------------------------------------------------------------------ layout

export type StackedFraction = {
  kind: 'stacked';
  bar: StrokeInfo;
  numerator: StrokeInfo[];
  denominator: StrokeInfo[];
  /** strokes left of the bar (expected: nothing or a minus sign) */
  left: StrokeInfo[];
  /** strokes right of the bar (expected: nothing) */
  right: StrokeInfo[];
};

export type SlashFraction = { kind: 'slash'; slash: StrokeInfo; left: StrokeInfo[]; right: StrokeInfo[] };

/** y of the (possibly slanted) bar at abscissa x. */
function barYAt(bar: StrokeInfo, x: number): number {
  const a = bar.pts[0];
  const b = bar.pts[bar.pts.length - 1];
  if (Math.abs(b.x - a.x) < 1e-9) return bar.cy;
  const t = Math.min(1, Math.max(0, (x - a.x) / (b.x - a.x)));
  return a.y + t * (b.y - a.y);
}

/**
 * Fraction written like on paper: a long flat bar with digits above and below.
 * A stroke is a bar candidate if it is flat, at least 0.6 H wide, there is at
 * least one digit-like stroke entirely above it and one entirely below it, and
 * no digit-like stroke crosses it (that would be e.g. a crossed 7). The widest
 * candidate wins.
 */
export function findStackedFraction(items: StrokeInfo[], H: number): StackedFraction | null {
  let best: StackedFraction | null = null;
  for (const bar of items) {
    if (!isFlat(bar, 0.25) || bar.w < 0.6 * H) continue;
    const tol = 0.25 * H;
    const loX = bar.minX - 0.5 * H;
    const hiX = bar.maxX + 0.5 * H;
    let above = 0;
    let below = 0;
    let crossing = false;
    const numerator: StrokeInfo[] = [];
    const denominator: StrokeInfo[] = [];
    const left: StrokeInfo[] = [];
    const right: StrokeInfo[] = [];
    for (const s of items) {
      if (s === bar) continue;
      if (s.cx < loX || (s.cx < bar.minX && s.maxX < bar.minX + 0.15 * H)) {
        left.push(s);
        continue;
      }
      if (s.cx > hiX || (s.cx > bar.maxX && s.minX > bar.maxX - 0.15 * H)) {
        right.push(s);
        continue;
      }
      const y = barYAt(bar, s.cx);
      const digitLike = s.ext >= 0.3 * H;
      if (s.cy < y) numerator.push(s);
      else denominator.push(s);
      if (!digitLike) continue;
      if (s.maxY <= y + tol) above++;
      else if (s.minY >= y - tol) below++;
      else if (!isFlat(s)) crossing = true;
    }
    if (crossing || above === 0 || below === 0) continue;
    if (!best || bar.w > best.bar.w) best = { kind: 'stacked', bar, numerator, denominator, left, right };
  }
  return best;
}

/**
 * Inline fraction "3/4": a straight stroke going up-right, 22..65 degrees from
 * vertical, clearly taller than the other characters (>= 1.25x the median and
 * >= 1.1x the tallest of the other strokes), not crossed
 * by any other stroke, with characters on both sides. Deliberately
 * conservative: a slanted "1" of normal height is not a slash.
 */
export function findSlash(items: StrokeInfo[], H: number): SlashFraction | null {
  let best: SlashFraction | null = null;
  for (const s of items) {
    if (s.pts.length < 2 || s.h < 0.5 * H) continue;
    const a = s.pts[0];
    const b = s.pts[s.pts.length - 1];
    const chord = Math.hypot(b.x - a.x, b.y - a.y);
    if (s.len > 1.15 * chord) continue;
    const lower = a.y > b.y ? a : b;
    const upper = a.y > b.y ? b : a;
    if (upper.x <= lower.x) continue; // must go up-right
    const angle = (Math.atan2(upper.x - lower.x, lower.y - upper.y) * 180) / Math.PI;
    if (angle < 22 || angle > 65) continue;
    const others = items.filter((o) => o !== s);
    const otherHs = others.filter((o) => o.ext >= 0.3 * H && !isFlat(o)).map((o) => o.h);
    const otherH = median(otherHs);
    if (otherH <= 0 || s.h < 1.25 * otherH || s.h < 1.1 * Math.max(...otherHs)) continue;
    // side of the line lower->upper: cross < 0 => left of the slash
    const left: StrokeInfo[] = [];
    const right: StrokeInfo[] = [];
    let touchesTop = false;
    const side = (p: Pt) => (upper.x - lower.x) * (p.y - lower.y) - (upper.y - lower.y) * (p.x - lower.x);
    // a slash is never crossed by another stroke (unlike the stem of a "4")
    const crossed = others.some((o) => {
      let neg = false;
      let pos = false;
      const margin = 0.03 * H * chord;
      for (const p of o.pts) {
        if (p.y < upper.y || p.y > lower.y) continue;
        const v = side(p);
        if (v < -margin) neg = true;
        else if (v > margin) pos = true;
      }
      return neg && pos;
    });
    if (crossed) continue;
    for (const o of others) {
      const cross = side({ x: o.cx, y: o.cy });
      if (cross < 0) left.push(o);
      else right.push(o);
      // the top bar of a "7" drawn as a separate stroke ends at the stem's top
      if (cross < 0 && isFlat(o) && o.maxX >= upper.x - 0.15 * H && Math.abs(o.cy - upper.y) < 0.2 * H)
        touchesTop = true;
    }
    if (touchesTop) continue;
    const digitLike = (o: StrokeInfo) => o.ext >= 0.3 * otherH && !isFlat(o);
    if (!left.some(digitLike) || !right.some(digitLike)) continue;
    if (!best || s.h > best.slash.h) best = { kind: 'slash', slash: s, left, right };
  }
  return best;
}

// -------------------------------------------------------------- line items

export type LineItem =
  | { type: 'glyph'; strokes: StrokeInfo[]; box: Box }
  | { type: 'minus'; stroke: StrokeInfo; box: Box }
  | { type: 'comma'; stroke: StrokeInfo; box: Box };

/** x-range of the ink below `yMin` (falls back to the whole x-range). */
function footprint(strokes: StrokeInfo[], yMin: number): [number, number] {
  let lo = Infinity;
  let hi = -Infinity;
  for (const s of strokes)
    for (const p of s.pts)
      if (p.y >= yMin) {
        if (p.x < lo) lo = p.x;
        if (p.x > hi) hi = p.x;
      }
  if (lo > hi) {
    const b = boxOf(strokes);
    return [b.minX, b.maxX];
  }
  return [lo, hi];
}

function find(parent: number[], i: number): number {
  while (parent[i] !== i) {
    parent[i] = parent[parent[i]];
    i = parent[i];
  }
  return i;
}

/** A "bar": flat-ish stroke at least a quarter of the character height wide
 * (a small hook at the end is tolerated). */
function isBar(s: StrokeInfo, H: number): boolean {
  return isFlat(s, 0.4) && s.w >= 0.25 * H;
}

/** Should two non-bar strokes belong to the same character? */
function sameChar(a: StrokeInfo, b: StrokeInfo, H: number): boolean {
  // x-ranges are widened by a pen tolerance so that a perfectly vertical
  // stroke (zero width) still has a meaningful overlap
  const pad = 0.02 * H;
  const overlap = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX) + 2 * pad;
  if (overlap <= 0) return false;
  const wa = a.w + 2 * pad;
  const wb = b.w + 2 * pad;
  if (overlap / Math.max(wa, wb) >= 0.5) return true; // one column (8 as two loops, 9 as loop + stem)
  // touching/crossing (stem of 4, open 4). Strokes that merely touch with a
  // small overlap (cramped digits, or a "9" with its stem drawn beside the
  // loop) stay separate here; index.ts may merge them using the classifier.
  return overlap / Math.min(wa, wb) >= 0.5 && strokesWithin(a, b, 0.15 * H);
}

/**
 * How well does a bar (top of 5/7, crossbar of 7, base of 1) belong to a
 * character made of `strokes`? Returns a score > 0 if it does, 0 otherwise.
 * A minus next to a digit must stay separate: it sits beside it at mid-height.
 */
function barAffinity(f: StrokeInfo, strokes: StrokeInfo[], H: number): number {
  const box = boxOf(strokes);
  const pad = 0.02 * H;
  const overlap = Math.min(f.maxX, box.maxX) - Math.max(f.minX, box.minX) + 2 * pad;
  if (overlap <= 0) return 0;
  const cover = overlap / (f.w + 2 * pad);
  const nearTop = Math.abs(f.cy - box.minY) <= 0.2 * H;
  const nearBottom = Math.abs(f.cy - box.maxY) <= 0.2 * H;
  if (cover < 0.5 && !nearTop && !nearBottom) return 0;
  const touching = strokes.some((o) => strokesWithin(f, o, 0.15 * H));
  const ok = cover >= 0.5 || (nearTop && cover >= 0.2) || touching;
  return ok ? cover + (touching ? 0.5 : 0) : 0;
}

const SMALL = 0.3;

/**
 * Split the strokes of one line (no fraction) into ordered items.
 * H: reference character height of the whole input.
 */
export type LineLayout = { items: LineItem[]; lineTop: number; lineHeight: number };

export function segmentLine(items: StrokeInfo[], H: number): LineLayout {
  const main: StrokeInfo[] = [];
  const small: StrokeInfo[] = [];
  for (const s of items) {
    const isSmall = s.ext <= SMALL * H || (s.ext <= 0.45 * H && s.len <= 0.6 * H && !isFlat(s));
    (isSmall ? small : main).push(s);
  }
  // Fallback: only small strokes -> treat them as main ones (e.g. a lone tiny digit).
  if (main.length === 0) {
    const big = small.filter((s) => s.ext > 0.05 * H);
    if (big.length === 0) return { items: [], lineTop: 0, lineHeight: H };
    main.push(...big);
    small.length = 0;
  }

  // union-find over the regular (non-bar) strokes
  const bars = main.filter((s) => isBar(s, H));
  const rest = main.filter((s) => !isBar(s, H));
  const parent = rest.map((_, i) => i);
  for (let i = 0; i < rest.length; i++)
    for (let j = i + 1; j < rest.length; j++)
      if (sameChar(rest[i], rest[j], H)) parent[find(parent, i)] = find(parent, j);
  const groupsMap = new Map<number, StrokeInfo[]>();
  rest.forEach((s, i) => {
    const r = find(parent, i);
    const g = groupsMap.get(r);
    if (g) g.push(s);
    else groupsMap.set(r, [s]);
  });
  const base = [...groupsMap.values()];
  // every bar joins at most ONE character: the one it fits best
  const extra: StrokeInfo[][] = [];
  for (const f of bars) {
    let best: StrokeInfo[] | null = null;
    let bestScore = 0;
    for (const g of base) {
      const sc = barAffinity(f, g, H);
      if (sc > bestScore) {
        bestScore = sc;
        best = g;
      }
    }
    if (best) best.push(f);
    else extra.push([f]);
  }
  const groups = [...base, ...extra].map((strokes) => ({ strokes, box: boxOf(strokes) }));

  // line metrics from tall groups
  const gh = groups.map((g) => g.box.maxY - g.box.minY);
  const maxGH = Math.max(...gh);
  const tall = groups.filter((_, i) => gh[i] >= 0.5 * maxGH);
  let lineTop = median(tall.map((g) => g.box.minY));
  let lineBottom = median(tall.map((g) => g.box.maxY));
  let Hl = lineBottom - lineTop;
  if (Hl < 0.3 * H) {
    // e.g. only a minus: fall back to the global reference height
    const c = (lineTop + lineBottom) / 2;
    Hl = H;
    lineTop = c - H / 2;
    lineBottom = c + H / 2;
  }

  // Local line zone around abscissa x: from the nearest digit-sized characters
  // on both sides (handles numbers written uphill/downhill).
  const tallBoxes = tall.map((g) => g.box);
  const boxCx = (b: Box) => (b.minX + b.maxX) / 2;
  const localZone = (x: number): { top: number; h: number } => {
    let L: Box | null = null;
    let R: Box | null = null;
    for (const b of tallBoxes) {
      const c = boxCx(b);
      if (c < x && (!L || c > boxCx(L))) L = b;
      if (c >= x && (!R || c < boxCx(R))) R = b;
    }
    const bs = [L, R].filter((b): b is Box => b !== null);
    if (bs.length === 0) return { top: lineTop, h: Hl };
    const top = bs.reduce((a, b) => a + b.minY, 0) / bs.length;
    const h = bs.reduce((a, b) => a + b.maxY, 0) / bs.length - top;
    return h < 0.3 * Hl ? { top: lineTop, h: Hl } : { top, h };
  };

  const out: LineItem[] = [];
  const isMinusShape = (s: StrokeInfo, minW: number) => {
    const z = localZone(s.cx);
    return (
      isFlat(s, 0.35) &&
      s.w >= minW &&
      s.h <= 0.35 * z.h &&
      s.cy >= z.top + 0.15 * z.h &&
      s.cy <= z.top + 0.85 * z.h
    );
  };

  for (const g of groups) {
    const s = g.strokes[0];
    if (g.strokes.length === 1 && isMinusShape(s, 0.15 * Hl) && s.w <= 4 * Hl) {
      out.push({ type: 'minus', stroke: s, box: g.box });
    } else {
      out.push({ type: 'glyph', strokes: g.strokes, box: g.box });
    }
  }

  const glyphs = () => out.filter((o): o is Extract<LineItem, { type: 'glyph' }> => o.type === 'glyph');
  for (const s of small) {
    const gl = glyphs();
    const gcx = (g: (typeof gl)[number]) => (g.box.minX + g.box.maxX) / 2;
    const leftG = gl.filter((g) => gcx(g) < s.cx);
    const rightG = gl.filter((g) => gcx(g) > s.cx);
    const z = localZone(s.cx);
    const isLow = s.minY >= z.top + 0.45 * z.h && s.cy >= z.top + 0.62 * z.h;
    const flatWide = s.w > 0.3 * Hl && s.h < 0.5 * s.w;
    // is it under the middle of a character? (judged by the character's ink near
    // the baseline, so that slanted handwriting does not hide the separator)
    const deepInside = gl.some((g) => {
      const [lo, hi] = footprint(g.strokes, g.box.minY + 0.6 * (g.box.maxY - g.box.minY));
      const w = hi - lo;
      return s.cx > lo + 0.3 * w && s.cx < hi - 0.3 * w;
    });
    // 1) decimal separator: small, low, between two characters
    if (isLow && !flatWide && !deepInside && leftG.length > 0 && rightG.length > 0) {
      out.push({ type: 'comma', stroke: s, box: boxOf([s]) });
      continue;
    }
    // 2) part of a character (short crossbar of 7, short bar of 5, flag of 1...):
    //    inside its x-range, or right next to it and touching it
    if (s.ext >= 0.1 * Hl) {
      let bestG: (typeof gl)[number] | null = null;
      let bestD = Infinity;
      for (const g of gl) {
        if (s.cy < g.box.minY - 0.3 * Hl || s.cy > g.box.maxY + 0.3 * Hl) continue;
        const inside = s.cx >= g.box.minX && s.cx <= g.box.maxX;
        const near = s.cx >= g.box.minX - 0.1 * Hl && s.cx <= g.box.maxX + 0.1 * Hl;
        if (!inside && !(near && g.strokes.some((o) => strokesWithin(s, o, 0.08 * Hl)))) continue;
        const d = Math.abs(s.cx - gcx(g));
        if (d < bestD) {
          bestD = d;
          bestG = g;
        }
      }
      if (bestG) {
        bestG.strokes.push(s);
        bestG.box = boxOf(bestG.strokes);
        continue;
      }
    }
    // 3) short minus before everything else
    const firstX = gl.length ? Math.min(...gl.map((g) => g.box.minX)) : Infinity;
    if (rightG.length > 0 && leftG.length === 0 && s.maxX <= firstX + 0.25 * s.w && isMinusShape(s, 0.15 * Hl)) {
      out.push({ type: 'minus', stroke: s, box: boxOf([s]) });
      continue;
    }
    // 4) a separator after the last digit: keep it so the result becomes "unknown"
    if (isLow && leftG.length > 0 && rightG.length === 0 && s.ext >= 0.15 * Hl && !flatWide) {
      out.push({ type: 'comma', stroke: s, box: boxOf([s]) });
    }
    // otherwise: jitter / stray dot -> ignored
  }

  const center = (o: LineItem) => (o.box.minX + o.box.maxX) / 2;
  out.sort((a, b) => center(a) - center(b));
  return { items: out, lineTop, lineHeight: Hl };
}
