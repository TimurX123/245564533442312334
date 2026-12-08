import { algebra } from './courses/algebra';
import { equations } from './courses/equations';
import { fractions } from './courses/fractions';
import { functions } from './courses/functions';
import { geometry } from './courses/geometry';
import { logic } from './courses/logic';
import type { Course, Lesson } from './types';

export const courses: Course[] = [fractions, equations, geometry, functions, algebra, logic];

export function getCourse(id: string): Course | undefined {
  return courses.find((c) => c.id === id);
}

export function getLesson(courseId: string, lessonId: string): { course: Course; lesson: Lesson } | undefined {
  const course = getCourse(courseId);
  const lesson = course?.lessons.find((l) => l.id === lessonId);
  return course && lesson ? { course, lesson } : undefined;
}

export function nextLessonAfter(courseId: string, lessonId: string): Lesson | undefined {
  const course = getCourse(courseId);
  if (!course) return undefined;
  const i = course.lessons.findIndex((l) => l.id === lessonId);
  return i >= 0 ? course.lessons[i + 1] : undefined;
}

/** The lesson the learner should open next: first unfinished lesson of the most recently touched course. */
export function suggestNext(completed: Record<string, { completedAt: string }>): { course: Course; lesson: Lesson } | undefined {
  const touched = Object.entries(completed)
    .sort((a, b) => b[1].completedAt.localeCompare(a[1].completedAt))
    .map(([key]) => key.split('/')[0]);
  const order = [...new Set([...touched, ...courses.map((c) => c.id)])];
  for (const id of order) {
    const course = getCourse(id);
    const lesson = course?.lessons.find((l) => !completed[`${id}/${l.id}`]);
    if (course && lesson) return { course, lesson };
  }
  return undefined;
}

export function courseProgress(course: Course, completed: Record<string, unknown>): number {
  const done = course.lessons.filter((l) => completed[`${course.id}/${l.id}`]).length;
  return done / course.lessons.length;
}
