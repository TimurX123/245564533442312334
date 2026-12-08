import { type ReactNode } from 'react';
import Svg, { G, Line, Text as SvgText } from 'react-native-svg';

import { colors, fonts } from '@/theme';

export const PLANE_RANGE = 6;

/** Coordinate plane from −6 to 6 on both axes; children use the returned mappers. */
export function Plane({
  size,
  children,
}: {
  size: number;
  children: (map: { X: (x: number) => number; Y: (y: number) => number; unit: number }) => ReactNode;
}) {
  const R = PLANE_RANGE;
  const unit = size / (2 * R + 1);
  const X = (x: number) => size / 2 + x * unit;
  const Y = (y: number) => size / 2 - y * unit;
  const lines = [];
  for (let i = -R; i <= R; i++) {
    lines.push(
      <Line key={`v${i}`} x1={X(i)} x2={X(i)} y1={0} y2={size} stroke={i === 0 ? colors.ink : colors.gridLine} strokeWidth={i === 0 ? 2 : 1} />,
      <Line key={`h${i}`} y1={Y(i)} y2={Y(i)} x1={0} x2={size} stroke={i === 0 ? colors.ink : colors.gridLine} strokeWidth={i === 0 ? 2 : 1} />,
    );
  }
  const labels = [];
  for (let i = -R + 1; i < R; i++) {
    if (i === 0 || i % 2 !== 0) continue;
    labels.push(
      <SvgText fontFamily={fonts.heavy} key={`lx${i}`} x={X(i)} y={Y(0) + 15} fontSize={11} fill={colors.muted} textAnchor="middle">
        {String(i).replace('-', '−')}
      </SvgText>,
      <SvgText fontFamily={fonts.heavy} key={`ly${i}`} x={X(0) - 6} y={Y(i) + 4} fontSize={11} fill={colors.muted} textAnchor="end">
        {String(i).replace('-', '−')}
      </SvgText>,
    );
  }
  return (
    <Svg width={size} height={size}>
      <G>{lines}</G>
      <G>{labels}</G>
      <SvgText fontFamily={fonts.heavy} x={size - 8} y={Y(0) - 8} fontSize={14} fontStyle="italic" fill={colors.ink} textAnchor="end">
        x
      </SvgText>
      <SvgText fontFamily={fonts.heavy} x={X(0) + 8} y={14} fontSize={14} fontStyle="italic" fill={colors.ink}>
        y
      </SvgText>
      {children({ X, Y, unit })}
    </Svg>
  );
}

/** "2", "−0,5", "" for 1, "−" for −1 — as a coefficient in front of x. */
export function coef(k: number): string {
  if (k === 1) return '';
  if (k === -1) return '−';
  return String(k).replace('.', ',').replace('-', '−');
}

/** " + 3", " − 2", "" for 0. */
export function signed(b: number): string {
  if (b === 0) return '';
  return b > 0 ? ` + ${String(b).replace('.', ',')}` : ` − ${String(-b).replace('.', ',')}`;
}

export function lineFormula(k: number, b: number): string {
  if (k === 0) return `y = ${String(b).replace('.', ',').replace('-', '−')}`;
  return `y = ${coef(k)}x${signed(b)}`;
}

export function parabolaFormula(a: number, m: number, n: number): string {
  const inner = m === 0 ? 'x²' : `(x${signed(-m)})²`;
  return `y = ${coef(a)}${inner}${signed(n)}`;
}

/** "y = x² − 2x − 3" from the coefficients of ax² + bx + c. */
export function quadraticFormula(A: number, B: number, C: number): string {
  const num = (v: number) => String(Number(v.toFixed(2))).replace('.', ',');
  let out = `y = ${coef(Number(A.toFixed(2)))}x²`;
  if (Math.abs(B) > 1e-9) out += `${B > 0 ? ' + ' : ' − '}${Math.abs(Math.abs(B) - 1) < 1e-9 ? '' : num(Math.abs(B))}x`;
  if (Math.abs(C) > 1e-9) out += `${C > 0 ? ' + ' : ' − '}${num(Math.abs(C))}`;
  return out;
}

/** Real roots of a(x − m)² + n = 0, smallest first. */
export function parabolaRoots(a: number, m: number, n: number): number[] {
  if (Math.abs(n) < 1e-9) return [m];
  const q = -n / a;
  if (q < 0) return [];
  const d = Math.sqrt(q);
  return [m - d, m + d];
}
