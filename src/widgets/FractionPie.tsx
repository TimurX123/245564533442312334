import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import { Fraction } from '@/components/ui';
import type { FractionPieSpec } from '@/content/types';
import { colors, fonts } from '@/theme';

import { Slider, TapArea, WidgetFrame, useLayoutWidth, useReportSolved, type WidgetProps } from './common';

export function sectorPath(cx: number, cy: number, r: number, i: number, n: number): string {
  if (n === 1) return `M${cx - r},${cy} a${r},${r} 0 1,0 ${2 * r},0 a${r},${r} 0 1,0 ${-2 * r},0`;
  const a0 = (i / n) * 2 * Math.PI - Math.PI / 2;
  const a1 = ((i + 1) / n) * 2 * Math.PI - Math.PI / 2;
  const x0 = cx + r * Math.cos(a0);
  const y0 = cy + r * Math.sin(a0);
  const x1 = cx + r * Math.cos(a1);
  const y1 = cy + r * Math.sin(a1);
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M${cx},${cy} L${x0},${y0} A${r},${r} 0 ${large} 1 ${x1},${y1} Z`;
}

export function FractionPie({ spec, accent, onSolvedChange, locked }: WidgetProps<FractionPieSpec>) {
  const [width, onLayout] = useLayoutWidth();
  const [den, setDen] = useState(spec.denominator);
  const [shaded, setShaded] = useState<boolean[]>(() =>
    Array.from({ length: spec.denominator }, (_, i) => i < (spec.shaded ?? 0)),
  );

  const changeDen = (d: number) => {
    if (d === den) return;
    setDen(d);
    setShaded(Array.from({ length: d }, () => false));
  };

  const count = shaded.filter(Boolean).length;
  const goal = spec.goal;
  const solved = !!goal && count > 0 && count * goal.denominator === goal.numerator * den;
  useReportSolved(solved, onSolvedChange);

  const circle = spec.shape !== 'bar';
  const size = Math.min(width - 120, 230);
  const barW = Math.min(width - 8, 340);
  const barH = 64;

  const toggle = (i: number) => {
    if (locked || i < 0 || i >= den) return;
    setShaded((s) => s.map((v, j) => (j === i ? !v : v)));
  };

  const onTap = (x: number, y: number) => {
    if (circle) {
      const c = size / 2;
      const dx = x - c;
      const dy = y - c;
      if (Math.hypot(dx, dy) > c) return;
      let ang = Math.atan2(dy, dx) + Math.PI / 2;
      if (ang < 0) ang += 2 * Math.PI;
      toggle(Math.floor((ang / (2 * Math.PI)) * den) % den);
    } else {
      toggle(Math.floor((x / barW) * den));
    }
  };

  const fill = (on: boolean) => (on ? (solved ? colors.success : accent.main) : colors.white);

  return (
    <WidgetFrame accent={accent} solved={solved}>
      <View onLayout={onLayout} style={[styles.row, !circle && { flexDirection: 'column' }]}>
        {circle ? (
          <TapArea onTap={onTap} enabled={!locked} testID="pie">
            <Svg width={size} height={size}>
              <G>
                {shaded.map((on, i) => (
                  <Path
                    key={`${den}-${i}`}
                    d={sectorPath(size / 2, size / 2, size / 2 - 3, i, den)}
                    fill={fill(on)}
                    stroke={accent.dark}
                    strokeWidth={2.5}
                    strokeLinejoin="round"
                  />
                ))}
              </G>
              <Circle cx={size / 2} cy={size / 2} r={4} fill={accent.dark} />
            </Svg>
          </TapArea>
        ) : (
          <TapArea onTap={onTap} enabled={!locked} testID="bar">
            <Svg width={barW} height={barH}>
              {shaded.map((on, i) => (
                <Rect
                  key={`${den}-${i}`}
                  x={(i * (barW - 4)) / den + 2}
                  y={2}
                  width={(barW - 4) / den}
                  height={barH - 4}
                  rx={3}
                  fill={fill(on)}
                  stroke={accent.dark}
                  strokeWidth={2.5}
                />
              ))}
            </Svg>
          </TapArea>
        )}
        {spec.hideReadout ? null : (
          <View style={styles.readout}>
            <Fraction numerator={count} denominator={den} size={34} color={solved ? colors.success : accent.dark} />
            <Text style={styles.readoutText}>
              закрашено {count} из {den}
            </Text>
          </View>
        )}
      </View>
      {spec.denominatorSlider ? (
        <Slider
          label="частей"
          value={den}
          min={spec.denominatorSlider.min}
          max={spec.denominatorSlider.max}
          onChange={changeDen}
          accent={accent}
          disabled={locked}
        />
      ) : null}
      {!locked && count === 0 ? <Text style={styles.hint}>Нажимай на части, чтобы закрасить их</Text> : null}
    </WidgetFrame>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 18 },
  readout: { alignItems: 'center', gap: 6, minWidth: 90 },
  readoutText: { fontFamily: fonts.bold, fontSize: 13, color: colors.muted, textAlign: 'center' },
  hint: { fontFamily: fonts.medium, fontSize: 13, color: colors.muted, textAlign: 'center' },
});
