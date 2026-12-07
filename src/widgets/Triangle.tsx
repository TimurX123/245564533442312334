import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Text as SvgText } from 'react-native-svg';

import { Button } from '@/components/ui';
import type { TriangleSpec } from '@/content/types';
import { colors, fonts } from '@/theme';

import { DragArea, WidgetFrame, useLayoutWidth, type WidgetProps } from './common';

type P = { x: number; y: number };
const VB_W = 340;
const VB_H = 260;
export const ANGLE_COLORS = ['#FF7A2F', '#7B5CFA', '#12A594'] as const;

const sub = (a: P, b: P): P => ({ x: a.x - b.x, y: a.y - b.y });
const len = (a: P) => Math.hypot(a.x, a.y);
const unit = (a: P): P => {
  const l = len(a) || 1;
  return { x: a.x / l, y: a.y / l };
};

export function angleAt(p: P, q: P, r: P): number {
  const u = unit(sub(q, p));
  const v = unit(sub(r, p));
  const dot = Math.max(-1, Math.min(1, u.x * v.x + u.y * v.y));
  return (Math.acos(dot) * 180) / Math.PI;
}

/** Integer degrees that still add up to exactly 180 (largest remainder). */
export function roundAngles(angles: number[]): number[] {
  const floors = angles.map(Math.floor);
  let rest = 180 - floors.reduce((a, b) => a + b, 0);
  const order = angles.map((a, i) => ({ i, frac: a - Math.floor(a) })).sort((a, b) => b.frac - a.frac);
  for (const { i } of order) {
    if (rest <= 0) break;
    floors[i]++;
    rest--;
  }
  return floors;
}

function wedge(p: P, dirA: P, dirB: P, r: number): string {
  const u = unit(dirA);
  const v = unit(dirB);
  const cross = u.x * v.y - u.y * v.x;
  const s = { x: p.x + r * u.x, y: p.y + r * u.y };
  const e = { x: p.x + r * v.x, y: p.y + r * v.y };
  return `M${p.x},${p.y} L${s.x},${s.y} A${r},${r} 0 0 ${cross > 0 ? 1 : 0} ${e.x},${e.y} Z`;
}

function labelPos(p: P, dirA: P, dirB: P, r: number): P {
  const u = unit(dirA);
  const v = unit(dirB);
  const m = unit({ x: u.x + v.x, y: u.y + v.y });
  return { x: p.x + m.x * r, y: p.y + m.y * r + 5 };
}

export function Triangle({ spec, accent, locked }: WidgetProps<TriangleSpec>) {
  const [width, onLayout] = useLayoutWidth();
  const [pts, setPts] = useState<P[]>([
    { x: 44, y: 220 },
    { x: 296, y: 220 },
    { x: 128, y: 56 },
  ]);
  const [proof, setProof] = useState(false);
  const scale = width / VB_W;

  const [A, B, C] = pts;
  const raw = [angleAt(A, B, C), angleAt(B, C, A), angleAt(C, A, B)];
  const shown = roundAngles(raw);
  const names = ['α', 'β', 'γ'];

  const d = unit(sub(B, A));
  const far = 400;

  return (
    <WidgetFrame accent={accent}>
      <View onLayout={onLayout}>
        <DragArea
          enabled={!locked}
          handles={pts.map((p, i) => ({ id: String(i), x: p.x * scale, y: p.y * scale }))}
          onDrag={(id, x, y) => {
            const i = Number(id);
            const nx = Math.max(14, Math.min(VB_W - 14, x / scale));
            const ny = Math.max(14, Math.min(VB_H - 14, y / scale));
            setPts((ps) => ps.map((p, j) => (j === i ? { x: nx, y: ny } : p)));
          }}
          testID="triangle"
        >
          <Svg width={width} height={VB_H * scale} viewBox={`0 0 ${VB_W} ${VB_H}`}>
            {proof ? (
              <G>
                <Line x1={C.x - d.x * far} y1={C.y - d.y * far} x2={C.x + d.x * far} y2={C.y + d.y * far} stroke={colors.muted} strokeWidth={2} strokeDasharray="7 6" />
                <Path d={wedge(C, { x: -d.x, y: -d.y }, sub(A, C), 30)} fill={ANGLE_COLORS[0]} fillOpacity={0.85} />
                <Path d={wedge(C, d, sub(B, C), 30)} fill={ANGLE_COLORS[1]} fillOpacity={0.85} />
              </G>
            ) : null}
            <Polygon points={pts.map((p) => `${p.x},${p.y}`).join(' ')} fill={accent.soft} stroke={colors.ink} strokeWidth={3} strokeLinejoin="round" />
            {pts.map((p, i) => {
              const q = pts[(i + 1) % 3];
              const r = pts[(i + 2) % 3];
              const lp = labelPos(p, sub(q, p), sub(r, p), 44);
              return (
                <G key={i}>
                  <Path d={wedge(p, sub(q, p), sub(r, p), 26)} fill={ANGLE_COLORS[i]} fillOpacity={0.9} />
                  <SvgText fontFamily={fonts.heavy} x={lp.x} y={lp.y} fontSize={14} fill={ANGLE_COLORS[i]} textAnchor="middle">
                    {`${shown[i]}°`}
                  </SvgText>
                </G>
              );
            })}
            {pts.map((p, i) => (
              <Circle key={i} cx={p.x} cy={p.y} r={10} fill={colors.white} stroke={colors.ink} strokeWidth={3} />
            ))}
          </Svg>
        </DragArea>
      </View>
      <Text style={styles.sum}>
        {shown.map((a, i) => (
          <Text key={i}>
            <Text style={{ color: ANGLE_COLORS[i] }}>
              {names[i]} = {a}°
            </Text>
            {i < 2 ? '  +  ' : ''}
          </Text>
        ))}
      </Text>
      <Text style={styles.total}>Сумма: {shown.reduce((a, b) => a + b, 0)}°</Text>
      {spec.proof ? (
        <View style={{ gap: 8 }}>
          <Button
            compact
            variant={proof ? 'secondary' : 'primary'}
            color={proof ? undefined : accent.main}
            edgeColor={proof ? undefined : accent.dark}
            title={proof ? 'Скрыть доказательство' : '💡 Показать, почему так'}
            onPress={() => setProof((p) => !p)}
          />
          {proof ? (
            <Text style={styles.proof}>
              Проведём через верхнюю вершину прямую, параллельную основанию. Накрест лежащие углы равны, поэтому
              <Text style={{ color: ANGLE_COLORS[0] }}> α </Text>и
              <Text style={{ color: ANGLE_COLORS[1] }}> β </Text>
              «переезжают» наверх. Вместе с
              <Text style={{ color: ANGLE_COLORS[2] }}> γ </Text>
              они составляют развёрнутый угол — ровно 180°.
            </Text>
          ) : null}
        </View>
      ) : (
        <Text style={styles.hint}>Тяни вершины в любую сторону</Text>
      )}
    </WidgetFrame>
  );
}

const styles = StyleSheet.create({
  sum: { fontFamily: fonts.heavy, fontSize: 17, textAlign: 'center', color: colors.ink },
  total: { fontFamily: fonts.black, fontSize: 22, textAlign: 'center', color: colors.ink },
  hint: { fontFamily: fonts.bold, fontSize: 14, color: colors.muted, textAlign: 'center' },
  proof: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22, color: colors.inkSoft },
});
