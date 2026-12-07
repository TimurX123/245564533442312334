import { Redirect, useLocalSearchParams } from 'expo-router';

import { getLesson } from '@/content';
import { LessonPlayer } from '@/lesson/LessonPlayer';

export default function LessonScreen() {
  const { courseId, lessonId, step } = useLocalSearchParams<{ courseId: string; lessonId: string; step?: string }>();
  const found = getLesson(courseId, lessonId);
  if (!found) return <Redirect href="/" />;
  // key: replaying "next lesson" from the completion screen mounts a fresh player.
  return <LessonPlayer key={`${courseId}/${lessonId}`} course={found.course} lesson={found.lesson} initialStep={step ? Number(step) - 1 : 0} />;
}
