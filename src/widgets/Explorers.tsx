import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';

import type { CirclePiSpec, HandshakesSpec, OddSquaresSpec, ShearSpec } from '@/content/types';
import { colors, fonts } from '@/theme';

import { DragArea, Slider, TapArea, WidgetFrame, fmt, useLayoutWidth, useReportSolved, type WidgetProps } from './common';

/* ───────────── 1 + 3 + 5 + … = n² ───────────── */

export function OddSquares({ spec, accent, locked }: WidgetProps<OddSquaresSpec>) {
  const [width, onLayout] = useLayoutWidth();
  const [n, setN] = useState(spec.n);
  const cell = Math.min(width, 280) / spec.max;
  const size = n * cell;
  const r = Math.min(cell * 0.36, 14);
  const layerColors = [accent.main, '#FFC53D'];
  const odds = Array.from({ length: n }, (_, i) => 2 * i + 1);
  const shownOdds = n <= 6 ? odds.join(' + ') : `${odds.slice(0, 3).join(' + ')} + … + ${odds[n - 1]}`;

  const dots = [];
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const layer = Math.max(i, j);
      dots.push(
        <Circle key={`${i}-${j}`} cx={cell * (j + 0.5)} cy={cell * (i + 0.5)} r={r} fill={layerColors[layer % 2]} stroke={colors.ink} strokeOpacity={0.15} strokeWidth={1} />,
      );
    }

  return (
    <WidgetFrame accent={accent}>
      <View onLayout={onLayout} style={styles.center}>
        <Svg width={size} height={size}>{dots}</Svg>
      </View>
      <Text style={styles.big}>
        {shownOdds} = {n * n} = {n}²
      </Text>
      <Text style={styles.hint}>Каждый новый «уголок» добавляет следующее нечётное число</Text>
      <Slider label="n" value={n} min={1} max={spec.max} onChange={setN} accent={accent} disabled={locked} />
    </WidgetFrame>
  );
}

/* ───────────── Handshakes ───────────── */

