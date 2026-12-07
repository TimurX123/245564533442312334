import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, ProgressBar } from '@/components/ui';
import { courseProgress, courses, suggestNext } from '@/content';
import { useProgress } from '@/state/progress';
import { dayKey, displayStreak } from '@/state/streak';
import { accents, colors, fonts, radius, shadow } from '@/theme';

function greeting(): string {
  const h = new Date().getHours();
  if (h < 6) return 'Доброй ночи';
  if (h < 12) return 'Доброе утро';
  if (h < 18) return 'Добрый день';
  return 'Добрый вечер';
}

export default function Home() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state } = useProgress();
  const streak = displayStreak(state.streak, dayKey(new Date()));
  const next = suggestNext(state.completed);
  const doneTotal = Object.keys(state.completed).length;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32 }]}>
      <View style={styles.page}>
        <View style={styles.topBar}>
          <View>
            <Text style={styles.logo}>
              Смекалка<Text style={{ color: accents.orange.main }}>.</Text>
            </Text>
            <Text style={styles.greeting}>{greeting()}! Готов подумать?</Text>
          </View>
          <View style={styles.chips}>
            <View style={styles.chip} testID="streak-chip">
              <Text style={styles.chipText}>🔥 {streak}</Text>
            </View>
            <View style={styles.chip}>
              <Text style={styles.chipText}>⚡ {state.xp}</Text>
            </View>
            <Pressable accessibilityLabel="Профиль и настройки" testID="profile" onPress={() => router.push('/profile')} style={styles.avatar}>
              <Text style={{ fontSize: 18 }}>🙂</Text>
            </Pressable>
          </View>
        </View>

        {next ? (
          <View style={[styles.hero, { backgroundColor: accents[next.course.accent].main }]}>
            <Text style={styles.heroKicker}>{doneTotal === 0 ? 'НАЧНИ ОТСЮДА' : 'ПРОДОЛЖИТЬ'}</Text>
            <Text style={styles.heroTitle}>
              {next.lesson.icon} {next.lesson.title}
            </Text>
            <Text style={styles.heroSub}>
              {next.course.title} · {next.lesson.steps.length} шагов
            </Text>
            <Button
              testID="continue"
              title={doneTotal === 0 ? 'Начать' : 'Продолжить'}
              variant="secondary"
              onPress={() =>
                router.push({ pathname: '/lesson/[courseId]/[lessonId]', params: { courseId: next.course.id, lessonId: next.lesson.id } })
              }
              style={{ marginTop: 14 }}
            />
          </View>
        ) : (
          <View style={[styles.hero, { backgroundColor: colors.success }]}>
            <Text style={styles.heroTitle}>🏆 Все уроки пройдены!</Text>
            <Text style={styles.heroSub}>Повтори любимые темы — задачи от этого только интереснее.</Text>
          </View>
        )}

        {!state.stylusSeen ? (
          <View style={styles.tip}>
            <Text style={styles.tipIcon}>✍️</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.tipTitle}>Решай от руки</Text>
              <Text style={styles.tipText}>
                Пиши ответы стилусом или пальцем — приложение распознает цифры и дроби. А «Черновик» в уроке позволяет считать прямо поверх задачи.
              </Text>
            </View>
          </View>
        ) : null}

        <Text style={styles.section}>Курсы</Text>
        <View style={styles.grid}>
          {courses.map((c) => {
            const a = accents[c.accent];
            const p = courseProgress(c, state.completed);
            return (
              <Pressable
                key={c.id}
                testID={`course-${c.id}`}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/course/[courseId]', params: { courseId: c.id } })}
                style={({ pressed }) => [styles.card, pressed && { transform: [{ scale: 0.985 }] }]}
              >
                  <View style={[styles.cardIcon, { backgroundColor: a.soft }]}>
                    <Text style={styles.cardEmoji}>{c.icon}</Text>
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={styles.cardTitle}>{c.title}</Text>
                    <Text style={styles.cardTagline} numberOfLines={2}>
                      {c.tagline}
                    </Text>
                    <View style={styles.cardProgress}>
                      <View style={{ flex: 1 }}>
                        <ProgressBar value={p} color={a.main} height={8} />
                      </View>
                      <Text style={[styles.cardCount, { color: a.dark }]}>
                        {Math.round(p * c.lessons.length)}/{c.lessons.length}
                      </Text>
                    </View>
                  </View>
              </Pressable>
            );
          })}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 18 },
  page: { width: '100%', maxWidth: 760, alignSelf: 'center', gap: 18 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  logo: { fontFamily: fonts.black, fontSize: 28, color: colors.ink, letterSpacing: -0.5 },
  greeting: { fontFamily: fonts.bold, fontSize: 14, color: colors.muted },
  chips: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chip: { backgroundColor: colors.surface, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 6 },
  chipText: { fontFamily: fonts.heavy, fontSize: 15, color: colors.ink },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  hero: { borderRadius: radius.xl, padding: 20, ...shadow },
  heroKicker: { fontFamily: fonts.black, fontSize: 12, letterSpacing: 1.4, color: 'rgba(255,255,255,0.8)' },
  heroTitle: { fontFamily: fonts.black, fontSize: 24, lineHeight: 30, color: colors.white, marginTop: 4 },
  heroSub: { fontFamily: fonts.bold, fontSize: 15, color: 'rgba(255,255,255,0.9)', marginTop: 2 },
  tip: { flexDirection: 'row', gap: 12, backgroundColor: colors.surface, borderRadius: radius.lg, padding: 16 },
  tipIcon: { fontSize: 28 },
  tipTitle: { fontFamily: fonts.heavy, fontSize: 16, color: colors.ink },
  tipText: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.inkSoft, marginTop: 2 },
  section: { fontFamily: fonts.black, fontSize: 22, color: colors.ink, marginTop: 4 },
  grid: { gap: 12 },
  card: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderBottomWidth: 4,
    padding: 14,
  },
  cardIcon: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  cardEmoji: { fontSize: 32 },
  cardTitle: { fontFamily: fonts.black, fontSize: 18, color: colors.ink },
  cardTagline: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 19, color: colors.muted },
  cardProgress: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  cardCount: { fontFamily: fonts.heavy, fontSize: 13 },
});
