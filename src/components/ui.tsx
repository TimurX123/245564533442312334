import { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { colors, fonts, radius, type } from '@/theme';

/* ───────────── Button ───────────── */

type ButtonVariant = 'primary' | 'success' | 'danger' | 'secondary' | 'ghost';

const VARIANTS: Record<ButtonVariant, { bg: string; edge: string; fg: string; border?: string }> = {
  primary: { bg: colors.primary, edge: colors.primaryDark, fg: colors.white },
  success: { bg: colors.success, edge: '#14794A', fg: colors.white },
  danger: { bg: colors.danger, edge: '#B8292E', fg: colors.white },
  secondary: { bg: colors.white, edge: colors.border, fg: colors.ink, border: colors.border },
  ghost: { bg: 'transparent', edge: 'transparent', fg: colors.inkSoft },
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
  color,
  edgeColor,
  style,
  icon,
  compact,
  testID,
}: {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  /** Overrides the primary background (course accent). */
  color?: string;
  edgeColor?: string;
  style?: StyleProp<ViewStyle>;
  icon?: string;
  compact?: boolean;
  testID?: string;
}) {
  const v = VARIANTS[variant];
  const bg = disabled ? colors.surfaceAlt : color ?? v.bg;
  const edge = disabled ? colors.border : edgeColor ?? v.edge;
  const fg = disabled ? colors.muted : v.fg;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        compact && styles.buttonCompact,
        {
          backgroundColor: bg,
          borderBottomColor: edge,
          borderColor: v.border ?? bg,
          borderBottomWidth: variant === 'ghost' ? 0 : pressed && !disabled ? 1 : 4,
          marginTop: pressed && !disabled && variant !== 'ghost' ? 3 : 0,
        },
        style,
      ]}
    >
      <Text style={[styles.buttonText, compact && styles.buttonTextCompact, { color: fg }]}>
        {icon ? `${icon}  ` : ''}
        {title}
      </Text>
    </Pressable>
  );
}

/* ───────────── Progress bar ───────────── */

export function ProgressBar({
  value,
  color = colors.primary,
  height = 10,
  track = colors.surfaceAlt,
}: {
  value: number;
  color?: string;
  height?: number;
  track?: string;
}) {
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View style={{ height, borderRadius: height, backgroundColor: track, overflow: 'hidden' }}>
      <View style={{ width: `${pct * 100}%`, height, borderRadius: height, backgroundColor: color }} />
    </View>
  );
}

/* ───────────── Rich text: **bold**, *italic*, line breaks ───────────── */

export function RichText({ text, style }: { text: string; style?: StyleProp<TextStyle> }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g).filter(Boolean);
  return (
    <Text style={[type.body, style]}>
      {parts.map((p, i) => {
        if (p.startsWith('**') && p.endsWith('**')) {
          return (
            <Text key={i} style={{ fontFamily: fonts.heavy }}>
              {p.slice(2, -2)}
            </Text>
          );
        }
        if (p.startsWith('*') && p.endsWith('*') && p.length > 2) {
          return (
            <Text key={i} style={{ fontFamily: fonts.bold, fontStyle: 'italic' }}>
              {p.slice(1, -1)}
            </Text>
          );
        }
        return <Text key={i}>{p}</Text>;
      })}
    </Text>
  );
}

/* ───────────── Math line with stacked fractions ───────────── */

const FRACTION = /([−-]?[\dA-Za-zА-Яа-я²³?]+)\/([\dA-Za-zА-Яа-я²³?]+)/g;

export function MathLine({
  text,
  size = 26,
  color = colors.ink,
  style,
}: {
  text: string;
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const nodes: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(FRACTION)) {
    if (m.index > last) nodes.push(<MathText key={`t${last}`} text={text.slice(last, m.index)} size={size} color={color} />);
    const num = m[1];
    const neg = num.startsWith('−') || num.startsWith('-');
    if (neg) nodes.push(<MathText key={`s${m.index}`} text="−" size={size} color={color} />);
    nodes.push(
      <Fraction key={`f${m.index}`} numerator={neg ? num.slice(1) : num} denominator={m[2]} size={size * 0.78} color={color} />,
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) nodes.push(<MathText key={`t${last}`} text={text.slice(last)} size={size} color={color} />);
  return <View style={[styles.mathLine, style]}>{nodes}</View>;
}

/** Latin words that are function names, not products of variables: they stay upright. */
const FUNCTION_NAMES = new Set(['sin', 'cos', 'tg', 'ctg', 'tan', 'cot', 'log', 'lg', 'ln', 'max', 'min', 'exp', 'arcsin', 'arccos', 'arctg']);

/**
 * Splits "2x + y²" or "b² − 4ac" into runs, marking latin letters (variables) to be italicised.
 * A run like "ab" is a product of variables; known function names like "sin" stay upright.
 */
export function splitVariables(text: string): { text: string; variable: boolean }[] {
  const out: { text: string; variable: boolean }[] = [];
  for (const part of text.split(/([a-zA-Z]+)/)) {
    if (!part) continue;
    const prev = out[out.length - 1];
    if (/^[a-zA-Z]+$/.test(part) && !FUNCTION_NAMES.has(part)) {
      out.push({ text: part, variable: true });
    } else if (prev && !prev.variable) {
      prev.text += part;
    } else {
      out.push({ text: part, variable: false });
    }
  }
  return out;
}

function MathText({ text, size, color }: { text: string; size: number; color: string }) {
  return (
    <Text style={{ fontFamily: fonts.bold, fontSize: size, lineHeight: size * 1.3, color }}>
      {splitVariables(text).map((p, i) =>
        p.variable ? (
          <Text key={i} style={{ fontStyle: 'italic', fontFamily: fonts.heavy }}>
            {p.text}
          </Text>
        ) : (
          p.text
        ),
      )}
    </Text>
  );
}

export function Fraction({
  numerator,
  denominator,
  size = 22,
  color = colors.ink,
}: {
  numerator: string | number;
  denominator: string | number;
  size?: number;
  color?: string;
}) {
  const t = { fontFamily: fonts.heavy, fontSize: size, lineHeight: size * 1.15, color, textAlign: 'center' as const };
  return (
    <View style={{ alignItems: 'center', marginHorizontal: 3 }}>
      <Text style={t}>{numerator}</Text>
      <View style={{ alignSelf: 'stretch', height: Math.max(2, size / 11), backgroundColor: color, borderRadius: 2, minWidth: size * 0.8 }} />
      <Text style={t}>{denominator}</Text>
    </View>
  );
}

/* ───────────── Misc ───────────── */

export function Chip({ label, color = colors.ink, bg = colors.surface }: { label: string; color?: string; bg?: string }) {
  return (
    <View style={[styles.chip, { backgroundColor: bg }]}>
      <Text style={[styles.chipText, { color }]}>{label}</Text>
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  button: {
    minHeight: 54,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    borderWidth: 1.5,
  },
  buttonCompact: { minHeight: 42, paddingHorizontal: 14, borderRadius: radius.sm },
  buttonText: { fontFamily: fonts.heavy, fontSize: 17, letterSpacing: 0.2 },
  buttonTextCompact: { fontSize: 15 },
  mathLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap' },
  chip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center' },
  chipText: { fontFamily: fonts.bold, fontSize: 14 },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: 16,
  },
});
