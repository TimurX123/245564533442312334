import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import { Button, MathLine } from '@/components/ui';
import type { BalanceSpec } from '@/content/types';
import { colors, fonts } from '@/theme';

import { TapArea, WidgetFrame, useLayoutWidth, useReportSolved, useTween, type WidgetProps } from './common';

type Side = { x: number; units: number };
type Item = { side: 'left' | 'right'; kind: 'x' | 'unit'; cx: number; cy: number; size: number };

const VB_W = 340;
const VB_H = 282;
const PIVOT = { x: 170, y: 96 };
const ARM = 100;
const PAN_W = 136;
const HANG = 104;

export function sideText(s: Side): string {
  const xs = s.x === 0 ? '' : s.x === 1 ? 'x' : `${s.x}x`;
  const us = s.units === 0 ? '' : String(s.units);
  if (xs && us) return `${xs} + ${us}`;
  return xs || us || '0';
}

function layoutPan(side: 'left' | 'right', s: Side, cx: number, plateY: number): Item[] {
  const items: Item[] = [];
  const perRow = 5;
  const gap = 25;
  let slot = 0;
  const place = (kind: 'x' | 'unit') => {
    const row = Math.floor(slot / perRow);
    const col = slot % perRow;
    const size = 22;
    const x = cx - ((perRow - 1) * gap) / 2 + col * gap;
    const y = plateY - 13 - row * gap;
    items.push({ side, kind, cx: x, cy: y, size });
    slot++;
  };
  for (let i = 0; i < s.x; i++) place('x');
  for (let i = 0; i < s.units; i++) place('unit');
  return items;
}

