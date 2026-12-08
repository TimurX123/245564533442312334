import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ProgressBar } from '@/components/ui';
import { courseProgress, getCourse } from '@/content';
import { lessonKey, useProgress } from '@/state/progress';
import { accents, colors, fonts, radius } from '@/theme';

export default function CourseScreen() {
  const { courseId } = useLocalSearchParams<{ courseId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state } = useProgress();
  const course = getCourse(courseId);
  if (!course) return <Redirect href="/" />;
  const a = accents[course.accent];
  const progress = courseProgress(course, state.completed);
  // Lessons open one after another; the first unfinished one is "current".
  const currentIndex = course.lessons.findIndex((l) => !state.completed[lessonKey(course.id, l.id)]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
      <View style={[styles.header, { backgroundColor: a.main, paddingTop: insets.top + 8 }]}>
        <View style={styles.page}>
          <Pressable accessibilityLabel="Назад" onPress={() => router.back()} style={styles.back} hitSlop={10}>
            <Text style={styles.backText}>←</Text>
          </Pressable>
          <Text style={styles.icon}>{course.icon}</Text>
          <Text style={styles.title}>{course.title}</Text>
          <Text style={styles.desc}>{course.description}</Text>
          <View style={styles.meta}>
            <Text style={styles.metaText}>{course.level}</Text>
            <Text style={styles.metaText}>
              {Math.round(progress * course.lessons.length)} из {course.lessons.length} уроков
            </Text>
          </View>
          <ProgressBar value={progress} color={colors.white} track="rgba(255,255,255,0.3)" height={8} />
        </View>
      </View>

      <View style={[styles.page, styles.path]}>
        {course.lessons.map((l, i) => {
          const done = !!state.completed[lessonKey(course.id, l.id)];
          const current = i === currentIndex;
          const locked = !done && !current && currentIndex !== -1 && i > currentIndex;
          const record = state.completed[lessonKey(course.id, l.id)];
          return (
            <View key={l.id} style={styles.row}>
              <View style={styles.rail}>
                <View style={[styles.line, { backgroundColor: i === 0 ? 'transparent' : done || current ? a.main : colors.border }]} />
                <View
                  style={[
                    styles.node,
                    { borderColor: locked ? colors.border : a.main, backgroundColor: done ? a.main : current ? a.soft : colors.white },
                  ]}
                >
                  <Text style={[styles.nodeText, done && { color: colors.white }]}>{done ? '✓' : locked ? '🔒' : l.icon}</Text>
                </View>
                <View style={[styles.line, { backgroundColor: i === course.lessons.length - 1 ? 'transparent' : done ? a.main : colors.border }]} />
              </View>
              <Pressable
                testID={`lesson-${l.id}`}
                // The order is a recommendation: a locked lesson still opens, for those who know the basics.
                onPress={() => router.push({ pathname: '/lesson/[courseId]/[lessonId]', params: { courseId: course.id, lessonId: l.id } })}
                style={({ pressed }) => [
                  styles.card,
                  current && { borderColor: a.main },
                  locked && { opacity: 0.7 },
                  pressed && { transform: [{ scale: 0.985 }] },
                ]}
              >
                <Text style={styles.lessonNo}>УРОК {i + 1}</Text>
                <Text style={styles.lessonTitle}>{l.title}</Text>
                <Text style={styles.lessonSummary}>{l.summary}</Text>
                <Text style={[styles.lessonMeta, { color: a.dark }]}>
                  {done
                    ? `Пройден · ${Math.round((record?.accuracy ?? 1) * 100)}% с первой попытки · повторить →`
                    : `${l.practice ? `Тренажёр · ${l.steps.length} примеров` : `${l.steps.length} шагов`}${current ? ' · начать →' : locked ? ' · можно сразу →' : ''}`}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  page: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: 20 },
  header: { paddingBottom: 24, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' },
  backText: { color: colors.white, fontSize: 22, fontFamily: fonts.black },
  icon: { fontSize: 52, marginTop: 10 },
  title: { fontFamily: fonts.black, fontSize: 30, color: colors.white, marginTop: 4 },
  desc: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 23, color: 'rgba(255,255,255,0.92)', marginTop: 6 },
  meta: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16, marginBottom: 8 },
  metaText: { fontFamily: fonts.heavy, fontSize: 13, color: colors.white },
  path: { paddingTop: 20 },
  row: { flexDirection: 'row', gap: 14, alignItems: 'stretch' },
  rail: { width: 52, alignItems: 'center' },
  line: { width: 4, flex: 1, minHeight: 14, borderRadius: 2 },
  node: { width: 52, height: 52, borderRadius: 26, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  nodeText: { fontSize: 22, fontFamily: fonts.black, color: colors.ink },
  card: {
    flex: 1,
    marginVertical: 8,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: 14,
    backgroundColor: colors.white,
    gap: 3,
  },
  lessonNo: { fontFamily: fonts.black, fontSize: 11, letterSpacing: 1.2, color: colors.muted },
  lessonTitle: { fontFamily: fonts.black, fontSize: 18, color: colors.ink },
  lessonSummary: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 19, color: colors.inkSoft },
  lessonMeta: { fontFamily: fonts.heavy, fontSize: 13, marginTop: 4 },
});
