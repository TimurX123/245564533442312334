import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';

import { Fraction } from '@/components/ui';
import type { FractionBarsSpec } from '@/content/types';
import { colors, fonts } from '@/theme';

import { Slider, TapArea, WidgetFrame, useLayoutWidth, useReportSolved, type WidgetProps } from './common';

const BAR_H = 52;

export function FractionBars({ spec, accent, onSolvedChange, locked }: WidgetProps<FractionBarsSpec>) {
  const [width, onLayout] = useLayoutWidth();
  const barW = Math.max(160, width - 90);
  const [den, setDen] = useState(spec.bottom.denominator);
  const [shaded, setShaded] = useState<boolean[]>(() => Array.from({ length: spec.bottom.denominator }, () => false));

  const changeDen = (d: number) => {
    if (d === den) return;
    setDen(d);
    setShaded(Array.from({ length: d }, () => false));
  };

  const count = shaded.filter(Boolean).length;
  const { numerator: tn, denominator: td } = spec.top;
  const solved = spec.goal === 'equal' && count * td === tn * den && count > 0;
  useReportSolved(solved, onSolvedChange);

  const cell = (barW - 4) / den;
  const topCell = (barW - 4) / td;
  const markX = 2 + topCell * tn;
  // Shaded cells always grow from the left so the lengths are easy to compare.
  const contiguous = shaded.every((v, i) => (i < count ? v : !v));

  const onTap = (x: number) => {
    if (locked) return;
    const i = Math.floor((x - 2) / cell);
    if (i < 0 || i >= den) return;
    setShaded((s) => s.map((v, j) => (j === i ? !v : v)));
  };

  return (
    <WidgetFrame accent={accent} solved={solved}>
      <View onLayout={onLayout} style={styles.wrap}>
        <View style={styles.row}>
          <Svg width={barW} height={BAR_H}>
            {Array.from({ length: td }, (_, i) => (
              <Rect
                key={i}
                x={2 + i * topCell}
                y={2}
                width={topCell}
                height={BAR_H - 4}
                rx={3}
                fill={i < tn ? colors.inkSoft : colors.white}
                stroke={colors.ink}
                strokeWidth={2}
              />
            ))}
          </Svg>
          <Fraction numerator={tn} denominator={td} size={24} color={colors.inkSoft} />
        </View>
        <View style={styles.row}>
          <TapArea onTap={(x) => onTap(x)} enabled={!locked} testID="bars-bottom">
            <Svg width={barW} height={BAR_H}>
              {shaded.map((on, i) => (
                <Rect
                  key={`${den}-${i}`}
                  x={2 + i * cell}
                  y={2}
                  width={cell}
                  height={BAR_H - 4}
                  rx={3}
                  fill={on ? (solved ? colors.success : accent.main) : colors.white}
                  stroke={accent.dark}
                  strokeWidth={2}
                />
              ))}
              <Line x1={markX} x2={markX} y1={0} y2={BAR_H} stroke={colors.inkSoft} strokeWidth={2} strokeDasharray="4 4" />
            </Svg>
          </TapArea>
          <Fraction numerator={count} denominator={den} size={24} color={solved ? colors.success : accent.dark} />
        </View>
      </View>
      {spec.bottom.denominatorSlider ? (
        <Slider
          label="частей"
          value={den}
          min={spec.bottom.denominatorSlider.min}
          max={spec.bottom.denominatorSlider.max}
          onChange={changeDen}
          accent={accent}
          disabled={locked}
        />
      ) : null}
      <Text style={styles.hint}>
        {solved
          ? `Одинаковая длина: ${tn}/${td} = ${count}/${den}`
          : !contiguous
            ? 'Подсказка: закрашивай подряд слева, так легче сравнить'
            : 'Закрась нижнюю полоску так, чтобы она сравнялась с пунктиром'}
      </Text>
    </WidgetFrame>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  hint: { fontFamily: fonts.bold, fontSize: 14, color: colors.muted, textAlign: 'center' },
});
