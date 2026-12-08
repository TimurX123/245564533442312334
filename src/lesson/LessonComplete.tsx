import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui';
import { nextLessonAfter } from '@/content';
import type { Course, Lesson } from '@/content/types';
import { useProgress } from '@/state/progress';
import { displayStreak, dayKey, plural } from '@/state/streak';
import { accents, colors, fonts, radius } from '@/theme';

export function LessonComplete({ course, lesson, accuracy, xp }: { course: Course; lesson: Lesson; accuracy: number; xp: number }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state } = useProgress();
  const accent = accents[course.accent];
  const streak = displayStreak(state.streak, dayKey(new Date()));
  const next = nextLessonAfter(course.id, lesson.id);
  const [pop] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 5, tension: 80, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [pop]);

  const pct = Math.round(accuracy * 100);
  const title = pct === 100 ? 'Безупречно!' : pct >= 70 ? 'Урок пройден!' : 'Урок пройден — так держать!';

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 40, paddingBottom: Math.max(insets.bottom, 16) }]} testID="lesson-complete">
      <View style={styles.center}>
        <Animated.Text style={[styles.trophy, { transform: [{ scale: pop }] }]}>{pct === 100 ? '🏆' : '🎉'}</Animated.Text>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>«{lesson.title}»</Text>
        <View style={styles.stats}>
          <Stat label="опыт" value={`+${xp}`} color={accent.main} icon="⚡" />
          <Stat label="с первой попытки" value={`${pct}%`} color={colors.success} icon="🎯" />
          <Stat label={plural(streak, ['день подряд', 'дня подряд', 'дней подряд'])} value={String(streak)} color={colors.warning} icon="🔥" />
        </View>
      </View>
      <View style={styles.actions}>
        {lesson.practice ? (
          <Button
            testID="practice-again"
            title="🔁 Новые примеры"
            color={accent.main}
            edgeColor={accent.dark}
            onPress={() =>
              router.replace({ pathname: '/lesson/[courseId]/[lessonId]', params: { courseId: course.id, lessonId: lesson.id, round: String(Date.now() % 1e9) } })
            }
          />
        ) : null}
        {next ? (
          <Button
            testID="next-lesson"
            title={`Дальше: ${next.title}`}
            color={accent.main}
            edgeColor={accent.dark}
            onPress={() => router.replace({ pathname: '/lesson/[courseId]/[lessonId]', params: { courseId: course.id, lessonId: next.id } })}
          />
        ) : null}
        <Button variant="secondary" title="К курсу" onPress={() => router.back()} />
      </View>
    </View>
  );
}

function Stat({ label, value, color, icon }: { label: string; value: string; color: string; icon: string }) {
  return (
    <View style={[styles.stat, { borderColor: color }]}>
      <Text style={[styles.statValue, { color }]}>
        {icon} {value}
      </Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 20, justifyContent: 'space-between' },
  center: { alignItems: 'center', gap: 10 },
  trophy: { fontSize: 88 },
  title: { fontFamily: fonts.black, fontSize: 30, color: colors.ink, textAlign: 'center' },
  subtitle: { fontFamily: fonts.bold, fontSize: 17, color: colors.muted, textAlign: 'center' },
  stats: { flexDirection: 'row', gap: 10, marginTop: 24, flexWrap: 'wrap', justifyContent: 'center' },
  stat: { borderWidth: 2, borderRadius: radius.md, paddingVertical: 12, paddingHorizontal: 10, alignItems: 'center', minWidth: 100 },
  statValue: { fontFamily: fonts.black, fontSize: 22 },
  statLabel: { fontFamily: fonts.bold, fontSize: 12, color: colors.muted, marginTop: 2 },
  actions: { gap: 10, width: '100%', maxWidth: 520, alignSelf: 'center' },
});
