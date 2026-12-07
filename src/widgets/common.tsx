import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import {
  GestureDetector,
  GestureStateManager,
  usePanGesture,
  useTapGesture,
  type PanGestureActiveEvent,
  type PanGestureEvent,
  type TapGestureActiveEvent,
} from 'react-native-gesture-handler';

import { useLatest } from '@/hooks/useLatest';
import type { Accent } from '@/theme';
import { colors, fonts, radius } from '@/theme';

export type WidgetProps<S> = {
  spec: S;
  accent: Accent;
  /** Reports whether the widget's goal (if any) is currently met. */
  onSolvedChange?: (solved: boolean) => void;
  /** After the answer is checked the widget is frozen. */
  locked?: boolean;
};

/** Measures the width of a view; widgets scale their SVG to it. */
export function useLayoutWidth(initial = 320): [number, (e: LayoutChangeEvent) => void] {
  const [w, setW] = useState(initial);
  return [w, (e) => setW(Math.round(e.nativeEvent.layout.width))];
}

/** Calls onSolvedChange only when the value actually changes. */
export function useReportSolved(solved: boolean, onSolvedChange?: (s: boolean) => void) {
  const cb = useLatest(onSolvedChange);
  useEffect(() => {
    cb.current?.(solved);
  }, [solved, cb]);
}

