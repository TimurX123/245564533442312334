import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { colors, fonts, radius, type } from '@/theme';

import { estimateEm, mathToPlain, parseMath, type MathNode } from './mathParse';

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

/**
 * A formula line. "3/4" is drawn as a stacked fraction; braces build multi-storey ones:
 * "{1 + 1/2}/{3 − 1/4}". See parseMath.
 */
export function MathLine({
  text,
  size = 26,
  color = colors.ink,
  style,
  fit = false,
}: {
  text: string;
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
  /** Shrink the font (down to 60%) so a long formula fits on one line instead of wrapping. */
  fit?: boolean;
}) {
  const nodes = parseMath(text);
  const [width, setWidth] = useState(0);
  const em = fit ? estimateEm(nodes) : 0;
  const fitted = fit && width > 0 && em * size > width ? Math.max(size * 0.6, Math.floor(width / em)) : size;
  return (
    <View
      style={[styles.mathLine, style]}
      accessibilityLabel={mathToPlain(nodes)}
      onLayout={fit ? (e) => setWidth(e.nativeEvent.layout.width) : undefined}
    >
      <MathNodes nodes={nodes} size={fitted} color={color} />
    </View>
  );
}

function MathNodes({ nodes, size, color }: { nodes: MathNode[]; size: number; color: string }) {
  const inner = size * 0.82;
  return nodes.map((n, i) => {
    switch (n.kind) {
      case 'text':
        return <MathText key={i} text={n.text} size={size} color={color} />;
      case 'frac':
        return <Fraction key={i} numerator={rowOf(n.num, inner, color)} denominator={rowOf(n.den, inner, color)} size={inner} color={color} />;
      case 'sup':
        return (
          <View key={i} style={[styles.mathRow, { alignSelf: 'flex-start', marginTop: -size * 0.1, marginRight: 2 }]}>
            <MathNodes nodes={n.nodes} size={Math.max(12, size * 0.62)} color={color} />
          </View>
        );
      case 'sqrt':
        return (
          <View key={i} style={styles.mathRow}>
            <Text style={{ fontFamily: fonts.bold, fontSize: size * 1.1, lineHeight: size * 1.35, color }}>√</Text>
            <View style={[styles.mathRow, { borderTopWidth: Math.max(1.5, size / 14), borderColor: color, paddingHorizontal: 2, marginTop: 2 }]}>
              <MathNodes nodes={n.nodes} size={size} color={color} />
            </View>
          </View>
        );
    }
  });
}

/** A lone number or letter stays plain text (the heavy fraction look); anything else is a nested row. */
function rowOf(nodes: MathNode[], size: number, color: string): ReactNode {
  if (nodes.length === 1 && nodes[0].kind === 'text' && !/\s/.test(nodes[0].text.trim())) return nodes[0].text.trim();
  return (
    <View style={styles.mathRow}>
      <MathNodes nodes={nodes} size={Math.max(15, size)} color={color} />
    </View>
  );
}

/** Latin words that are function names, not products of variables: they stay upright. */
const FUNCTION_NAMES = new Set(['sin', 'cos', 'tg', 'ctg', 'tan', 'cot', 'log', 'lg', 'ln', 'max', 'min', 'exp', 'arcsin', 'arccos', 'arctg', 'mod', 'gcd', 'lcm']);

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
  /** A string or number, or a ready-made row (nested formula). */
  numerator: ReactNode;
  denominator: ReactNode;
  size?: number;
  color?: string;
}) {
  const t = { fontFamily: fonts.heavy, fontSize: size, lineHeight: size * 1.15, color, textAlign: 'center' as const };
  const part = (x: ReactNode) => (typeof x === 'string' || typeof x === 'number' ? <Text style={t}>{x}</Text> : x);
  return (
    <View style={{ alignItems: 'center', marginHorizontal: 3 }}>
      {part(numerator)}
      <View style={{ alignSelf: 'stretch', height: Math.max(2, size / 11), backgroundColor: color, borderRadius: 2, minWidth: size * 0.8 }} />
      {part(denominator)}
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
  mathRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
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
