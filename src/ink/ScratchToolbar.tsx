import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, radius, shadow } from '@/theme';

import { INK_COLORS, type InkTool } from './types';

export function ScratchToolbar({
  tool,
  color,
  onTool,
  onColor,
  onUndo,
  onClear,
  canUndo,
  penOnly,
  onTogglePenOnly,
}: {
  tool: InkTool;
  color: string;
  onTool: (t: InkTool) => void;
  onColor: (c: string) => void;
  onUndo: () => void;
  onClear: () => void;
  canUndo: boolean;
  penOnly: boolean;
  onTogglePenOnly: () => void;
}) {
  return (
    <View style={styles.bar} testID="scratch-toolbar">
      <View style={styles.group}>
        {INK_COLORS.map((c) => (
          <Pressable
            key={c}
            accessibilityLabel={`Цвет ${c}`}
            onPress={() => {
              onColor(c);
              if (tool === 'eraser') onTool('pen');
            }}
            style={[styles.swatch, { backgroundColor: c }, color === c && tool !== 'eraser' && styles.swatchActive]}
          />
        ))}
      </View>
      <View style={styles.divider} />
      <View style={styles.group}>
        <ToolButton label="✏️" active={tool === 'pen'} onPress={() => onTool('pen')} a11y="Ручка" />
        <ToolButton label="🖍️" active={tool === 'highlighter'} onPress={() => onTool('highlighter')} a11y="Маркер" />
        <ToolButton label="🧽" active={tool === 'eraser'} onPress={() => onTool('eraser')} a11y="Ластик" />
        <ToolButton label="↶" onPress={onUndo} disabled={!canUndo} a11y="Отменить" />
        <ToolButton label="🗑" onPress={onClear} disabled={!canUndo} a11y="Очистить" />
      </View>
      <View style={styles.divider} />
      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked: penOnly }}
        accessibilityLabel="Только стилус"
        onPress={onTogglePenOnly}
        style={[styles.penToggle, penOnly && styles.penToggleOn]}
      >
        <Text style={[styles.penToggleText, penOnly && { color: colors.white }]}>{penOnly ? '🖊' : '👆'}</Text>
      </Pressable>
    </View>
  );
}

function ToolButton({
  label,
  active,
  onPress,
  disabled,
  a11y,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
  disabled?: boolean;
  a11y: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ selected: active, disabled }}
      onPress={onPress}
      disabled={disabled}
      style={[styles.tool, active && styles.toolActive, disabled && { opacity: 0.35 }]}
    >
      <Text style={styles.toolText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: colors.white,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 5,
    gap: 4,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow,
  },
  group: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  divider: { width: 1, height: 24, backgroundColor: colors.border, marginHorizontal: 2 },
  swatch: { width: 22, height: 22, borderRadius: 11, borderWidth: 3, borderColor: colors.white },
  swatchActive: { borderColor: colors.surfaceAlt, transform: [{ scale: 1.15 }] },
  tool: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  toolActive: { backgroundColor: colors.surfaceAlt },
  toolText: { fontSize: 17, fontFamily: fonts.bold, color: colors.ink },
  penToggle: { width: 36, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  penToggleOn: { backgroundColor: colors.ink },
  penToggleText: { fontSize: 16 },
});