export function Balance({ spec, accent, onSolvedChange, locked }: WidgetProps<BalanceSpec>) {
  const [width, onLayout] = useLayoutWidth();
  const [left, setLeft] = useState<Side>(spec.left);
  const [right, setRight] = useState<Side>(spec.right);
  const [moves, setMoves] = useState(0);

  const lw = left.x * spec.x + left.units;
  const rw = right.x * spec.x + right.units;
  const balanced = lw === rw;
  const angle = useTween(Math.max(-14, Math.min(14, (rw - lw) * 2.5)), 520);

  const isolated =
    (left.x === 1 && left.units === 0 && right.x === 0) || (right.x === 1 && right.units === 0 && left.x === 0);
  const solved = spec.goal === 'isolate' && balanced && isolated;
  useReportSolved(solved, onSolvedChange);

  const scale = width / VB_W;
  const rad = (angle * Math.PI) / 180;
  const ends = {
    left: { x: PIVOT.x - ARM * Math.cos(rad), y: PIVOT.y - ARM * Math.sin(rad) },
    right: { x: PIVOT.x + ARM * Math.cos(rad), y: PIVOT.y + ARM * Math.sin(rad) },
  };
  const plate = { left: ends.left.y + HANG, right: ends.right.y + HANG };
  const items = [
    ...layoutPan('left', left, ends.left.x, plate.left),
    ...layoutPan('right', right, ends.right.x, plate.right),
  ];

  const remove = (side: 'left' | 'right', kind: 'x' | 'unit') => {
    const set = side === 'left' ? setLeft : setRight;
    set((s) => (kind === 'x' ? { ...s, x: Math.max(0, s.x - 1) } : { ...s, units: Math.max(0, s.units - 1) }));
    setMoves((m) => m + 1);
  };

  const onTap = (x: number, y: number) => {
    if (locked) return;
    const vx = x / scale;
    const vy = y / scale;
    for (const it of items) {
      if (Math.abs(vx - it.cx) <= it.size / 2 + 3 && Math.abs(vy - it.cy) <= it.size / 2 + 3) {
        remove(it.side, it.kind);
        return;
      }
    }
  };

  const both = (kind: 'x' | 'unit') => {
    remove('left', kind);
    remove('right', kind);
  };

  // Divide both sides when one side is only x's and the other only units.
  const divisor = (() => {
    if (!balanced) return 0;
    const [xs, us] = left.units === 0 && right.x === 0 ? [left.x, right.units] : right.units === 0 && left.x === 0 ? [right.x, left.units] : [0, 0];
    return xs > 1 && us % xs === 0 ? xs : 0;
  })();
  const divide = () => {
    const d = divisor;
    setLeft((s) => ({ x: s.x / d, units: s.units / d }));
    setRight((s) => ({ x: s.x / d, units: s.units / d }));
    setMoves((m) => m + 1);
  };

  const reset = () => {
    setLeft(spec.left);
    setRight(spec.right);
    setMoves(0);
  };

  const message = solved
    ? `Готово! x = ${left.x === 1 ? right.units : left.units}`
    : !balanced
      ? 'Весы перекосились! Чтобы вернуть равновесие, сделай то же самое с другой чашей.'
      : moves === 0
        ? 'Нажми на гирьку или коробку, чтобы снять её с чаши.'
        : 'Равновесие сохранено ⚖️';

  return (
    <WidgetFrame accent={accent} solved={solved}>
      <View onLayout={onLayout}>
        <TapArea onTap={onTap} enabled={!locked} testID="balance">
          <Svg width={width} height={VB_H * scale} viewBox={`0 0 ${VB_W} ${VB_H}`}>
            {/* stand */}
            <Path d={`M${PIVOT.x - 46},274 L${PIVOT.x + 46},274 L${PIVOT.x + 30},260 L${PIVOT.x - 30},260 Z`} fill={colors.inkSoft} />
            <Rect x={PIVOT.x - 5} y={PIVOT.y} width={10} height={164} rx={4} fill={colors.inkSoft} />
            {/* beam */}
            <Line x1={ends.left.x} y1={ends.left.y} x2={ends.right.x} y2={ends.right.y} stroke={colors.ink} strokeWidth={7} strokeLinecap="round" />
            <Path d={`M${PIVOT.x},${PIVOT.y - 16} L${PIVOT.x + 14},${PIVOT.y + 8} L${PIVOT.x - 14},${PIVOT.y + 8} Z`} fill={balanced ? colors.success : colors.warning} />
            {(['left', 'right'] as const).map((side) => (
              <G key={side}>
                <Line x1={ends[side].x} y1={ends[side].y} x2={ends[side].x - PAN_W / 2 + 6} y2={plate[side]} stroke={colors.muted} strokeWidth={2} />
                <Line x1={ends[side].x} y1={ends[side].y} x2={ends[side].x + PAN_W / 2 - 6} y2={plate[side]} stroke={colors.muted} strokeWidth={2} />
                <Path
                  d={`M${ends[side].x - PAN_W / 2},${plate[side]} h${PAN_W} q-8,14 -24,14 h${-PAN_W + 48} q-16,0 -24,-14 z`}
                  fill={colors.surfaceAlt}
                  stroke={colors.inkSoft}
                  strokeWidth={2}
                />
                <Circle cx={ends[side].x} cy={ends[side].y} r={4} fill={colors.ink} />
              </G>
            ))}
            {items.map((it, i) =>
              it.kind === 'x' ? (
                <G key={i}>
                  <Rect x={it.cx - 11} y={it.cy - 11} width={22} height={22} rx={4} fill={accent.main} stroke={accent.dark} strokeWidth={2} />
                  <SvgText fontFamily={fonts.heavy} x={it.cx} y={it.cy + 5} fontSize={15} fontStyle="italic" fill={colors.white} textAnchor="middle">
                    x
                  </SvgText>
                </G>
              ) : (
                <G key={i}>
                  <Circle cx={it.cx} cy={it.cy} r={10.5} fill="#FFC53D" stroke="#C98A00" strokeWidth={2} />
                  <SvgText fontFamily={fonts.heavy} x={it.cx} y={it.cy + 4.5} fontSize={12} fill="#6B4A00" textAnchor="middle">
                    1
                  </SvgText>
                </G>
              ),
            )}
          </Svg>
        </TapArea>
      </View>
      <MathLine text={`${sideText(left)} ${balanced ? '=' : rw > lw ? '<' : '>'} ${sideText(right)}`} size={28} color={balanced ? colors.ink : colors.warning} />
      <Text style={[styles.message, solved && { color: colors.success }]}>{message}</Text>
      {!locked ? (
        <View style={styles.actions}>
          {left.units > 0 && right.units > 0 ? <Button compact variant="secondary" title="−1 с обеих" onPress={() => both('unit')} /> : null}
          {left.x > 0 && right.x > 0 ? <Button compact variant="secondary" title="−x с обеих" onPress={() => both('x')} /> : null}
          {divisor ? <Button compact color={accent.main} edgeColor={accent.dark} title={`÷ ${divisor} обе чаши`} onPress={divide} /> : null}
          {moves > 0 ? <Button compact variant="ghost" title="↺ Заново" onPress={reset} /> : null}
        </View>
      ) : null}
    </WidgetFrame>
  );
}

const styles = StyleSheet.create({
  message: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 19, color: colors.inkSoft, textAlign: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
});
