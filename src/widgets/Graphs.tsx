import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';

import type { LineGraphSpec, ParabolaSpec } from '@/content/types';
import { colors, fonts } from '@/theme';

import { Slider, WidgetFrame, fmt, useLayoutWidth, useReportSolved, type WidgetProps } from './common';
import { Plane, PLANE_RANGE, lineFormula, parabolaFormula, parabolaRoots, quadraticFormula } from './Plane';

const EXT = PLANE_RANGE + 1;

export function LineGraph({ spec, accent, onSolvedChange, locked }: WidgetProps<LineGraphSpec>) {
  const [width, onLayout] = useLayoutWidth();
  const [k, setK] = useState(spec.k);
  const [b, setB] = useState(spec.b);
  const sliders = spec.sliders ?? ['k', 'b'];
  const t = spec.target;
  const solved = !!t && t.k === k && t.b === b;
  useReportSolved(solved, onSolvedChange);
  const size = Math.min(width, 360);
  const color = solved ? colors.success : accent.main;

  return (
    <WidgetFrame accent={accent} solved={solved}>
      <View onLayout={onLayout} style={styles.center}>
        <Plane size={size}>
          {({ X, Y }) => (
            <G>
              {t ? (
                <Line x1={X(-EXT)} y1={Y(t.k * -EXT + t.b)} x2={X(EXT)} y2={Y(t.k * EXT + t.b)} stroke={colors.muted} strokeWidth={3} strokeDasharray="8 7" />
              ) : null}
              {/* slope triangle: one step right, k steps up */}
              <Line x1={X(0)} y1={Y(b)} x2={X(1)} y2={Y(b)} stroke={accent.dark} strokeWidth={2} strokeDasharray="4 3" />
              <Line x1={X(1)} y1={Y(b)} x2={X(1)} y2={Y(b + k)} stroke={accent.dark} strokeWidth={2} strokeDasharray="4 3" />
              {k !== 0 ? (
                <SvgText fontFamily={fonts.heavy} x={X(1) + 6} y={(Y(b) + Y(b + k)) / 2 + 4} fontSize={12} fill={accent.dark}>
                  {`k = ${fmt(k)}`}
                </SvgText>
              ) : null}
              <Line x1={X(-EXT)} y1={Y(k * -EXT + b)} x2={X(EXT)} y2={Y(k * EXT + b)} stroke={color} strokeWidth={4} strokeLinecap="round" />
              <Circle cx={X(0)} cy={Y(b)} r={6} fill={colors.white} stroke={color} strokeWidth={3} />
            </G>
          )}
        </Plane>
      </View>
      <Text style={[styles.formula, { color }]}>{lineFormula(k, b)}</Text>
      {t && !solved ? <Text style={styles.hint}>Совмести свою прямую с пунктирной</Text> : null}
      {sliders.includes('k') ? (
        <Slider label="k" value={k} min={-3} max={3} step={0.5} onChange={setK} accent={accent} disabled={locked} testID="slider-k" />
      ) : null}
      {sliders.includes('b') ? (
        <Slider label="b" value={b} min={-5} max={5} step={1} onChange={setB} accent={accent} disabled={locked} testID="slider-b" />
      ) : null}
    </WidgetFrame>
  );
}

