import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';

import { Button, MathLine } from '@/components/ui';
import type { AreaModelSpec, CompleteSquareSpec, DiffSquaresSpec } from '@/content/types';
import { colors, fonts } from '@/theme';

import { Slider, TapArea, WidgetCaption, WidgetFrame, useLayoutWidth, useReportSolved, useTween, type WidgetProps } from './common';

/** Piece colours shared by the algebra widgets: the same colour always means the same kind of piece. */
export const PIECE = { sq: '#FF7A2F', rect: '#7B5CFA', sq2: '#12A594', corner: '#F5A524' } as const;

const VB_W = 340;

type P = { x: number; y: number };

/** Corners of a w×h rectangle centred at c and turned by `deg` degrees. */
function rotatedRect(c: P, w: number, h: number, deg: number): P[] {
  const r = (deg * Math.PI) / 180;
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  return [
    [-w / 2, -h / 2],
    [w / 2, -h / 2],
    [w / 2, h / 2],
    [-w / 2, h / 2],
  ].map(([dx, dy]) => ({ x: c.x + dx * cos - dy * sin, y: c.y + dx * sin + dy * cos }));
}

const pts = (ps: P[]) => ps.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

function SideLabel({ x, y, children, opacity = 1, anchor = 'middle', color = colors.ink }: { x: number; y: number; children: string; opacity?: number; anchor?: 'start' | 'middle' | 'end'; color?: string }) {
  if (opacity <= 0.02) return null;
  return (
    <SvgText fontFamily={fonts.heavy} x={x} y={y} fontSize={15} fontStyle="italic" fill={color} opacity={opacity} textAnchor={anchor}>
      {children}
    </SvgText>
  );
}

/** Light unit grid inside a rectangle, so areas can be counted. */
function UnitGrid({ x, y, w, h, s, color }: { x: number; y: number; w: number; h: number; s: number; color: string }) {
  if (s < 9) return null;
  const lines: ReactNode[] = [];
  for (let i = 1; i < w; i++) lines.push(<Line key={`v${i}`} x1={x + i * s} x2={x + i * s} y1={y} y2={y + h * s} stroke={color} strokeOpacity={0.28} strokeWidth={1} />);
  for (let j = 1; j < h; j++) lines.push(<Line key={`h${j}`} y1={y + j * s} y2={y + j * s} x1={x} x2={x + w * s} stroke={color} strokeOpacity={0.28} strokeWidth={1} />);
  return <G>{lines}</G>;
}

/* ───────────── a(b + c) and (a + b)² ───────────── */

type Piece = { id: string; x: number; y: number; w: number; h: number; color: string; label: string; formula: string };