export function Handshakes({ spec, accent, onSolvedChange, locked }: WidgetProps<HandshakesSpec>) {
  const [width, onLayout] = useLayoutWidth();
  const [n, setN] = useState(spec.n);
  const [picked, setPicked] = useState<number | null>(null);
  const size = Math.min(width, 290);
  const R = size / 2 - 22;
  const c = size / 2;
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * 2 * Math.PI - Math.PI / 2;
    return { x: c + R * Math.cos(a), y: c + R * Math.sin(a) };
  });
  const total = (n * (n - 1)) / 2;
  const solved = !!spec.goal && spec.goal.n === n;
  useReportSolved(solved, onSolvedChange);

  const lines = [];
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const hot = picked === i || picked === j;
      lines.push(
        <Line
          key={`${i}-${j}`}
          x1={pts[i].x}
          y1={pts[i].y}
          x2={pts[j].x}
          y2={pts[j].y}
          stroke={hot ? accent.main : colors.muted}
          strokeOpacity={picked === null ? 0.55 : hot ? 1 : 0.15}
          strokeWidth={hot ? 3 : 1.5}
        />,
      );
    }

  const onTap = (x: number, y: number) => {
    const ox = (width - size) / 2;
    let best = -1;
    let bd = 26;
    pts.forEach((p, i) => {
      const d = Math.hypot(p.x + ox - x, p.y - y);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    setPicked(best === -1 || best === picked ? null : best);
  };

  return (
    <WidgetFrame accent={accent} solved={solved}>
      <View onLayout={onLayout}>
        <TapArea onTap={onTap} enabled={!locked} style={styles.center} testID="handshakes">
          <Svg width={size} height={size}>
            {lines}
            {pts.map((p, i) => (
              <G key={i}>
                <Circle cx={p.x} cy={p.y} r={14} fill={picked === i ? accent.main : colors.white} stroke={accent.dark} strokeWidth={3} />
                <SvgText fontFamily={fonts.heavy} x={p.x} y={p.y + 5} fontSize={13} fill={picked === i ? colors.white : accent.dark} textAnchor="middle">
                  {i + 1}
                </SvgText>
              </G>
            ))}
          </Svg>
        </TapArea>
      </View>
      <Text style={styles.big}>
        {picked === null ? `${n} чел. → ${total} рукопожатий` : `Человек №${picked + 1} пожимает ${n - 1} рук`}
      </Text>
      <Text style={styles.hint}>Нажми на человека, чтобы увидеть его рукопожатия</Text>
      <Slider
        label="людей"
        value={n}
        min={2}
        max={spec.max}
        onChange={(v) => {
          setN(v);
          setPicked(null);
        }}
        accent={accent}
        disabled={locked}
      />
    </WidgetFrame>
  );
}

/* ───────────── Shear: same base, same height → same area ───────────── */

export function Shear({ spec, accent, locked }: WidgetProps<ShearSpec>) {
  const [width, onLayout] = useLayoutWidth();
  const VB_W = 340;
  const VB_H = 210;
  const u = 30;
  const scale = width / VB_W;
  const x0 = (VB_W - spec.base * u) / 2;
  const baseY = 180;
  const topY = baseY - spec.height * u;
  const [apex, setApex] = useState(x0 + u);
  const area = (spec.base * spec.height) / 2;
  const footX = apex;

  const grid = [];
  for (let x = x0 % u; x <= VB_W; x += u) grid.push(<Line key={`x${x}`} x1={x} x2={x} y1={0} y2={VB_H} stroke={colors.gridLine} strokeWidth={1} />);
  for (let y = baseY % u; y <= VB_H; y += u) grid.push(<Line key={`y${y}`} y1={y} y2={y} x1={0} x2={VB_W} stroke={colors.gridLine} strokeWidth={1} />);

  return (
    <WidgetFrame accent={accent}>
      <View onLayout={onLayout}>
        <DragArea
          enabled={!locked}
          handles={[{ id: 'apex', x: apex * scale, y: topY * scale }]}
          onDrag={(_, x) => setApex(Math.max(12, Math.min(VB_W - 12, Math.round(x / scale / (u / 2)) * (u / 2))))}
          testID="shear"
        >
          <Svg width={width} height={VB_H * scale} viewBox={`0 0 ${VB_W} ${VB_H}`}>
            {grid}
            <Line x1={0} x2={VB_W} y1={topY} y2={topY} stroke={colors.muted} strokeWidth={2} strokeDasharray="7 6" />
            <Line x1={Math.min(x0, footX)} x2={Math.max(x0 + spec.base * u, footX)} y1={baseY} y2={baseY} stroke={colors.muted} strokeWidth={1.5} strokeDasharray="3 4" />
            <Polygon points={`${x0},${baseY} ${x0 + spec.base * u},${baseY} ${apex},${topY}`} fill={accent.main} fillOpacity={0.25} stroke={accent.dark} strokeWidth={3} strokeLinejoin="round" />
            <Line x1={footX} x2={footX} y1={topY} y2={baseY} stroke={colors.danger} strokeWidth={2.5} strokeDasharray="5 4" />
            <Rect x={footX} y={baseY - 10} width={10} height={10} fill="none" stroke={colors.danger} strokeWidth={1.5} />
            <SvgText fontFamily={fonts.heavy} x={footX + 8} y={(topY + baseY) / 2} fontSize={14} fill={colors.danger}>
              {`h = ${spec.height}`}
            </SvgText>
            <SvgText fontFamily={fonts.heavy} x={x0 + (spec.base * u) / 2} y={baseY + 20} fontSize={14} fill={accent.dark} textAnchor="middle">
              {`основание = ${spec.base}`}
            </SvgText>
            <Circle cx={apex} cy={topY} r={11} fill={colors.white} stroke={accent.dark} strokeWidth={4} />
          </Svg>
        </DragArea>
      </View>
      <Text style={styles.big}>
        S = {spec.base} · {spec.height} : 2 = {fmt(area)}
      </Text>
      <Text style={styles.hint}>Тащи верхнюю вершину вдоль пунктира. Площадь не меняется!</Text>
    </WidgetFrame>
  );
}

/* ───────────── Rolling circle → π ───────────── */

export function CirclePi({ accent, locked }: WidgetProps<CirclePiSpec>) {
  const [width, onLayout] = useLayoutWidth();
  const [t, setT] = useState(0);
  const VB_W = 340;
  const VB_H = 150;
  const unit = 70;
  const x0 = 44;
  const lineY = 112;
  const r = unit / 2;
  const s = t * Math.PI;
  const cx = x0 + s * unit;
  const cy = lineY - r;
  const theta = 2 * s;
  const mx = cx - r * Math.sin(theta);
  const my = cy + r * Math.cos(theta);
  const scale = width / VB_W;

  return (
    <WidgetFrame accent={accent}>
      <View onLayout={onLayout}>
        <Svg width={width} height={VB_H * scale} viewBox={`0 0 ${VB_W} ${VB_H}`}>
          <Line x1={8} x2={VB_W - 8} y1={lineY} y2={lineY} stroke={colors.ink} strokeWidth={2.5} />
          {[0, 1, 2, 3, 4].map((i) => (
            <G key={i}>
              <Line x1={x0 + i * unit} x2={x0 + i * unit} y1={lineY - 8} y2={lineY + 8} stroke={colors.ink} strokeWidth={2.5} />
              <SvgText fontFamily={fonts.heavy} x={x0 + i * unit} y={lineY + 26} fontSize={15} fill={colors.ink} textAnchor="middle">
                {String(i)}
              </SvgText>
            </G>
          ))}
          <Line x1={x0} x2={cx} y1={lineY} y2={lineY} stroke={accent.main} strokeWidth={7} strokeLinecap="round" />
          <Circle cx={cx} cy={cy} r={r} fill={accent.soft} stroke={accent.main} strokeWidth={4} />
          <Line x1={cx - r * Math.cos(theta)} y1={cy - r * Math.sin(theta)} x2={cx + r * Math.cos(theta)} y2={cy + r * Math.sin(theta)} stroke={accent.dark} strokeWidth={2} strokeDasharray="4 3" />
          <Circle cx={mx} cy={my} r={6} fill={colors.danger} />
          {t >= 0.999 ? (
            <SvgText fontFamily={fonts.heavy} x={cx} y={lineY + 44} fontSize={15} fill={colors.danger} textAnchor="middle">
              π ≈ 3,14
            </SvgText>
          ) : null}
        </Svg>
      </View>
      <Text style={styles.big}>Путь колеса: {fmt(s)}</Text>
      <Text style={styles.hint}>Диаметр колеса = 1. Прокати его на один полный оборот.</Text>
      <Slider label="оборот" value={t} min={0} max={1} step={0.01} onChange={setT} accent={accent} format={(v) => `${Math.round(v * 100)}%`} disabled={locked} />
    </WidgetFrame>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center' },
  big: { fontFamily: fonts.black, fontSize: 19, textAlign: 'center', color: colors.ink },
  hint: { fontFamily: fonts.bold, fontSize: 14, color: colors.muted, textAlign: 'center' },
});
