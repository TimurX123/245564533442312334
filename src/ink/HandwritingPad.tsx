import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';

import { useLatest } from '@/hooks/useLatest';
import { recognizeNumber, type RecognitionResult } from '@/recognition';
import { useProgress } from '@/state/progress';
import { colors, fonts, radius } from '@/theme';

import { DrawingCanvas } from './DrawingCanvas';
import type { InkStroke } from './types';

export type HandwritingPadProps = {
  onResult: (result: RecognitionResult) => void;
  /** Shows a fraction-bar guide and a matching hint. */
  fraction?: boolean;
  height?: number;
  accent?: string;
  testID?: string;
};

export function HandwritingPad({ onResult, fraction, height = 170, accent = colors.primary, testID }: HandwritingPadProps) {
  const { penOnly, markStylusSeen } = useProgress();
  const [strokes, setStrokes] = useState<InkStroke[]>([]);
  const [width, setWidth] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onResultRef = useLatest(onResult);

  const recognize = (list: InkStroke[]) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const result = recognizeNumber(list.map((s) => s.points.map(([x, y]) => ({ x, y }))));
      onResultRef.current(result);
    }, 220);
  };

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const update = (list: InkStroke[]) => {
    setStrokes(list);
    recognize(list);
  };

  const guides = (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
      {fraction ? (
        <Line x1={width / 2 - 50} x2={width / 2 + 50} y1={height / 2} y2={height / 2} stroke={colors.border} strokeWidth={2} strokeDasharray="6 6" />
      ) : (
        <Line x1={16} x2={width - 16} y1={height * 0.74} y2={height * 0.74} stroke={colors.gridLine} strokeWidth={2} />
      )}
    </Svg>
  );

  return (
    <View style={styles.wrap} testID={testID}>
      <View style={[styles.pad, { height, borderColor: accent }]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <DrawingCanvas
          testID={testID ? `${testID}-canvas` : undefined}
          strokes={strokes}
          onChange={setStrokes}
          onStrokeEnd={update}
          penOnly={penOnly}
          onStylus={markStylusSeen}
          size={5}
          style={StyleSheet.absoluteFill}
          background={guides}
        />
        {strokes.length === 0 ? (
          <View style={styles.placeholder} pointerEvents="none">
            <Text style={styles.placeholderText}>
              {fraction ? 'Напиши дробь столбиком:\nчислитель, черта, знаменатель' : 'Напиши ответ здесь ✍️'}
            </Text>
            {penOnly ? <Text style={styles.placeholderSub}>Режим стилуса: пальцы не рисуют</Text> : null}
          </View>
        ) : null}
      </View>
      <View style={styles.tools}>
        <PadButton label="↶ Отменить" disabled={!strokes.length} onPress={() => update(strokes.slice(0, -1))} />
        <PadButton label="Стереть всё" disabled={!strokes.length} onPress={() => update([])} />
      </View>
    </View>
  );
}

function PadButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.padButton, pressed && { backgroundColor: colors.surfaceAlt }, disabled && { opacity: 0.4 }]}
    >
      <Text style={styles.padButtonText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  pad: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: radius.md,
    backgroundColor: colors.paper,
    overflow: 'hidden',
  },
  placeholder: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: 12 },
  placeholderText: { fontFamily: fonts.bold, fontSize: 16, color: '#A3A9BF', textAlign: 'center', lineHeight: 22 },
  placeholderSub: { fontFamily: fonts.medium, fontSize: 12, color: '#B8BDD0', marginTop: 6 },
  tools: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  padButton: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  padButtonText: { fontFamily: fonts.bold, fontSize: 14, color: colors.inkSoft },
});
