import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, radius } from '@/theme';

export type KeypadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | ',' | '-' | '/' | '⌫';

/** Applies a key press to the current input, keeping it a well-formed number. */
export function applyKey(value: string, key: KeypadKey): string {
  if (key === '⌫') return value.slice(0, -1);
  if (key === '-') return value.startsWith('-') ? value.slice(1) : `-${value}`;
  if (key === ',') {
    const tail = value.split('/').pop() ?? '';
    if (tail.includes(',')) return value;
    return /\d$/.test(value) ? `${value},` : `${value}0,`;
  }
  if (key === '/') {
    if (value.includes('/') || value.includes(',') || !/\d$/.test(value)) return value;
    return `${value}/`;
  }
  if (value.replace(/\D/g, '').length >= 9) return value;
  return value + key;
}

export function Keypad({ onKey, fraction, accent }: { onKey: (k: KeypadKey) => void; fraction?: boolean; accent: string }) {
  const rows: KeypadKey[][] = [
    ['1', '2', '3', '⌫'],
    ['4', '5', '6', '-'],
    ['7', '8', '9', ','],
    fraction ? ['/', '0'] : ['0'],
  ];
  return (
    <View style={styles.pad}>
      {rows.map((row, i) => (
        <View key={i} style={styles.row}>
          {row.map((k) => (
            <Pressable
              key={k}
              testID={`key-${k}`}
              accessibilityRole="button"
              accessibilityLabel={k === '⌫' ? 'Стереть' : k === '-' ? 'Минус' : k === '/' ? 'Дробь' : k}
              onPress={() => onKey(k)}
              style={({ pressed }) => [
                styles.key,
                k === '0' && !fraction && { flex: 2.08 },
                (k === '/' || k === '-' || k === ',' || k === '⌫') && styles.keyOp,
                pressed && { backgroundColor: colors.surfaceAlt, transform: [{ scale: 0.97 }] },
              ]}
            >
              <Text style={[styles.keyText, k === '/' && { color: accent }]}>
                {k === '-' ? '±' : k === '/' ? 'a/b' : k}
              </Text>
            </Pressable>
          ))}
          {i === 3 ? <View style={[styles.key, styles.spacer, { flex: fraction ? 2.08 : 2.08 }]} /> : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { gap: 7 },
  row: { flexDirection: 'row', gap: 7 },
  key: {
    flex: 1,
    height: 46,
    borderRadius: radius.sm,
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderBottomWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyOp: { backgroundColor: colors.surface },
  keyText: { fontFamily: fonts.heavy, fontSize: 21, color: colors.ink },
  spacer: { opacity: 0 },
});