export function AreaModel({ spec, accent, locked }: WidgetProps<AreaModelSpec>) {
  const [width, onLayout] = useLayoutWidth();
  const max = spec.max ?? 6;
  const square = spec.mode === 'square';
  const [vals, setVals] = useState(spec.values);
  const [picked, setPicked] = useState<string | null>(null);
  const [a, b, c = 1] = vals;
  const set = (i: number) => (v: number) => setVals((old) => old.map((o, j) => (j === i ? v : o)));

  const pieces: Piece[] = square
    ? [
        { id: 'a2', x: 0, y: 0, w: a, h: a, color: PIECE.sq, label: 'a²', formula: `a² = ${a}² = ${a * a}` },
        { id: 'ab1', x: a, y: 0, w: b, h: a, color: PIECE.rect, label: 'ab', formula: `ab = ${a} · ${b} = ${a * b}` },
        { id: 'ab2', x: 0, y: a, w: a, h: b, color: PIECE.rect, label: 'ab', formula: `ab = ${a} · ${b} = ${a * b}` },
        { id: 'b2', x: a, y: a, w: b, h: b, color: PIECE.sq2, label: 'b²', formula: `b² = ${b}² = ${b * b}` },
      ]
    : [
        { id: 'ab', x: 0, y: 0, w: b, h: a, color: PIECE.sq, label: 'ab', formula: `ab = ${a} · ${b} = ${a * b}` },
        { id: 'ac', x: b, y: 0, w: c, h: a, color: PIECE.rect, label: 'ac', formula: `ac = ${a} · ${c} = ${a * c}` },
      ];

  const W = square ? a + b : b + c;
  const H = square ? a + b : a;
  const left = 28;
  const top = 24;
  const s = Math.min((VB_W - left - 10) / W, 250 / H);
  const vbH = top + H * s + 10;
  const ox = left + (VB_W - left - 10 - W * s) / 2;
  const oy = top;
  const pickedPiece = pieces.find((p) => p.id === picked);

  const onTap = (tx: number, ty: number) => {
    const k = VB_W / width;
    const vx = (tx * k - ox) / s;
    const vy = (ty * k - oy) / s;
    const hit = pieces.find((p) => vx >= p.x && vx <= p.x + p.w && vy >= p.y && vy <= p.y + p.h);
    setPicked(hit && hit.id !== picked ? hit.id : null);
  };

  const topLabels: [string, number, number][] = square ? [['a', 0, a], ['b', a, a + b]] : [['b', 0, b], ['c', b, b + c]];
  const leftLabels: [string, number, number][] = square ? [['a', 0, a], ['b', a, a + b]] : [['a', 0, a]];

  return (
    <WidgetFrame accent={accent}>
      <View onLayout={onLayout}>
        <TapArea onTap={onTap} enabled={!locked} testID="area-model">
          <Svg width={width} height={(vbH * width) / VB_W} viewBox={`0 0 ${VB_W} ${vbH}`}>
            {pieces.map((p) => {
              const dim = pickedPiece && pickedPiece.id !== p.id;
              const on = pickedPiece?.id === p.id;
              const px = ox + p.x * s;
              const py = oy + p.y * s;
              const fs = Math.max(12, Math.min(24, Math.min(p.w, p.h) * s * 0.34));
              return (
                <G key={p.id} opacity={dim ? 0.35 : 1}>
                  <Rect x={px} y={py} width={p.w * s} height={p.h * s} fill={p.color} fillOpacity={on ? 0.42 : 0.18} stroke={p.color} strokeWidth={on ? 4 : 2.5} />
                  <UnitGrid x={px} y={py} w={p.w} h={p.h} s={s} color={p.color} />
                  <SvgText fontFamily={fonts.black} x={px + (p.w * s) / 2} y={py + (p.h * s) / 2 + fs * 0.35} fontSize={fs} fontStyle="italic" fill={p.color} textAnchor="middle">
                    {p.label}
                  </SvgText>
                </G>
              );
            })}
            {topLabels.map(([t, x0, x1]) => (
              <SideLabel key={`t${t}${x0}`} x={ox + ((x0 + x1) / 2) * s} y={oy - 8}>
                {t}
              </SideLabel>
            ))}
            {leftLabels.map(([t, y0, y1]) => (
              <SideLabel key={`l${t}${y0}`} x={ox - 10} y={oy + ((y0 + y1) / 2) * s + 5} anchor="end">
                {t}
              </SideLabel>
            ))}
          </Svg>
        </TapArea>
      </View>
      <WidgetCaption color={pickedPiece ? pickedPiece.color : colors.muted}>
        {pickedPiece ? `Площадь: ${pickedPiece.formula}` : 'Нажми на кусок — покажу его площадь'}
      </WidgetCaption>
      <MathLine text={square ? '(a + b)² = a² + 2ab + b²' : 'a(b + c) = ab + ac'} size={24} />
      {square ? (
        <Text style={styles.numbers}>
          ({a} + {b})² = <Text style={{ color: PIECE.sq }}>{a * a}</Text> + <Text style={{ color: PIECE.rect }}>{2 * a * b}</Text> +{' '}
          <Text style={{ color: PIECE.sq2 }}>{b * b}</Text> = {(a + b) * (a + b)}
        </Text>
      ) : (
        <Text style={styles.numbers}>
          {a} · ({b} + {c}) = <Text style={{ color: PIECE.sq }}>{a * b}</Text> + <Text style={{ color: PIECE.rect }}>{a * c}</Text> = {a * (b + c)}
        </Text>
      )}
      <Slider label="a" value={a} min={1} max={max} onChange={set(0)} accent={accent} disabled={locked} />
      <Slider label="b" value={b} min={1} max={max} onChange={set(1)} accent={accent} disabled={locked} />
      {!square ? <Slider label="c" value={c} min={1} max={max} onChange={set(2)} accent={accent} disabled={locked} /> : null}
    </WidgetFrame>
  );
}

/* ───────────── a² − b² = (a + b)(a − b) ───────────── */

