import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Fraction } from '@/components/ui';
import { HandwritingPad } from '@/ink/HandwritingPad';
import type { RecognitionResult } from '@/recognition';
import { colors, fonts, radius, type Accent } from '@/theme';

import { prettyAnswer } from './answers';
import { Keypad, applyKey } from './Keypad';

export type InputMode = 'keys' | 'pen';

export function AnswerSlot({ value, unit, accent, status }: { value: string; unit?: string; accent: Accent; status?: 'correct' | 'wrong' | null }) {
  const border = status === 'correct' ? colors.success : status === 'wrong' ? colors.danger : accent.main;
  const color = status === 'correct' ? colors.success : status === 'wrong' ? colors.danger : colors.ink;
  const frac = /^(-?)(\d*)\/(\d*)$/.exec(value);
  return (
    <View style={[styles.slot, { borderColor: border }]} testID="answer-slot">
      {!value ? (
        <Text style={[styles.slotText, { color: '#B8BDD0' }]}>?</Text>
      ) : frac ? (
        <View style={styles.slotRow}>
          {frac[1] ? <Text style={[styles.slotText, { color }]}>−</Text> : null}
          <Fraction numerator={frac[2] || '?'} denominator={frac[3] || '?'} size={22} color={color} />
        </View>
      ) : (
        <Text style={[styles.slotText, { color }]}>{prettyAnswer(value)}</Text>
      )}
      {unit ? <Text style={[styles.unit, { color }]}>{unit}</Text> : null}
    </View>
  );
}

export function AnswerInput({
  value,
  onChange,
  fraction,
  unit,
  accent,
  mode,
  onMode,
  status,
  collapsed,
  onExpand,
}: {
  value: string;
  onChange: (v: string) => void;
  fraction?: boolean;
  unit?: string;
  accent: Accent;
  mode: InputMode;
  onMode: (m: InputMode) => void;
  status?: 'correct' | 'wrong' | null;
  /** Only the answer slot is shown (e.g. while the scratchpad is open). */
  collapsed?: boolean;
  onExpand?: () => void;
}) {
  const [recognized, setRecognized] = useState<RecognitionResult>({ kind: 'empty' });

  const onResult = (r: RecognitionResult) => {
    setRecognized(r);
    onChange(r.kind === 'empty' ? '' : r.text);
  };

  const unsure =
    mode === 'pen' && (recognized.kind === 'unknown' || ((recognized.kind === 'number' || recognized.kind === 'fraction') && recognized.confidence < 0.55));

  if (collapsed) {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel="Ввести ответ" onPress={onExpand} style={styles.top}>
        <AnswerSlot value={value} unit={unit} accent={accent} status={status} />
        <Text style={styles.expand}>Ввести ответ ↑</Text>
      </Pressable>
    );
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.top}>
        <AnswerSlot value={value} unit={unit} accent={accent} status={status} />
        <View style={styles.modes}>
          <ModeButton label="⌨️" active={mode === 'keys'} onPress={() => onMode('keys')} a11y="Клавиатура" />
          <ModeButton label="✍️" active={mode === 'pen'} onPress={() => onMode('pen')} a11y="Рукописный ввод" />
        </View>
      </View>
      {unsure ? (
        <Text style={styles.unsure}>
          {recognized.kind === 'unknown'
            ? 'Не могу разобрать — попробуй написать крупнее и раздельно.'
            : 'Не уверен, что прочитал верно. Проверь число в окошке.'}
        </Text>
      ) : null}
      {mode === 'keys' ? (
        <Keypad fraction={fraction} accent={accent.main} onKey={(k) => onChange(applyKey(value, k))} />
      ) : (
        <HandwritingPad testID="hw-pad" onResult={onResult} fraction={fraction} accent={accent.main} height={160} />
      )}
    </View>
  );
}

function ModeButton({ label, active, onPress, a11y }: { label: string; active: boolean; onPress: () => void; a11y: string }) {
  return (
    <Pressable
      testID={`mode-${a11y}`}
      accessibilityRole="tab"
      accessibilityLabel={a11y}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.mode, active && styles.modeActive]}
    >
      <Text style={styles.modeText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  slot: {
    flex: 1,
    minHeight: 62,
    borderWidth: 2.5,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.white,
    paddingVertical: 4,
  },
  slotRow: { flexDirection: 'row', alignItems: 'center' },
  slotText: { fontFamily: fonts.black, fontSize: 30, color: colors.ink },
  unit: { fontFamily: fonts.heavy, fontSize: 22 },
  modes: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.md, padding: 4, gap: 4 },
  mode: { width: 46, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  modeActive: { backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.border },
  modeText: { fontSize: 22 },
  unsure: { fontFamily: fonts.bold, fontSize: 13, color: colors.warning, textAlign: 'center' },
  expand: { fontFamily: fonts.heavy, fontSize: 14, color: colors.muted, paddingHorizontal: 6 },
});
