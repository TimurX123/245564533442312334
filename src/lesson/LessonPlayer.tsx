import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, ProgressBar, RichText } from '@/components/ui';
import type { Course, Lesson } from '@/content/types';
import { DrawingCanvas } from '@/ink/DrawingCanvas';
import { ScratchToolbar } from '@/ink/ScratchToolbar';
import { INK_COLORS, type InkStroke, type InkTool } from '@/ink/types';
import { useProgress } from '@/state/progress';
import { accents, colors, fonts, radius } from '@/theme';

import { AnswerInput, type InputMode } from './AnswerInput';
import { checkTextAnswer, formatAnswer, parseAnswer } from './answers';
import { buzz, praise, retry } from './feedback';
import { LessonComplete } from './LessonComplete';
import { StepContent, type StepStatus } from './StepContent';

const XP_FIRST_TRY = 10;
const XP_RETRY = 5;
const XP_LESSON = 20;

export function LessonPlayer({ course, lesson, initialStep = 0 }: { course: Course; lesson: Lesson; initialStep?: number }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state, completeLesson, penOnly, updateSettings, markStylusSeen } = useProgress();
  const accent = accents[course.accent];
  const haptics = state.settings.haptics;

  const [index, setIndex] = useState(Math.max(0, Math.min(initialStep, lesson.steps.length - 1)));
  const step = lesson.steps[index];
  const q = step.question;

  const [status, setStatus] = useState<StepStatus>('answering');
  const [attempts, setAttempts] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [widgetSolved, setWidgetSolved] = useState(false);
  const [feedback, setFeedback] = useState<string | undefined>();
  const [showHint, setShowHint] = useState(false);
  const [mode, setMode] = useState<InputMode>(state.settings.preferHandwriting || state.stylusSeen ? 'pen' : 'keys');
  const [score, setScore] = useState({ questions: 0, firstTry: 0, xp: 0 });
  const [finished, setFinished] = useState<null | { accuracy: number; xp: number }>(null);

  const [scratchOn, setScratchOn] = useState(false);
  const [ink, setInk] = useState<InkStroke[]>([]);
  const [tool, setTool] = useState<InkTool>('pen');
  const [inkColor, setInkColor] = useState<string>(INK_COLORS[0]);
  const [drawing, setDrawing] = useState(false);

  const scroll = useRef<ScrollViewInstance>(null);
  const [appear] = useState(() => new Animated.Value(1));

  useEffect(() => {
    appear.setValue(0);
    Animated.timing(appear, { toValue: 1, duration: 280, useNativeDriver: Platform.OS !== 'web' }).start();
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [index, appear]);

  const done = status === 'correct' || status === 'revealed';

  const canCheck =
    !q ||
    (q.type === 'choice' && selected !== null) ||
    (q.type === 'widget') ||
    ((q.type === 'number' || q.type === 'fraction') && parseAnswer(text) !== null);

  const backToAnswering = () => {
    if (status === 'wrong') {
      setStatus('answering');
      setFeedback(undefined);
    }
  };

  const check = () => {
    if (!q) return;
    let ok = false;
    let fb: string | undefined;
    if (q.type === 'choice') ok = selected !== null && !!q.options[selected]?.correct;
    else if (q.type === 'widget') {
      ok = widgetSolved;
      if (!ok) fb = 'Цель пока не достигнута — подсказка под рисунком.';
    } else {
      const r = checkTextAnswer(q, text);
      ok = r.correct;
      fb = r.feedback;
    }
    if (ok) {
      setStatus('correct');
      setScore((s) => ({
        questions: s.questions + 1,
        firstTry: s.firstTry + (attempts === 0 ? 1 : 0),
        xp: s.xp + (attempts === 0 ? XP_FIRST_TRY : XP_RETRY),
      }));
      buzz('success', haptics);
      setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 120);
    } else {
      setAttempts((a) => a + 1);
      setStatus('wrong');
      setFeedback(fb);
      buzz('error', haptics);
      setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 120);
    }
  };

  const reveal = () => {
    setStatus('revealed');
    setScore((s) => ({ ...s, questions: s.questions + 1 }));
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 120);
  };

  const next = () => {
    buzz('tap', haptics);
    if (index < lesson.steps.length - 1) {
      setIndex(index + 1);
      setStatus('answering');
      setAttempts(0);
      setSelected(null);
      setText('');
      setWidgetSolved(false);
      setFeedback(undefined);
      setShowHint(false);
      setInk([]);
      return;
    }
    const accuracy = score.questions ? score.firstTry / score.questions : 1;
    const xp = score.xp + XP_LESSON;
    completeLesson(course.id, lesson.id, accuracy, xp);
    setFinished({ accuracy, xp });
  };

  if (finished) {
    return <LessonComplete course={course} lesson={lesson} accuracy={finished.accuracy} xp={finished.xp} />;
  }

  const progress = (index + (done || !q ? 1 : 0)) / lesson.steps.length;
  const textQuestion = q?.type === 'number' || q?.type === 'fraction';

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable accessibilityLabel="Закрыть урок" onPress={() => router.back()} style={styles.iconBtn} hitSlop={8}>
          <Text style={styles.iconText}>✕</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <ProgressBar value={progress} color={accent.main} height={12} />
        </View>
        <Pressable
          testID="scratch-toggle"
          accessibilityLabel="Черновик"
          accessibilityState={{ selected: scratchOn }}
          onPress={() => setScratchOn((s) => !s)}
          style={[styles.scratchBtn, scratchOn && { backgroundColor: accent.main }]}
        >
          <Text style={[styles.scratchText, scratchOn && { color: colors.white }]}>✏️ Черновик</Text>
        </Pressable>
      </View>

      {/* Content */}
      <View style={{ flex: 1 }}>
        <ScrollView
          ref={scroll}
          scrollEnabled={!drawing && !(scratchOn && !penOnly)}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.page}>
            <Animated.View
              style={{
                opacity: appear,
                transform: [{ translateX: appear.interpolate({ inputRange: [0, 1], outputRange: [28, 0] }) }],
              }}
            >
              <StepContent
                key={index}
                step={step}
                accent={accent}
                status={status}
                selected={selected}
                feedback={feedback}
                onSelect={(i) => {
                  buzz('tap', haptics);
                  setSelected(i);
                  backToAnswering();
                }}
                onWidgetSolved={(s) => {
                  setWidgetSolved(s);
                  if (status === 'wrong') backToAnswering();
                }}
              />
            </Animated.View>
            {scratchOn ? (
              <View style={styles.scratchSpace} pointerEvents="none">
                {ink.length === 0 ? <Text style={styles.scratchSpaceText}>Здесь можно считать ✏️</Text> : null}
              </View>
            ) : null}
            {scratchOn || ink.length > 0 ? (
              <DrawingCanvas
                testID="scratch-canvas"
                style={StyleSheet.absoluteFill}
                enabled={scratchOn}
                strokes={ink}
                onChange={setInk}
                tool={tool}
                color={inkColor}
                penOnly={penOnly}
                onStylus={markStylusSeen}
                onDrawingChange={setDrawing}
              />
            ) : null}
          </View>
        </ScrollView>
        {scratchOn ? (
          <View style={styles.toolbarWrap} pointerEvents="box-none">
            <ScratchToolbar
              tool={tool}
              color={inkColor}
              onTool={setTool}
              onColor={setInkColor}
              onUndo={() => setInk((s) => s.slice(0, -1))}
              onClear={() => setInk([])}
              canUndo={ink.length > 0}
              penOnly={penOnly}
              onTogglePenOnly={() => updateSettings({ penMode: penOnly ? 'any' : 'penOnly' })}
            />
            <Text style={styles.toolbarHint}>
              {penOnly ? 'Пишет только стилус, пальцем можно листать' : 'Рисуй пальцем. Чтобы листать, выключи черновик'}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Dock */}
      <View style={[styles.dock, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <View style={styles.dockInner}>
          {textQuestion && q && status !== 'revealed' ? (
            <AnswerInput
              key={index}
              value={text}
              onChange={(v) => {
                setText(v);
                backToAnswering();
              }}
              fraction={q.type === 'fraction'}
              unit={q.type === 'number' ? q.unit : undefined}
              accent={accent}
              mode={mode}
              onMode={setMode}
              status={status === 'correct' ? 'correct' : status === 'wrong' ? 'wrong' : null}
              collapsed={scratchOn}
              onExpand={() => setScratchOn(false)}
            />
          ) : null}

          {showHint && step.hint && status !== 'correct' && status !== 'revealed' ? (
            <View style={styles.hint}>
              <RichText text={`💡 ${step.hint}`} style={styles.hintText} />
            </View>
          ) : null}

          {status === 'correct' ? (
            <View style={[styles.banner, { backgroundColor: colors.successBg }]}>
              <Text style={[styles.bannerTitle, { color: colors.success }]}>
                {praise(index)} +{attempts === 0 ? XP_FIRST_TRY : XP_RETRY} XP
              </Text>
            </View>
          ) : null}
          {status === 'wrong' ? (
            <View style={[styles.banner, { backgroundColor: colors.dangerBg }]}>
              <Text style={[styles.bannerTitle, { color: colors.danger }]}>
                {retry(attempts)} {textQuestion ? 'Исправь ответ и проверь снова.' : 'Попробуй ещё раз.'}
              </Text>
            </View>
          ) : null}
          {status === 'revealed' && q ? (
            <View style={[styles.banner, { backgroundColor: colors.surface }]}>
              <Text style={styles.bannerTitle}>
                {q.type === 'number' || q.type === 'fraction' ? `Правильный ответ: ${formatAnswer(q)}` : 'Разбор — выше ↑'}
              </Text>
            </View>
          ) : null}

          <View style={styles.actions}>
            {!done && q && step.hint && !showHint && (status === 'wrong' || attempts === 0) ? (
              <Button compact variant="secondary" title="💡 Подсказка" onPress={() => setShowHint(true)} style={styles.sideBtn} />
            ) : null}
            {status === 'wrong' && attempts >= 2 ? (
              <Button compact variant="secondary" title="Показать ответ" onPress={reveal} style={styles.sideBtn} />
            ) : null}
            {!q || done ? (
              <Button testID="next" title={index === lesson.steps.length - 1 ? 'Завершить' : 'Далее'} color={accent.main} edgeColor={accent.dark} onPress={next} style={{ flex: 1 }} />
            ) : status === 'wrong' ? (
              <Button
                testID="retry"
                title="Ещё раз"
                color={accent.main}
                edgeColor={accent.dark}
                onPress={() => {
                  if (q.type === 'choice') setSelected(null);
                  backToAnswering();
                }}
                style={{ flex: 1 }}
              />
            ) : (
              <Button testID="check" title="Проверить" disabled={!canCheck} color={accent.main} edgeColor={accent.dark} onPress={check} style={{ flex: 1 }} />
            )}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  iconBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  iconText: { fontSize: 22, color: colors.muted, fontFamily: fonts.bold },
  scratchBtn: { paddingHorizontal: 12, height: 36, borderRadius: 18, justifyContent: 'center', backgroundColor: colors.surface },
  scratchText: { fontFamily: fonts.heavy, fontSize: 14, color: colors.inkSoft },
  scrollContent: { flexGrow: 1 },
  page: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 8, paddingBottom: 28 },
  scratchSpace: {
    height: 320,
    marginTop: 20,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scratchSpaceText: { fontFamily: fonts.bold, color: '#B8BDD0', fontSize: 15 },
  toolbarWrap: { position: 'absolute', left: 0, right: 0, bottom: 10, alignItems: 'center', gap: 6 },
  toolbarHint: {
    fontFamily: fonts.bold,
    fontSize: 12,
    color: colors.muted,
    backgroundColor: 'rgba(255,255,255,0.9)',
    paddingHorizontal: 8,
    borderRadius: 8,
    overflow: 'hidden',
  },
  dock: { borderTopWidth: 1.5, borderTopColor: colors.border, backgroundColor: colors.white, paddingTop: 12, paddingHorizontal: 16 },
  dockInner: { width: '100%', maxWidth: 720, alignSelf: 'center', gap: 10 },
  hint: { backgroundColor: colors.warningBg, borderRadius: radius.md, padding: 12 },
  hintText: { fontSize: 15, lineHeight: 21 },
  banner: { borderRadius: radius.md, paddingVertical: 10, paddingHorizontal: 14 },
  bannerTitle: { fontFamily: fonts.heavy, fontSize: 16, color: colors.ink },
  actions: { flexDirection: 'row', gap: 10, alignItems: 'flex-end' },
  sideBtn: { minWidth: 120 },
});
