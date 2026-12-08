import Svg, { Circle, Path, Rect } from 'react-native-svg';

import type { MiniVisual, WidgetSpec } from '@/content/types';
import { colors, type Accent } from '@/theme';

import { AreaModel, CompleteSquare, DiffSquares } from './Algebra';
import { Balance } from './Balance';
import { CirclePi, Handshakes, OddSquares, Shear } from './Explorers';
import { FractionBars } from './FractionBars';
import { FractionAdd, FractionMultiply } from './FractionOps';
import { FractionPie, sectorPath } from './FractionPie';
import { LineGraph, Parabola } from './Graphs';
import { NumberLine } from './NumberLine';
import { Pythagoras } from './Pythagoras';
import { Triangle } from './Triangle';

export function Widget({
  spec,
  accent,
  onSolvedChange,
  locked,
}: {
  spec: WidgetSpec;
  accent: Accent;
  onSolvedChange?: (solved: boolean) => void;
  locked?: boolean;
}) {
  const common = { accent, onSolvedChange, locked };
  switch (spec.kind) {
    case 'fractionPie':
      return <FractionPie spec={spec} {...common} />;
    case 'fractionBars':
      return <FractionBars spec={spec} {...common} />;
    case 'numberLine':
      return <NumberLine spec={spec} {...common} />;
    case 'balance':
      return <Balance spec={spec} {...common} />;
    case 'triangle':
      return <Triangle spec={spec} {...common} />;
    case 'pythagoras':
      return <Pythagoras spec={spec} {...common} />;
    case 'lineGraph':
      return <LineGraph spec={spec} {...common} />;
    case 'parabola':
      return <Parabola spec={spec} {...common} />;
    case 'oddSquares':
      return <OddSquares spec={spec} {...common} />;
    case 'handshakes':
      return <Handshakes spec={spec} {...common} />;
    case 'shear':
      return <Shear spec={spec} {...common} />;
    case 'circlePi':
      return <CirclePi spec={spec} {...common} />;
    case 'areaModel':
      return <AreaModel spec={spec} {...common} />;
    case 'fractionAdd':
      return <FractionAdd spec={spec} {...common} />;
    case 'fractionMultiply':
      return <FractionMultiply spec={spec} {...common} />;
    case 'diffSquares':
      return <DiffSquares spec={spec} {...common} />;
    case 'completeSquare':
      return <CompleteSquare spec={spec} {...common} />;
  }
}

/** Small static pictures for answer options and illustrations. */
export function Mini({ visual, accent, size = 72 }: { visual: MiniVisual; accent: Accent; size?: number }) {
  switch (visual.kind) {
    case 'pie':
      return (
        <Svg width={size} height={size}>
          {Array.from({ length: visual.denominator }, (_, i) => (
            <Path
              key={i}
              d={sectorPath(size / 2, size / 2, size / 2 - 2, i, visual.denominator)}
              fill={i < visual.numerator ? accent.main : colors.white}
              stroke={accent.dark}
              strokeWidth={2}
            />
          ))}
        </Svg>
      );
    case 'bar': {
      const w = size * 1.6;
      const h = size * 0.42;
      const cw = (w - 4) / visual.denominator;
      return (
        <Svg width={w} height={h}>
          {Array.from({ length: visual.denominator }, (_, i) => (
            <Rect key={i} x={2 + i * cw} y={2} width={cw} height={h - 4} rx={2} fill={i < visual.numerator ? accent.main : colors.white} stroke={accent.dark} strokeWidth={2} />
          ))}
        </Svg>
      );
    }
    case 'dots': {
      const cols = visual.columns ?? Math.ceil(Math.sqrt(visual.count));
      const rows = Math.ceil(visual.count / cols);
      const cell = 16;
      return (
        <Svg width={cols * cell} height={rows * cell}>
          {Array.from({ length: visual.count }, (_, i) => (
            <Circle key={i} cx={(i % cols) * cell + cell / 2} cy={Math.floor(i / cols) * cell + cell / 2} r={5.5} fill={accent.main} />
          ))}
        </Svg>
      );
    }
  }
}