/** Smoothly follows `target` (ease-out), for tilting scales, rolling circles... */
export function useTween(target: number, duration = 380): number {
  const [value, setValue] = useState(target);
  const from = useRef(target);
  const current = useRef(target);
  useEffect(() => {
    from.current = current.current;
    const start = Date.now();
    let id: number;
    const tick = () => {
      const t = Math.min(1, (Date.now() - start) / duration);
      const e = 1 - Math.pow(1 - t, 3);
      current.current = from.current + (target - from.current) * e;
      setValue(current.current);
      if (t < 1) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [target, duration]);
  return value;
}

/* ───────────── Frame ───────────── */

export function WidgetFrame({
  children,
  accent,
  solved,
  style,
  footer,
}: {
  children: ReactNode;
  accent: Accent;
  solved?: boolean;
  style?: StyleProp<ViewStyle>;
  footer?: ReactNode;
}) {
  return (
    <View
      style={[
        styles.frame,
        { borderColor: solved ? colors.success : accent.soft, backgroundColor: solved ? '#F4FBF7' : colors.white },
        style,
      ]}
    >
      {children}
      {footer}
    </View>
  );
}

export function WidgetCaption({ children, color = colors.inkSoft }: { children: ReactNode; color?: string }) {
  return <Text style={[styles.caption, { color }]}>{children}</Text>;
}

/* ───────────── Slider ───────────── */

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  accent,
  format = (v) => String(v).replace('.', ',').replace('-', '−'),
  disabled,
  testID,
}: {
  label?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  accent: Accent;
  format?: (v: number) => string;
  disabled?: boolean;
  testID?: string;
}) {
  const [width, onLayout] = useLayoutWidth(240);
  const THUMB = 28;
  const ref = useLatest({ width, min, max, step, onChange, value });

  const setFromX = (x: number) => {
    const { width: w, min: lo, max: hi, step: st, onChange: change, value: v } = ref.current;
    const usable = Math.max(1, w - THUMB);
    const t = Math.max(0, Math.min(1, (x - THUMB / 2) / usable));
    const raw = lo + t * (hi - lo);
    const snapped = Math.round(raw / st) * st;
    const next = Math.max(lo, Math.min(hi, Number(snapped.toFixed(6))));
    if (next !== v) {
      ref.current.value = next;
      change(next);
    }
  };

  const config = useMemo(
    () => ({
      disableReanimated: true,
      manualActivation: true,
      enabled: !disabled,
      onBegin: (e: PanGestureEvent) => GestureStateManager.activate(e.handlerTag),
      onActivate: (e: PanGestureActiveEvent) => setFromX(e.x),
      onUpdate: (e: PanGestureActiveEvent) => setFromX(e.x),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [disabled],
  );
  const pan = usePanGesture(config);

  const t = (value - min) / (max - min || 1);
  const left = t * (width - THUMB);

  return (
    <View style={styles.sliderRow}>
      {label ? (
        <View style={styles.sliderLabelBox}>
          <Text style={[styles.sliderLabel, { color: accent.dark }]}>{label}</Text>
          <Text style={styles.sliderValue}>{format(value)}</Text>
        </View>
      ) : null}
      <GestureDetector gesture={pan}>
        <View style={styles.sliderTouch} onLayout={onLayout} testID={testID} accessibilityRole="adjustable" accessibilityValue={{ min, max, now: value }}>
          <View style={styles.sliderTrack}>
            <View style={[styles.sliderFill, { width: left + THUMB / 2, backgroundColor: accent.main }]} />
          </View>
          <View style={[styles.sliderThumb, { left, borderColor: accent.main }, disabled && { opacity: 0.5 }]} />
        </View>
      </GestureDetector>
    </View>
  );
}

/* ───────────── SVG interaction helpers ───────────── */

/** Tap anywhere on a child view; coordinates are relative to it. */
export function TapArea({
  onTap,
  children,
  enabled = true,
  style,
  testID,
}: {
  onTap: (x: number, y: number) => void;
  children: ReactNode;
  enabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const onTapRef = useLatest(onTap);
  const config = useMemo(
    () => ({
      disableReanimated: true,
      enabled,
      maxDistance: 12,
      onActivate: (e: TapGestureActiveEvent) => onTapRef.current(e.x, e.y),
    }),
    [enabled, onTapRef],
  );
  const tap = useTapGesture(config);
  return (
    <GestureDetector gesture={tap} touchAction="pan-y">
      <View style={style} testID={testID}>
        {children}
      </View>
    </GestureDetector>
  );
}

export type Handle = { id: string; x: number; y: number };

/**
 * Drag handles inside an SVG. Touches near a handle start a drag; other touches fail,
 * so the lesson keeps scrolling. Coordinates are in view points.
 */
export function DragArea({
  handles,
  onDrag,
  onEnd,
  children,
  enabled = true,
  radius: hitRadius = 34,
  style,
  testID,
}: {
  handles: Handle[];
  onDrag: (id: string, x: number, y: number) => void;
  onEnd?: (id: string) => void;
  children: ReactNode;
  enabled?: boolean;
  radius?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const ref = useLatest({ handles, onDrag, onEnd, hitRadius });
  const active = useRef<{ id: string; dx: number; dy: number } | null>(null);

  const config = useMemo(
    () => ({
      disableReanimated: true,
      manualActivation: true,
      enabled,
      onBegin: (e: PanGestureEvent) => {
        let best: Handle | null = null;
        let bestD = ref.current.hitRadius;
        for (const h of ref.current.handles) {
          const d = Math.hypot(h.x - e.x, h.y - e.y);
          if (d < bestD) {
            best = h;
            bestD = d;
          }
        }
        if (best) {
          active.current = { id: best.id, dx: best.x - e.x, dy: best.y - e.y };
          GestureStateManager.activate(e.handlerTag);
        } else {
          GestureStateManager.fail(e.handlerTag);
        }
      },
      onUpdate: (e: PanGestureActiveEvent) => {
        const a = active.current;
        if (a) ref.current.onDrag(a.id, e.x + a.dx, e.y + a.dy);
      },
      onFinalize: () => {
        const a = active.current;
        active.current = null;
        if (a) ref.current.onEnd?.(a.id);
      },
    }),
    [enabled, ref],
  );
  const pan = usePanGesture(config);
  return (
    <GestureDetector gesture={pan} touchAction="pan-y">
      <View style={style} testID={testID}>
        {children}
      </View>
    </GestureDetector>
  );
}

export const fmt = (v: number, digits = 2) =>
  String(Number(v.toFixed(digits))).replace('.', ',').replace('-', '−');

const styles = StyleSheet.create({
  frame: {
    borderWidth: 2,
    borderRadius: radius.lg,
    padding: 14,
    gap: 12,
  },
  caption: { fontFamily: fonts.bold, fontSize: 15, textAlign: 'center', lineHeight: 21 },
  sliderRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sliderLabelBox: { flexDirection: 'row', alignItems: 'baseline', gap: 4, minWidth: 64 },
  sliderLabel: { fontFamily: fonts.black, fontSize: 18, fontStyle: 'italic' },
  sliderValue: { fontFamily: fonts.heavy, fontSize: 17, color: colors.ink },
  sliderTouch: { flex: 1, height: 44, justifyContent: 'center' },
  sliderTrack: { height: 8, borderRadius: 4, backgroundColor: colors.surfaceAlt, overflow: 'hidden', marginHorizontal: 2 },
  sliderFill: { height: 8 },
  sliderThumb: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.white,
    borderWidth: 4,
  },
});
