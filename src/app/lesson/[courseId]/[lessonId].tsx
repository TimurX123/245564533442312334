import { Redirect, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';

import { getLesson } from '@/content';
import { withFreshPractice } from '@/content/practice';
import { LessonPlayer } from '@/lesson/LessonPlayer';

export default function LessonScreen() {
  const { courseId, lessonId, step, round } = useLocalSearchParams<{ courseId: string; lessonId: string; step?: string; round?: string }>();
  const found = getLesson(courseId, lessonId);
  // Practice lessons get a new set of problems on every visit.
  const [seed] = useState(() => Math.floor(Math.random() * 1e9));
  const base = found?.lesson;
  // "Новые примеры" on the completion screen passes a new round, which gives a new set.
  const lesson = useMemo(() => (base ? withFreshPractice(base, seed + Number(round ?? 0)) : undefined), [base, seed, round]);
  if (!found || !lesson) return <Redirect href="/" />;
  // key: replaying "next lesson" from the completion screen mounts a fresh player.
  return <LessonPlayer key={`${courseId}/${lessonId}/${round ?? ''}`} course={found.course} lesson={lesson} initialStep={step ? Number(step) - 1 : 0} />;
}
