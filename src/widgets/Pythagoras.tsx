import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { G, Line, Path, Polygon, Text as SvgText } from 'react-native-svg';

import type { PythagorasSpec } from '@/content/types';
import { colors, fonts } from '@/theme';

import { Slider, WidgetFrame, fmt, useLayoutWidth, useReportSolved, type WidgetProps } from './common';

type V = { x: number; y: number };
const VB_W = 340;
const VB_H = 300;
const SQ = { a: '#FF7A2F', b: '#7B5CFA', c: '#12A594' } as const;

/** Unit grid inside the square spanned by e1, e2 from P (math coords). */
function gridLines(P: V, e1: V, e2: V, L: number): [V, V][] {
  const out: [V, V][] = [];
  const u1 = { x: e1.x / L, y: e1.y / L };
  const u2 = { x: e2.x / L, y: e2.y / L };
  for (let t = 1; t < L - 1e-6; t++) {
    out.push([{ x: P.x + u1.x * t, y: P.y + u1.y * t }, { x: P.x + u1.x * t + e2.x, y: P.y + u1.y * t + e2.y }]);
    out.push([{ x: P.x + u2.x * t, y: P.y + u2.y * t }, { x: P.x + u2.x * t + e1.x, y: P.y + u2.y * t + e1.y }]);
  }
  return out;
}

export function Pythagoras({ spec, accent, onSolvedChange, locked }: WidgetProps<PythagorasSpec>) {
  const [width, onLayout] = useLayoutWidth();
  const [a, setA] = useState(spec.a);
  const [b, setB] = useState(spec.b);
  const max = spec.max ?? 8;
  const c = Math.hypot(a, b);
  const cInt = Math.abs(c - Math.round(c)) < 1e-9;
  const solved = !!spec.goal && Math.abs(c - spec.goal.c) < 1e-9;
  useReportSolved(solved, onSolvedChange);

  const pad = 12;
  const s = Math.min((VB_W - 2 * pad) / (a + 2 * b), (VB_H - 2 * pad) / (2 * a + b));
  const ox = (VB_W - (a + 2 * b) * s) / 2 + b * s;
  const oy = (VB_H - (2 * a + b) * s) / 2 + (a + b) * s;
  const P = (p: V) => `${ox + p.x * s},${oy - p.y * s}`;
  const X = (p: V) => ox + p.x * s;
  const Y = (p: V) => oy - p.y * s;

  const O = { x: 0, y: 0 };
  const A = { x: a, y: 0 };
  const B = { x: 0, y: b };
  const n = { x: b, y: a };

  const squares = [
    { key: 'a', color: SQ.a, P: O, e1: { x: a, y: 0 }, e2: { x: 0, y: -a }, L: a },
    { key: 'b', color: SQ.b, P: O, e1: { x: 0, y: b }, e2: { x: -b, y: 0 }, L: b },
    { key: 'c', color: SQ.c, P: A, e1: { x: -a, y: b }, e2: n, L: c },
  ];

  const center = (sq: (typeof squares)[number]) => ({
    x: sq.P.x + (sq.e1.x + sq.e2.x) / 2,
    y: sq.P.y + (sq.e1.y + sq.e2.y) / 2,
  });

  return (
    <WidgetFrame accent={accent} solved={solved}>
      <View onLayout={onLayout}>
        <Svg width={width} height={(VB_H * width) / VB_W} viewBox={`0 0 ${VB_W} ${VB_H}`}>
          {squares.map((sq) => {
            const p1 = sq.P;
            const p2 = { x: p1.x + sq.e1.x, y: p1.y + sq.e1.y };
            const p3 = { x: p2.x + sq.e2.x, y: p2.y + sq.e2.y };
            const p4 = { x: p1.x + sq.e2.x, y: p1.y + sq.e2.y };
            const ctr = center(sq);
            const area = sq.L * sq.L;
            return (
              <G key={sq.key}>
                <Polygon points={[p1, p2, p3, p4].map(P).join(' ')} fill={sq.color} fillOpacity={0.16} stroke={sq.color} strokeWidth={2.5} />
                {s >= 9
                  ? gridLines(sq.P, sq.e1, sq.e2, sq.L).map(([u, v], i) => (
                      <Line key={i} x1={X(u)} y1={Y(u)} x2={X(v)} y2={Y(v)} stroke={sq.color} strokeOpacity={0.35} strokeWidth={1} />
                    ))
                  : null}
                <SvgText fontFamily={fonts.heavy} x={X(ctr)} y={Y(ctr) + 6} fontSize={Math.max(13, Math.min(20, sq.L * s * 0.22))} fill={sq.color} textAnchor="middle">
                  {`${sq.key}² = ${fmt(area, 1)}`}
                </SvgText>
              </G>
            );
          })}
          <Polygon points={[O, A, B].map(P).join(' ')} fill={colors.white} stroke={colors.ink} strokeWidth={3} strokeLinejoin="round" />
          <Path d={`M${X(O) + 12},${Y(O)} v-12 h-12`} stroke={colors.ink} strokeWidth={2} fill="none" />
          <SvgText fontFamily={fonts.heavy} x={(X(O) + X(A)) / 2} y={Y(O) - 6} fontSize={15} fill={SQ.a} textAnchor="middle">
            a
          </SvgText>
          <SvgText fontFamily={fonts.heavy} x={X(O) + 9} y={(Y(O) + Y(B)) / 2 + 5} fontSize={15} fill={SQ.b} textAnchor="start">
            b
          </SvgText>
          <SvgText fontFamily={fonts.heavy} x={(X(A) + X(B)) / 2 - 8} y={(Y(A) + Y(B)) / 2 - 2} fontSize={15} fill={SQ.c} textAnchor="end">
            c
          </SvgText>
        </Svg>
      </View>
      <Text style={styles.eq}>
        <Text style={{ color: SQ.a }}>{a * a}</Text>
        {'  +  '}
        <Text style={{ color: SQ.b }}>{b * b}</Text>
        {'  =  '}
        <Text style={{ color: SQ.c }}>{a * a + b * b}</Text>
      </Text>
      <Text style={[styles.c, solved && { color: colors.success }]}>
        c = √{a * a + b * b} {cInt ? `= ${Math.round(c)}` : `≈ ${fmt(c)}`}
      </Text>
      <Slider label="a" value={a} min={1} max={max} onChange={setA} accent={accent} disabled={locked} />
      <Slider label="b" value={b} min={1} max={max} onChange={setB} accent={accent} disabled={locked} />
    </WidgetFrame>
  );
}

const styles = StyleSheet.create({
  eq: { fontFamily: fonts.black, fontSize: 22, textAlign: 'center', color: colors.ink },
  c: { fontFamily: fonts.heavy, fontSize: 17, textAlign: 'center', color: colors.inkSoft },
});
