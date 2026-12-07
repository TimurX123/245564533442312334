import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';

import type { NumberLineSpec } from '@/content/types';
import { gcd } from '@/lesson/answers';
import { colors, fonts } from '@/theme';

import { DragArea, Slider, WidgetFrame, fmt, useLayoutWidth, useReportSolved, type WidgetProps } from './common';

const H = 124;
const LINE_Y = 70;
const PAD = 22;

/** k/parts as a reduced label for the bubble: "3/4", "1", "5/4". */
function fractionLabel(k: number, parts: number): string {
  if (k === 0) return '0';
  const g = gcd(k, parts);
  const n = k / g;
  const d = parts / g;
  return d === 1 ? String(n).replace('-', '−') : `${n < 0 ? '−' : ''}${Math.abs(n)}/${d}`;
}

export function NumberLine({ spec, accent, onSolvedChange, locked }: WidgetProps<NumberLineSpec>) {
  const [width, onLayout] = useLayoutWidth();
  const [parts, setParts] = useState(spec.parts);
  // Position is stored as a count of 1/parts steps from zero.
  const [k, setK] = useState(() => Math.round((spec.start ?? spec.min) * spec.parts));

  const value = k / parts;
  const solved = !!spec.goal && Math.abs(value - spec.goal.value) < 1e-9;
  useReportSolved(solved, onSolvedChange);

  const span = spec.max - spec.min;
  const toX = (v: number) => PAD + ((v - spec.min) / span) * (width - 2 * PAD);
  const fromX = (x: number) => spec.min + ((x - PAD) / (width - 2 * PAD)) * span;

  const ticks: { v: number; i: number }[] = [];
  for (let i = Math.round(spec.min * parts); i <= Math.round(spec.max * parts); i++) ticks.push({ v: i / parts, i });

  const px = toX(value);
  const label = fractionLabel(k, parts);
  const bubbleW = Math.max(46, label.length * 11 + 18);
  const color = solved ? colors.success : accent.main;

  const changeParts = (p: number) => {
    setK((kk) => Math.round((kk / parts) * p));
    setParts(p);
  };

  return (
    <WidgetFrame accent={accent} solved={solved}>
      <View onLayout={onLayout}>
        <DragArea
          enabled={!locked}
          handles={[{ id: 'p', x: px, y: LINE_Y }]}
          radius={40}
          onDrag={(_, x) => {
            const v = Math.max(spec.min, Math.min(spec.max, fromX(x)));
            setK(Math.round(v * parts));
          }}
          testID="numberline"
        >
          <Svg width={width} height={H}>
            <Line x1={PAD - 8} x2={width - PAD + 8} y1={LINE_Y} y2={LINE_Y} stroke={colors.ink} strokeWidth={3} strokeLinecap="round" />
            {ticks.map(({ v, i }) => {
              const whole = i % parts === 0;
              const x = toX(v);
              return (
                <G key={`${parts}-${i}`}>
                  <Line x1={x} x2={x} y1={LINE_Y - (whole ? 12 : 7)} y2={LINE_Y + (whole ? 12 : 7)} stroke={colors.ink} strokeWidth={whole ? 3 : 2} />
                  {whole ? (
                    <SvgText fontFamily={fonts.heavy} x={x} y={LINE_Y + 34} fontSize={18} fill={colors.ink} textAnchor="middle">
                      {String(v).replace('-', '−')}
                    </SvgText>
                  ) : spec.fractionLabels && (width - 2 * PAD) / (span * parts) > 22 ? (
                    <G>
                      <SvgText fontFamily={fonts.heavy} x={x} y={LINE_Y + 28} fontSize={11} fill={colors.muted} textAnchor="middle">
                        {i}
                      </SvgText>
                      <Line x1={x - 6} x2={x + 6} y1={LINE_Y + 32} y2={LINE_Y + 32} stroke={colors.muted} strokeWidth={1.2} />
                      <SvgText fontFamily={fonts.heavy} x={x} y={LINE_Y + 44} fontSize={11} fill={colors.muted} textAnchor="middle">
                        {parts}
                      </SvgText>
                    </G>
                  ) : null}
                </G>
              );
            })}
            {/* bubble */}
            <G>
              <Path
                d={`M${px - bubbleW / 2},6 h${bubbleW} a6,6 0 0 1 6,6 v18 a6,6 0 0 1 -6,6 h${-bubbleW / 2 + 7} l-7,8 l-7,-8 h${-bubbleW / 2 + 7} a6,6 0 0 1 -6,-6 v-18 a6,6 0 0 1 6,-6 z`}
                fill={color}
              />
              <SvgText fontFamily={fonts.heavy} x={px} y={27} fontSize={16} fill={colors.white} textAnchor="middle">
                {label}
              </SvgText>
            </G>
            <Circle cx={px} cy={LINE_Y} r={13} fill={colors.white} stroke={color} strokeWidth={5} />
          </Svg>
        </DragArea>
      </View>
      {spec.partsSlider ? (
        <Slider label="делений" value={parts} min={spec.partsSlider.min} max={spec.partsSlider.max} onChange={changeParts} accent={accent} disabled={locked} />
      ) : null}
      <Text style={styles.hint}>
        {solved ? `Точно! Это ${label} ≈ ${fmt(value)}` : 'Перетащи точку по прямой'}
      </Text>
    </WidgetFrame>
  );
}

const styles = StyleSheet.create({
  hint: { fontFamily: fonts.bold, fontSize: 14, color: colors.muted, textAlign: 'center' },
});
