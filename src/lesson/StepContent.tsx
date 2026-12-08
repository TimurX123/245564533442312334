import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MathLine, RichText } from '@/components/ui';
import type { Block, ChoiceOption, Step, WorkedLine } from '@/content/types';
import { colors, fonts, radius, type Accent } from '@/theme';
import { Mini, Widget } from '@/widgets';

export type StepStatus = 'answering' | 'correct' | 'wrong' | 'revealed';

const NOTE_ICON = { idea: '💡', warning: '⚠️', fun: '🤓' } as const;

/** Worked example: one line at a time, so the learner can guess the next move first. */
function WorkedSteps({ title, lines, accent, all }: { title?: string; lines: WorkedLine[]; accent: Accent; all: boolean }) {
  const [shown, setShown] = useState(1);
  const count = all ? lines.length : shown;
  return (
    <View style={[styles.worked, { borderColor: accent.soft }]}>
      <Text style={[styles.workedTitle, { color: accent.dark }]}>{(title ?? 'Разбор по шагам').toUpperCase()}</Text>
      {lines.slice(0, count).map((l, i) => (
        <View key={i} style={styles.workedLine}>
          <View style={[styles.workedNum, { backgroundColor: accent.soft }]}>
            <Text style={[styles.workedNumText, { color: accent.dark }]}>{i + 1}</Text>
          </View>
          <View style={styles.workedBody}>
            <MathLine text={l.math} size={22} style={styles.workedMath} fit />
            {l.note ? <RichText text={l.note} style={styles.workedNote} /> : null}
          </View>
        </View>
      ))}
      {count < lines.length ? (
        <View style={styles.workedButtons}>
          <Pressable
            testID="worked-next"
            accessibilityRole="button"
            onPress={() => setShown(count + 1)}
            style={({ pressed }) => [styles.workedBtn, { backgroundColor: accent.main }, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.workedBtnText}>Следующий шаг ▸</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => setShown(lines.length)} style={styles.workedAll} testID="worked-all">
            <Text style={[styles.workedAllText, { color: accent.dark }]}>Показать всё</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function BlockView({
  block,
  accent,
  onWidgetSolved,
  locked,
}: {
  block: Block;
  accent: Accent;
  onWidgetSolved: (s: boolean) => void;
  locked: boolean;
}) {
  switch (block.type) {
    case 'text':
      return <RichText text={block.text} />;
    case 'math':
      return (
        <View style={[styles.math, { backgroundColor: accent.soft }]}>
          <MathLine text={block.text} color={accent.dark} fit />
        </View>
      );
    case 'note': {
      const tone = block.tone ?? 'idea';
      return (
        <View style={[styles.note, tone === 'warning' && { backgroundColor: colors.warningBg }]}>
          <Text style={styles.noteIcon}>{NOTE_ICON[tone]}</Text>
          <RichText text={block.text} style={styles.noteText} />
        </View>
      );
    }
    case 'widget':
      return <Widget spec={block.widget} accent={accent} onSolvedChange={onWidgetSolved} locked={locked} />;
    case 'steps':
      return <WorkedSteps title={block.title} lines={block.lines} accent={accent} all={locked} />;
    case 'visual':
      return (
        <View style={styles.visual}>
          <Mini visual={block.visual} accent={accent} size={96} />
          {block.caption ? <Text style={styles.caption}>{block.caption}</Text> : null}
        </View>
      );
  }
}

function OptionCard({
  option,
  index,
  selected,
  status,
  accent,
  onPress,
  grid,
}: {
  option: ChoiceOption;
  index: number;
  selected: boolean;
  status: StepStatus;
  accent: Accent;
  onPress: () => void;
  grid: boolean;
}) {
  const done = status === 'correct' || status === 'revealed';
  let border: string = colors.border;
  let bg: string = colors.white;
  if (selected && status === 'answering') {
    border = accent.main;
    bg = accent.soft;
  }
  if (selected && status === 'wrong') {
    border = colors.danger;
    bg = colors.dangerBg;
  }
  if (option.correct && ((selected && status === 'correct') || status === 'revealed')) {
    border = colors.success;
    bg = colors.successBg;
  }
  return (
    <Pressable
      testID={`option-${index}`}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled: done }}
      disabled={done}
      onPress={onPress}
      style={({ pressed }) => [
        styles.option,
        grid && styles.optionGrid,
        { borderColor: border, backgroundColor: bg },
        pressed && { transform: [{ scale: 0.985 }] },
      ]}
    >
      {option.visual ? <Mini visual={option.visual} accent={accent} size={grid ? 76 : 56} /> : null}
      {option.text ? (
        <View style={grid ? undefined : { flex: 1 }}>
          {/^[\d\s−\-+=/,.(){}^a-zA-Z²³√π·×:<>|≠≤≥±]+$/.test(option.text) && option.text.length < 30 ? (
            <MathLine text={option.text} size={grid ? 28 : 24} style={grid ? undefined : { justifyContent: 'flex-start' }} />
          ) : (
            <RichText text={option.text} style={styles.optionText} />
          )}
        </View>
      ) : null}
    </Pressable>
  );
}

export function StepContent({
  step,
  accent,
  status,
  selected,
  onSelect,
  onWidgetSolved,
  feedback,
}: {
  step: Step;
  accent: Accent;
  status: StepStatus;
  selected: number | null;
  onSelect: (i: number) => void;
  onWidgetSolved: (s: boolean) => void;
  feedback?: string;
}) {
  const q = step.question;
  const locked = status === 'correct' || status === 'revealed';
  const grid = q?.type === 'choice' && q.layout === 'grid';
  const pickedWhy = q?.type === 'choice' && selected != null ? q.options[selected]?.why : undefined;

  return (
    <View style={styles.wrap}>
      {step.kicker ? <Text style={[styles.kicker, { color: accent.dark }]}>{step.kicker.toUpperCase()}</Text> : null}
      {step.blocks.map((b, i) => (
        <BlockView key={i} block={b} accent={accent} onWidgetSolved={onWidgetSolved} locked={locked} />
      ))}
      {step.prompt ? <RichText text={step.prompt} style={styles.prompt} /> : null}
      {q?.type === 'choice' ? (
        <View style={[styles.options, grid && styles.optionsGrid]}>
          {q.options.map((o, i) => (
            <OptionCard
              key={i}
              index={i}
              option={o}
              selected={selected === i}
              status={status}
              accent={accent}
              grid={grid}
              onPress={() => onSelect(i)}
            />
          ))}
        </View>
      ) : null}
      {status === 'wrong' && (pickedWhy || feedback) ? (
        <View style={[styles.feedback, { backgroundColor: colors.dangerBg }]}>
          <RichText text={pickedWhy ?? feedback ?? ''} style={styles.feedbackText} />
        </View>
      ) : null}
      {locked && (step.solution || step.solutionMath || (status === 'correct' && pickedWhy)) ? (
        <View style={[styles.solution, { borderColor: colors.success }]} testID="solution">
          <Text style={styles.solutionTitle}>{status === 'revealed' ? 'Разбор' : 'Почему так'}</Text>
          {step.solution || pickedWhy ? <RichText text={step.solution ?? pickedWhy ?? ''} style={styles.solutionText} /> : null}
          {step.solutionMath?.map((m, i) => <MathLine key={i} text={m} size={21} style={styles.solutionMath} fit />)}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 16 },
  kicker: { fontFamily: fonts.black, fontSize: 13, letterSpacing: 1.2 },
  math: { borderRadius: radius.md, paddingVertical: 14, paddingHorizontal: 10 },
  note: { flexDirection: 'row', gap: 10, backgroundColor: colors.surface, borderRadius: radius.md, padding: 14 },
  noteIcon: { fontSize: 20 },
  noteText: { flex: 1, fontSize: 16, lineHeight: 23 },
  visual: { alignItems: 'center', gap: 6 },
  caption: { fontFamily: fonts.bold, fontSize: 14, color: colors.muted },
  prompt: { fontFamily: fonts.heavy, fontSize: 18, lineHeight: 25 },
  options: { gap: 10 },
  optionsGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderRadius: radius.md,
    paddingVertical: 12,
    paddingHorizontal: 16,
    minHeight: 58,
  },
  optionGrid: { flexBasis: '47%', flexGrow: 1, flexDirection: 'column', justifyContent: 'center', paddingVertical: 16 },
  optionText: { fontFamily: fonts.bold, fontSize: 17 },
  feedback: { borderRadius: radius.md, padding: 14 },
  feedbackText: { fontSize: 16, lineHeight: 23, color: '#8C1D21' },
  solution: { borderWidth: 2, borderRadius: radius.md, padding: 14, gap: 6, backgroundColor: '#F4FBF7' },
  solutionTitle: { fontFamily: fonts.black, fontSize: 13, letterSpacing: 1, color: colors.success },
  solutionText: { fontSize: 16, lineHeight: 23 },
  solutionMath: { justifyContent: 'flex-start' },
  worked: { borderWidth: 2, borderRadius: radius.md, padding: 14, gap: 12 },
  workedTitle: { fontFamily: fonts.black, fontSize: 12, letterSpacing: 1.2 },
  workedLine: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  workedNum: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  workedNumText: { fontFamily: fonts.black, fontSize: 13 },
  workedBody: { flex: 1, gap: 2 },
  workedMath: { justifyContent: 'flex-start' },
  workedNote: { fontSize: 14, lineHeight: 20, color: colors.inkSoft },
  workedButtons: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 2 },
  workedBtn: { borderRadius: radius.pill, paddingVertical: 9, paddingHorizontal: 16 },
  workedBtnText: { fontFamily: fonts.heavy, fontSize: 15, color: colors.white },
  workedAll: { paddingVertical: 8 },
  workedAllText: { fontFamily: fonts.heavy, fontSize: 14 },
});
