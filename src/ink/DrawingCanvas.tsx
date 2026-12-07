import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import {
  GestureDetector,
  GestureStateManager,
  PointerType,
  usePanGesture,
  type PanGestureActiveEvent,
  type PanGestureEvent,
} from 'react-native-gesture-handler';
import Svg, { Path } from 'react-native-svg';

import { useLatest } from '@/hooks/useLatest';

import { hitsStroke, strokeToPath } from './geometry';
import type { InkPoint, InkStroke, InkTool } from './types';

export type DrawingCanvasProps = {
  strokes: InkStroke[];
  onChange: (strokes: InkStroke[]) => void;
  /** Called after each finished stroke / erase with the new list. */
  onStrokeEnd?: (strokes: InkStroke[]) => void;
  tool?: InkTool;
  color?: string;
  /** Base pen width in points. */
  size?: number;
  /**
   * Palm rejection: only a stylus (or mouse) draws. Finger touches fail the gesture,
   * so a parent ScrollView keeps scrolling under the finger.
   */
  penOnly?: boolean;
  enabled?: boolean;
  /** Fired on the first stylus contact (used to auto-enable palm rejection). */
  onStylus?: () => void;
  /** True while a stroke is being drawn (parents can lock scrolling). */
  onDrawingChange?: (drawing: boolean) => void;
  style?: StyleProp<ViewStyle>;
  /** Rendered under the ink (grid, guides...). */
  background?: ReactNode;
  testID?: string;
};

const StrokeShape = memo(function StrokeShape({ stroke }: { stroke: InkStroke }) {
  const d = useMemo(() => strokeToPath(stroke), [stroke]);
  return <Path d={d} fill={stroke.color} fillOpacity={stroke.opacity} />;
});

let nextId = 1;

export function DrawingCanvas({
  strokes,
  onChange,
  onStrokeEnd,
  tool = 'pen',
  color = '#151A2D',
  size = 3.5,
  penOnly = false,
  enabled = true,
  onStylus,
  onDrawingChange,
  style,
  background,
  testID,
}: DrawingCanvasProps) {
  // Everything the gesture callbacks read lives in refs, so the gesture config can stay stable.
  const propsRef = useLatest({ strokes, onChange, onStrokeEnd, tool, color, size, penOnly, onStylus, onDrawingChange });

  const live = useRef<InkStroke | null>(null);
  const isPen = useRef(false);
  // Snapshot of the stroke being drawn; points are copied once per animation frame.
  const [liveStroke, setLiveStroke] = useState<InkStroke | null>(null);
  const raf = useRef<number | null>(null);

  const repaint = () => {
    if (raf.current != null) return;
    raf.current = requestAnimationFrame(() => {
      raf.current = null;
      const s = live.current;
      setLiveStroke(s ? { ...s, points: s.points.slice() } : null);
    });
  };
  useEffect(() => () => {
    if (raf.current != null) cancelAnimationFrame(raf.current);
  }, []);

  const pressureOf = (e: PanGestureEvent) => {
    const p = isPen.current ? e.stylusData?.pressure : undefined;
    // Pens report light handwriting as 0.1–0.3; √p keeps it legible while a hard press still thickens.
    return p && p > 0 ? Math.sqrt(Math.min(1, p)) : 0.5;
  };

  const eraseAt = (x: number, y: number) => {
    const { strokes: current, onChange: change } = propsRef.current;
    const kept = current.filter((s) => !hitsStroke(s, x, y, 10));
    if (kept.length !== current.length) {
      propsRef.current.strokes = kept;
      change(kept);
    }
  };

  const addPoint = (e: PanGestureEvent) => {
    if (propsRef.current.tool === 'eraser') {
      eraseAt(e.x, e.y);
      return;
    }
    const s = live.current;
    if (!s) return;
    const pt: InkPoint = [e.x, e.y, pressureOf(e)];
    const last = s.points[s.points.length - 1];
    if (last && Math.abs(last[0] - pt[0]) < 0.4 && Math.abs(last[1] - pt[1]) < 0.4) return;
    s.points.push(pt);
    repaint();
  };

  const config = useMemo(
    () => ({
      disableReanimated: true,
      manualActivation: true,
      enabled,
      shouldCancelWhenOutside: false,
      // Decide in onBegin (handler is BEGAN): the pen draws; a finger draws only if allowed.
      onBegin: (e: PanGestureEvent) => {
        const pen = e.pointerType === PointerType.STYLUS;
        if (pen) propsRef.current.onStylus?.();
        const finger = e.pointerType === PointerType.TOUCH;
        if ((finger && propsRef.current.penOnly) || e.numberOfPointers > 1) {
          GestureStateManager.fail(e.handlerTag);
          return;
        }
        isPen.current = pen;
        GestureStateManager.activate(e.handlerTag);
      },
      onActivate: (e: PanGestureActiveEvent) => {
        propsRef.current.onDrawingChange?.(true);
        const { tool: t, color: c, size: sz } = propsRef.current;
        if (t === 'eraser') {
          eraseAt(e.x, e.y);
          return;
        }
        const highlighter = t === 'highlighter';
        live.current = {
          id: nextId++,
          points: [[e.x, e.y, pressureOf(e)]],
          color: c,
          size: highlighter ? sz * 5 : sz,
          opacity: highlighter ? 0.3 : 1,
          pen: isPen.current,
        };
        repaint();
      },
      onUpdate: addPoint,
      onDeactivate: () => {
        const s = live.current;
        live.current = null;
        propsRef.current.onDrawingChange?.(false);
        const { strokes: current, onChange: change, onStrokeEnd: end } = propsRef.current;
        if (s) {
          const next = [...current, s];
          propsRef.current.strokes = next;
          change(next);
          end?.(next);
        } else {
          end?.(current);
        }
        // Drop the live copy in the same render that commits the stroke (no double-drawn frame).
        if (raf.current != null) cancelAnimationFrame(raf.current);
        raf.current = null;
        setLiveStroke(null);
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [enabled],
  );

  const pan = usePanGesture(config);

  return (
    <GestureDetector gesture={pan}>
      <View style={[styles.canvas, style]} pointerEvents={enabled ? 'auto' : 'none'} testID={testID}>
        {background}
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
          {strokes.map((s) => (
            <StrokeShape key={s.id} stroke={s} />
          ))}
          {liveStroke && liveStroke.points.length > 0 ? (
            <Path d={strokeToPath(liveStroke, false)} fill={liveStroke.color} fillOpacity={liveStroke.opacity} />
          ) : null}
        </Svg>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  canvas: { overflow: 'hidden' },
});
