import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

export function buzz(kind: 'success' | 'error' | 'tap', enabled: boolean) {
  if (!enabled || Platform.OS === 'web') return;
  try {
    if (kind === 'tap') void Haptics.selectionAsync();
    else void Haptics.notificationAsync(kind === 'success' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
  } catch {
    // Haptics are a nicety; never break a lesson over them.
  }
}

const PRAISE = ['Верно!', 'Отлично!', 'Точно!', 'Так держать!', 'Блестяще!', 'В яблочко!'];
const RETRY = ['Не совсем.', 'Почти!', 'Пока нет.', 'Хм, не то.'];

export const praise = (seed: number) => PRAISE[seed % PRAISE.length];
export const retry = (seed: number) => RETRY[seed % RETRY.length];
