import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';

import { MathLine } from '@/components/ui';
import type { FractionAddSpec, FractionMultiplySpec } from '@/content/types';
import { gcd } from '@/lesson/answers';
import { colors } from '@/theme';

import { PIECE } from './Algebra';
import { Slider, WidgetCaption, WidgetFrame, useLayoutWidth, useReportSolved, type WidgetProps } from './common';

const BAR_H = 44;

const reduced = (n: number, d: number) => {
  const g = gcd(n, d) || 1;
  return [n / g, d / g] as const;
};

/** "6/12 = 1/2", or just "5/12" when it does not reduce. */
const withReduced = (n: number, d: number) => {
  const [rn, rd] = reduced(n, d);
  if (rd === 1) return `${n}/${d} = ${rn}`;
  return rn === n ? `${n}/${d}` : `${n}/${d} = ${rn}/${rd}`;
};

/* ───────────── Adding with unlike denominators ───────────── */

function CutBar({
  width,
  value,
  pieces,
  fill,
  stroke,
  aligned,
}: {
  width: number;
  value: number;
  pieces: number;
  fill: string;
  stroke: string;
  aligned: boolean;
}) {
  const inner = width - 4;
  const cell = inner / pieces;
  return (
    <Svg width={width} height={BAR_H}>
      <Rect x={2} y={2} width={inner} height={BAR_H - 4} rx={4} fill={colors.white} stroke={colors.ink} strokeWidth={2} />
      {value > 0 ? <Rect x={2} y={2} width={inner * Math.min(1, value)} height={BAR_H - 4} rx={4} fill={fill} opacity={aligned ? 1 : 0.75} /> : null}
      {Array.from({ length: pieces - 1 }, (_, i) => (
        <Line key={i} x1={2 + cell * (i + 1)} x2={2 + cell * (i + 1)} y1={2} y2={BAR_H - 2} stroke={stroke} strokeWidth={1.5} opacity={0.8} />
      ))}
      <Rect x={2} y={2} width={inner} height={BAR_H - 4} rx={4} fill="none" stroke={colors.ink} strokeWidth={2} />
    </Svg>
  );
}

export function FractionAdd({ spec, accent, onSolvedChange, locked }: WidgetProps<FractionAddSpec>) {
  const [width, onLayout] = useLayoutWidth();
  const max = spec.max ?? 24;
  const [an, ad] = spec.a;
  const [bn, bd] = spec.b;
  const minus = spec.op === '−';
  const [pieces, setPieces] = useState(Math.max(ad, bd));
  const ka = (an * pieces) / ad;
  const kb = (bn * pieces) / bd;
  const aOk = Number.isInteger(ka);
  const bOk = Number.isInteger(kb);
  const common = aOk && bOk;
  const solved = spec.goal === 'common' && common;
  useReportSolved(solved, onSolvedChange);

  const barW = Math.max(150, width - 118);
  const resultValue = minus ? an / ad - bn / bd : an / ad + bn / bd;
  const k = minus ? ka - kb : ka + kb;
  const label = (n: number, d: number, kk: number, ok: boolean) => (ok && d !== pieces ? `${n}/${d} = ${kk}/${pieces}` : `${n}/${d}`);

  return (
    <WidgetFrame accent={accent} solved={solved}>
      <View onLayout={onLayout} style={styles.rows}>
        <View style={styles.row}>
          <CutBar width={barW} value={an / ad} pieces={pieces} fill={PIECE.sq} stroke={colors.ink} aligned={aOk} />
          <MathLine text={label(an, ad, ka, aOk)} size={18} color={aOk ? colors.ink : colors.muted} style={styles.label} />
        </View>
        <View style={styles.row}>
          <CutBar width={barW} value={bn / bd} pieces={pieces} fill={PIECE.rect} stroke={colors.ink} aligned={bOk} />
          <MathLine text={label(bn, bd, kb, bOk)} size={18} color={bOk ? colors.ink : colors.muted} style={styles.label} />
        </View>
        <View style={styles.row}>
          <CutBar
            width={barW}
            value={common ? resultValue : 0}
            pieces={pieces}
            fill={common ? colors.success : colors.surface}
            stroke={colors.ink}
            aligned={common}
          />
          <MathLine
            text={common ? `${minus ? '−' : '+'} ${k}/${pieces}` : minus ? '− ?' : '+ ?'}
            size={18}
            color={common ? colors.success : colors.muted}
            style={styles.label}
          />
        </View>
      </View>
      <MathLine
        text={
          common
            ? `${an}/${ad} ${minus ? '−' : '+'} ${bn}/${bd} = ${ka}/${pieces} ${minus ? '−' : '+'} ${kb}/${pieces} = ${withReduced(k, pieces)}`
            : `${an}/${ad} ${minus ? '−' : '+'} ${bn}/${bd} = ?`
        }
        size={20}
        color={common ? colors.success : accent.dark}
      />
      <WidgetCaption>
        {common
          ? `${pieces} делится и на ${ad}, и на ${bd}: границы кусков совпали. Это общий знаменатель.`
          : !aOk && !bOk
            ? `Сейчас ${pieces} частей: ни одна дробь не ложится на границы. Режь иначе.`
            : `Сейчас ${pieces} частей: ${aOk ? `${an}/${ad}` : `${bn}/${bd}`} ложится ровно, а ${aOk ? `${bn}/${bd}` : `${an}/${ad}`} нет.`}
      </WidgetCaption>
      <Slider label="частей" value={pieces} min={2} max={max} onChange={setPieces} accent={accent} disabled={locked} testID="slider-pieces" />
    </WidgetFrame>
  );
}