export function Parabola({ spec, accent, onSolvedChange, locked }: WidgetProps<ParabolaSpec>) {
  const [width, onLayout] = useLayoutWidth();
  const [a, setA] = useState(spec.a);
  const [m, setM] = useState(spec.m);
  const [n, setN] = useState(spec.n);
  const sliders = spec.sliders ?? ['a', 'm', 'n'];
  const t = spec.target;
  const roots = parabolaRoots(a, m, n);
  const showRoots = spec.showRoots || !!spec.goal;
  const solved = (!!t && t.a === a && t.m === m && t.n === n) || (!!spec.goal && roots.length === spec.goal.roots);
  useReportSolved(solved, onSolvedChange);
  const size = Math.min(width, 360);
  const color = solved ? colors.success : accent.main;

  const curve = (A: number, M: number, N: number, X: (x: number) => number, Y: (y: number) => number) => {
    const pts: string[] = [];
    for (let x = -EXT; x <= EXT + 1e-9; x += 0.1) {
      const y = A * (x - M) * (x - M) + N;
      if (Math.abs(y) > 40) continue;
      pts.push(`${X(x).toFixed(1)},${Y(y).toFixed(1)}`);
    }
    return pts.join(' ');
  };

  return (
    <WidgetFrame accent={accent} solved={solved}>
      <View onLayout={onLayout} style={styles.center}>
        <Plane size={size}>
          {({ X, Y }) => (
            <G>
              {t ? <Polyline points={curve(t.a, t.m, t.n, X, Y)} fill="none" stroke={colors.muted} strokeWidth={3} strokeDasharray="8 7" /> : null}
              <Polyline points={curve(a, m, n, X, Y)} fill="none" stroke={color} strokeWidth={4} strokeLinejoin="round" />
              <Circle cx={X(m)} cy={Y(n)} r={6} fill={colors.white} stroke={color} strokeWidth={3} />
              {showRoots
                ? roots.map((r) => <Circle key={r} cx={X(r)} cy={Y(0)} r={7} fill={accent.dark} stroke={colors.white} strokeWidth={2.5} />)
                : null}
            </G>
          )}
        </Plane>
      </View>
      <Text style={[styles.formula, { color }]}>{parabolaFormula(a, m, n)}</Text>
      {showRoots ? <Text style={[styles.expanded, { color }]}>{quadraticFormula(a, -2 * a * m, a * m * m + n).replace('y =', '=')}</Text> : null}
      <Text style={styles.hint}>
        Вершина: ({fmt(m)}; {fmt(n)}){t && !solved ? ' · совмести с пунктиром' : ''}
      </Text>
      {showRoots ? (
        <Text style={[styles.roots, { color: roots.length ? accent.dark : colors.muted }]} testID="parabola-roots">
          {rootsText(roots)}
        </Text>
      ) : null}
      {sliders.includes('a') ? (
        <Slider label="a" value={a} min={-2} max={2} step={0.5} onChange={(v) => setA(v === 0 ? (a > 0 ? -0.5 : 0.5) : v)} accent={accent} disabled={locked} testID="slider-a" />
      ) : null}
      {sliders.includes('m') ? <Slider label="m" value={m} min={-4} max={4} onChange={setM} accent={accent} disabled={locked} testID="slider-m" /> : null}
      {sliders.includes('n') ? <Slider label="n" value={n} min={-4} max={4} onChange={setN} accent={accent} disabled={locked} testID="slider-n" /> : null}
    </WidgetFrame>
  );
}

const approx = (r: number) => (Math.abs(r - Math.round(r)) < 1e-9 ? `= ${fmt(r)}` : `≈ ${fmt(r)}`);

function rootsText(roots: number[]): string {
  if (roots.length === 0) return 'Корней нет: парабола мимо оси x';
  if (roots.length === 1) return `Один корень: x ${approx(roots[0])}`;
  return `Два корня: x₁ ${approx(roots[0])}, x₂ ${approx(roots[1])}`;
}

const styles = StyleSheet.create({
  center: { alignItems: 'center' },
  expanded: { fontFamily: fonts.heavy, fontSize: 18, textAlign: 'center', fontStyle: 'italic', marginTop: -6 },
  roots: { fontFamily: fonts.heavy, fontSize: 16, textAlign: 'center' },
  formula: { fontFamily: fonts.black, fontSize: 24, textAlign: 'center', fontStyle: 'italic' },
  hint: { fontFamily: fonts.bold, fontSize: 14, color: colors.muted, textAlign: 'center' },
});