export function DiffSquares({ spec, accent, onSolvedChange, locked }: WidgetProps<DiffSquaresSpec>) {
  const [width, onLayout] = useLayoutWidth();
  const [a, setA] = useState(spec.a);
  const [b, setB] = useState(spec.b);
  const [moved, setMoved] = useState(false);
  const t = useTween(moved ? 1 : 0, 700);
  const solved = spec.goal === 'rearrange' && moved;
  useReportSolved(solved, onSolvedChange);

  const left = 44;
  const top = 26;
  const bottom = 30;
  const s = Math.min((VB_W - left - 12) / (a + b), 210 / a);
  const vbH = top + a * s + bottom;
  const ox = left;
  const oy = top;
  const X = (u: number) => ox + u * s;
  const Y = (v: number) => oy + v * s;

  // The strip above the cut swings round to the right of the big piece.
  const c0 = { x: X((a - b) / 2), y: Y(b / 2) };
  const c1 = { x: X(a + b / 2), y: Y(b + (a - b) / 2) };
  const center = { x: c0.x + (c1.x - c0.x) * t, y: c0.y + (c1.y - c0.y) * t - Math.sin(Math.PI * t) * 18 };
  const strip = rotatedRect(center, (a - b) * s, b * s, 90 * t);

  const changeA = (v: number) => {
    setA(v);
    if (b >= v) setB(v - 1);
  };

  return (
    <WidgetFrame accent={accent} solved={solved}>
      <View onLayout={onLayout}>
        <TapArea onTap={() => !locked && setMoved((m) => !m)} enabled={!locked} testID="diff-squares">
          <Svg width={width} height={(vbH * width) / VB_W} viewBox={`0 0 ${VB_W} ${vbH}`}>
            {/* the cut-out corner b × b */}
            <Rect x={X(a - b)} y={Y(0)} width={b * s} height={b * s} fill={colors.surface} stroke={colors.muted} strokeWidth={2} strokeDasharray="6 5" opacity={1 - t * 0.85} />
            <SvgText fontFamily={fonts.black} x={X(a - b / 2)} y={Y(b / 2) + 7} fontSize={Math.min(20, b * s * 0.4)} fontStyle="italic" fill={colors.muted} textAnchor="middle" opacity={1 - t}>
              b²
            </SvgText>
            {/* the piece that stays: a × (a − b) */}
            <Rect x={X(0)} y={Y(b)} width={a * s} height={(a - b) * s} fill={PIECE.sq} fillOpacity={0.2} stroke={PIECE.sq} strokeWidth={2.5} />
            <UnitGrid x={X(0)} y={Y(b)} w={a} h={a - b} s={s} color={PIECE.sq} />
            {/* the moving strip: (a − b) × b */}
            <Polygon points={pts(strip)} fill={PIECE.rect} fillOpacity={0.28} stroke={PIECE.rect} strokeWidth={2.5} strokeLinejoin="round" />
            {/* labels before … */}
            <SideLabel x={X(a / 2)} y={Y(a) + 22} opacity={1 - t}>
              a
            </SideLabel>
            <SideLabel x={X(0) - 10} y={Y(a / 2) + 5} anchor="end" opacity={1 - t}>
              a
            </SideLabel>
            <SideLabel x={X(a - b / 2)} y={Y(0) - 8} opacity={1 - t} color={colors.muted}>
              b
            </SideLabel>
            {/* … and after the move */}
            <SideLabel x={X((a + b) / 2)} y={Y(a) + 22} opacity={t} color={accent.dark}>
              a + b
            </SideLabel>
            <SideLabel x={X(0) - 8} y={Y(b + (a - b) / 2) + 5} anchor="end" opacity={t} color={accent.dark}>
              a − b
            </SideLabel>
          </Svg>
        </TapArea>
      </View>
      <Text style={styles.numbers}>
        a² − b² = {a * a} − {b * b} = {a * a - b * b}
      </Text>
      {t > 0.98 ? (
        <Text style={[styles.numbers, { color: colors.success }]}>
          (a + b)(a − b) = {a + b} · {a - b} = {(a + b) * (a - b)}
        </Text>
      ) : (
        <WidgetCaption color={colors.muted}>Из квадрата a × a вырезали уголок b × b. Переложи верхнюю полоску — что получится?</WidgetCaption>
      )}
      {!locked ? (
        <View style={styles.actions}>
          {moved ? (
            <Button compact variant="ghost" title="↺ Вернуть полоску" onPress={() => setMoved(false)} />
          ) : (
            <Button compact color={accent.main} edgeColor={accent.dark} title="✂️ Переложить полоску" onPress={() => setMoved(true)} testID="diff-move" />
          )}
        </View>
      ) : null}
      <Slider label="a" value={a} min={3} max={9} onChange={changeA} accent={accent} disabled={locked} />
      <Slider label="b" value={b} min={1} max={a - 1} onChange={setB} accent={accent} disabled={locked} />
    </WidgetFrame>
  );
}