/* ───────────── Multiplying: a part of a part ───────────── */

export function FractionMultiply({ spec, accent, locked }: WidgetProps<FractionMultiplySpec>) {
  const [width, onLayout] = useLayoutWidth();
  const [an, setAn] = useState(spec.a[0]);
  const [ad, setAd] = useState(spec.a[1]);
  const [bn, setBn] = useState(spec.b[0]);
  const [bd, setBd] = useState(spec.b[1]);
  const size = Math.min(260, width - 8);
  const cw = (size - 4) / ad;
  const ch = (size - 4) / bd;
  const sliders = spec.sliders !== false;

  const setDenA = (d: number) => {
    setAd(d);
    setAn((n) => Math.min(n, d));
  };
  const setDenB = (d: number) => {
    setBd(d);
    setBn((n) => Math.min(n, d));
  };

  const cells = [];
  for (let i = 0; i < ad; i++) {
    for (let j = 0; j < bd; j++) {
      const inA = i < an;
      const inB = j < bn;
      const fill = inA && inB ? accent.main : inA ? PIECE.rect : inB ? PIECE.sq2 : colors.white;
      const opacity = inA && inB ? 0.9 : inA || inB ? 0.22 : 1;
      cells.push(<Rect key={`${i}-${j}`} x={2 + i * cw} y={2 + (bd - 1 - j) * ch} width={cw} height={ch} fill={fill} opacity={opacity} />);
    }
  }
  const lines = [];
  for (let i = 1; i < ad; i++) lines.push(<Line key={`v${i}`} x1={2 + i * cw} x2={2 + i * cw} y1={2} y2={size - 2} stroke={colors.ink} strokeWidth={1} opacity={0.5} />);
  for (let j = 1; j < bd; j++) lines.push(<Line key={`h${j}`} x1={2} x2={size - 2} y1={2 + j * ch} y2={2 + j * ch} stroke={colors.ink} strokeWidth={1} opacity={0.5} />);

  return (
    <WidgetFrame accent={accent}>
      <View onLayout={onLayout} style={styles.center}>
        <Svg width={size} height={size} testID="fraction-multiply">
          {cells}
          {lines}
          <Rect x={2} y={2} width={size - 4} height={size - 4} fill="none" stroke={colors.ink} strokeWidth={2.5} />
        </Svg>
      </View>
      <MathLine text={`${an}/${ad} · ${bn}/${bd} = ${an * bn}/${ad * bd}${reduced(an * bn, ad * bd)[0] !== an * bn ? ` = ${reduced(an * bn, ad * bd).join('/')}` : ''}`} size={22} color={accent.dark} />
      <WidgetCaption>
        {`Квадрат разрезан на ${ad} · ${bd} = ${ad * bd} клеток. Тёмных — ${an} · ${bn} = ${an * bn}: это ${an}/${ad} от ${bn}/${bd}.`}
      </WidgetCaption>
      {sliders ? (
        <View style={styles.sliders}>
          <WidgetCaption color={colors.muted}>Ширина — a/b, высота — c/d</WidgetCaption>
          <Slider label="a" value={an} min={1} max={ad} onChange={setAn} accent={accent} disabled={locked} />
          <Slider label="b" value={ad} min={1} max={8} onChange={setDenA} accent={accent} disabled={locked} />
          <Slider label="c" value={bn} min={1} max={bd} onChange={setBn} accent={accent} disabled={locked} />
          <Slider label="d" value={bd} min={1} max={8} onChange={setDenB} accent={accent} disabled={locked} />
        </View>
      ) : null}
    </WidgetFrame>
  );
}

const styles = StyleSheet.create({
  rows: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { flex: 1, justifyContent: 'flex-start' },
  center: { alignItems: 'center' },
  sliders: { gap: 0 },
});