/* ───────────── x² + bx = c, the way al-Khwarizmi did it ───────────── */

export function CompleteSquare({ spec, accent, onSolvedChange, locked }: WidgetProps<CompleteSquareSpec>) {
  const [width, onLayout] = useLayoutWidth();
  const [stage, setStage] = useState(0);
  const h = spec.b / 2;
  const side = Math.round(Math.sqrt(spec.c + h * h));
  const x = side - h;
  const move = useTween(stage >= 1 ? 1 : 0, 700);
  const corner = useTween(stage >= 2 ? 1 : 0, 450);
  const root = useTween(stage >= 3 ? 1 : 0, 450);
  const solved = spec.goal === 'solve' && stage >= 3;
  useReportSolved(solved, onSolvedChange);

  const left = 30;
  const top = 26;
  const bottom = 32;
  const maxW = x + 2 * h;
  const maxH = x + h;
  const s = Math.min((VB_W - left - 12) / maxW, 220 / maxH);
  const vbH = top + maxH * s + bottom;
  const X = (u: number) => left + u * s;
  const Y = (v: number) => top + v * s;

  // Second half of the strip: from the far right of the strip to under the square, turned by 90°.
  const c0 = { x: X(x + 1.5 * h), y: Y(x / 2) };
  const c1 = { x: X(x / 2), y: Y(x + h / 2) };
  const mc = { x: c0.x + (c1.x - c0.x) * move, y: c0.y + (c1.y - c0.y) * move + Math.sin(Math.PI * move) * 22 };
  const half2 = rotatedRect(mc, h * s, x * s, 90 * move);
  const fsHalf = Math.max(12, Math.min(20, Math.min(h, x) * s * 0.42));

  const eq: string[][] = [
    [`x² + ${spec.b}x = ${spec.c}`],
    [`x² + ${h}x + ${h}x = ${spec.c}`],
    [`x² + ${spec.b}x + ${h * h} = ${spec.c} + ${h * h}`, `(x + ${h})² = ${side * side}`],
    [`x + ${h} = ${side}`, `x = ${x}`],
  ];
  const say = [
    `Квадрат x² и полоска ${spec.b}x вместе имеют площадь ${spec.c}. Разрежь полоску пополам.`,
    `Половинки приложены к двум сторонам квадрата. Получился почти квадрат — не хватает уголка.`,
    `Уголок ${h} × ${h} = ${h * h}. Фигура выросла на ${h * h} — значит, и правая часть тоже: ${spec.c} + ${h * h} = ${side * side}.`,
    `Квадрат площадью ${side * side} имеет сторону ${side}. Значит, x + ${h} = ${side}, и x = ${x}.`,
  ];
  const next = [`✂️ Разрезать ${spec.b}x пополам`, '➕ Достроить уголок', '√ Найти сторону'];

  return (
    <WidgetFrame accent={accent} solved={solved}>
      <View onLayout={onLayout}>
        <Svg width={width} height={(vbH * width) / VB_W} viewBox={`0 0 ${VB_W} ${vbH}`} testID="complete-square">
          {/* x² */}
          <Rect x={X(0)} y={Y(0)} width={x * s} height={x * s} fill={PIECE.sq} fillOpacity={0.22} stroke={PIECE.sq} strokeWidth={2.5} />
          <SvgText fontFamily={fonts.black} x={X(x / 2)} y={Y(x / 2) + 7} fontSize={Math.max(13, Math.min(22, x * s * 0.36))} fontStyle="italic" fill={PIECE.sq} textAnchor="middle">
            x²
          </SvgText>
          {/* the missing corner */}
          <Rect
            x={X(x)}
            y={Y(x)}
            width={h * s}
            height={h * s}
            fill={PIECE.corner}
            fillOpacity={0.3 * corner}
            stroke={corner > 0.5 ? PIECE.corner : colors.muted}
            strokeWidth={2.5}
            strokeDasharray={corner > 0.5 ? undefined : '6 5'}
            opacity={Math.max(move, corner)}
          />
          <SvgText fontFamily={fonts.black} x={X(x + h / 2)} y={Y(x + h / 2) + 7} fontSize={20} fill={corner > 0.5 ? PIECE.corner : colors.muted} textAnchor="middle" opacity={move}>
            {corner > 0.5 ? String(h * h) : '?'}
          </SvgText>
          {/* first half stays to the right of the square */}
          <Rect x={X(x)} y={Y(0)} width={h * s} height={x * s} fill={PIECE.rect} fillOpacity={0.22} stroke={PIECE.rect} strokeWidth={2.5} />
          {/* second half moves */}
          <Polygon points={pts(half2)} fill={PIECE.rect} fillOpacity={0.22} stroke={PIECE.rect} strokeWidth={2.5} strokeLinejoin="round" />
          {/* where to cut */}
          <Line x1={X(x + h)} x2={X(x + h)} y1={Y(0) - 6} y2={Y(x) + 6} stroke={accent.dark} strokeWidth={2} strokeDasharray="5 4" opacity={stage === 0 ? 1 - move : 0} />
          {/* strip labels */}
          <SvgText fontFamily={fonts.black} x={X(x + h)} y={Y(x / 2) + 7} fontSize={Math.max(13, Math.min(22, x * s * 0.4))} fontStyle="italic" fill={PIECE.rect} textAnchor="middle" opacity={1 - move}>
            {`${spec.b}x`}
          </SvgText>
          <SvgText fontFamily={fonts.black} x={X(x + h / 2)} y={Y(x / 2) + fsHalf * 0.35} fontSize={fsHalf} fontStyle="italic" fill={PIECE.rect} textAnchor="middle" opacity={move}>
            {`${h}x`}
          </SvgText>
          <SvgText fontFamily={fonts.black} x={mc.x} y={mc.y + fsHalf * 0.35} fontSize={fsHalf} fontStyle="italic" fill={PIECE.rect} textAnchor="middle" opacity={move}>
            {`${h}x`}
          </SvgText>
          {/* side labels */}
          <SideLabel x={X(x / 2)} y={Y(0) - 8}>
            x
          </SideLabel>
          <SideLabel x={X(x + h)} y={Y(0) - 8} opacity={1 - move}>
            {String(spec.b)}
          </SideLabel>
          <SideLabel x={X(x + h / 2)} y={Y(0) - 8} opacity={move}>
            {String(h)}
          </SideLabel>
          <SideLabel x={X(0) - 9} y={Y(x / 2) + 5} anchor="end">
            x
          </SideLabel>
          <SideLabel x={X(0) - 9} y={Y(x + h / 2) + 5} anchor="end" opacity={move}>
            {String(h)}
          </SideLabel>
          {/* the finished square */}
          <Rect x={X(0)} y={Y(0)} width={side * s} height={side * s} fill="none" stroke={colors.success} strokeWidth={4} opacity={root} />
          <SideLabel x={X(side / 2)} y={Y(side) + 24} opacity={root} color={colors.success}>
            {`x + ${h} = ${side}`}
          </SideLabel>
        </Svg>
      </View>
      <View style={styles.eqBox}>
        {eq[stage].map((line) => (
          <MathLine key={line} text={line} size={24} color={stage === 3 ? colors.success : colors.ink} />
        ))}
      </View>
      <WidgetCaption>{say[stage]}</WidgetCaption>
      {!locked ? (
        <View style={styles.actions}>
          {stage < 3 ? (
            <Button compact color={accent.main} edgeColor={accent.dark} title={next[stage]} onPress={() => setStage(stage + 1)} testID="complete-next" />
          ) : null}
          {stage > 0 ? <Button compact variant="ghost" title="↺ Заново" onPress={() => setStage(0)} /> : null}
        </View>
      ) : null}
    </WidgetFrame>
  );
}

const styles = StyleSheet.create({
  numbers: { fontFamily: fonts.black, fontSize: 20, textAlign: 'center', color: colors.ink },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  eqBox: { alignItems: 'center', gap: 4 },
});
