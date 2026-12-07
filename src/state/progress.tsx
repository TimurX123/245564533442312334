import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { dayKey, nextStreak } from './streak';

export type PenMode = 'auto' | 'penOnly' | 'any';

export type Settings = {
  /**
   * auto — once a stylus is seen, only the stylus draws and fingers scroll (palm rejection);
   * penOnly — always; any — fingers draw too.
   */
  penMode: PenMode;
  /** Open the handwriting pad (instead of the keypad) for numeric answers. */
  preferHandwriting: boolean;
  haptics: boolean;
};

export type LessonRecord = { accuracy: number; completedAt: string; xp: number };

export type ProgressState = {
  xp: number;
  streak: { count: number; lastDay: string | null; best: number };
  activeDays: string[];
  completed: Record<string, LessonRecord>;
  stylusSeen: boolean;
  settings: Settings;
};

const STORAGE_KEY = 'smekalka/progress/v1';

export const initialProgress: ProgressState = {
  xp: 0,
  streak: { count: 0, lastDay: null, best: 0 },
  activeDays: [],
  completed: {},
  stylusSeen: false,
  settings: { penMode: 'auto', preferHandwriting: false, haptics: true },
};

export const lessonKey = (courseId: string, lessonId: string) => `${courseId}/${lessonId}`;

type ProgressApi = {
  state: ProgressState;
  ready: boolean;
  completeLesson: (courseId: string, lessonId: string, accuracy: number, xp: number) => void;
  markStylusSeen: () => void;
  updateSettings: (patch: Partial<Settings>) => void;
  reset: () => void;
  /** Whether fingers should be ignored by ink canvases right now. */
  penOnly: boolean;
};

const ProgressContext = createContext<ProgressApi | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ProgressState>(initialProgress);
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) {
          const saved = JSON.parse(raw) as Partial<ProgressState>;
          setState((s) => ({
            ...s,
            ...saved,
            streak: { ...s.streak, ...saved.streak },
            settings: { ...s.settings, ...saved.settings },
          }));
        }
      })
      .catch(() => {})
      .finally(() => {
        loaded.current = true;
        setReady(true);
      });
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  }, [state]);

  const completeLesson = useCallback((courseId: string, lessonId: string, accuracy: number, xp: number) => {
    setState((s) => {
      const key = lessonKey(courseId, lessonId);
      const today = dayKey(new Date());
      const prev = s.completed[key];
      const best = !prev || accuracy >= prev.accuracy ? { accuracy, completedAt: new Date().toISOString(), xp } : prev;
      const streak = nextStreak(s.streak, today);
      return {
        ...s,
        xp: s.xp + xp,
        streak,
        activeDays: s.activeDays.includes(today) ? s.activeDays : [...s.activeDays, today].slice(-60),
        completed: { ...s.completed, [key]: best },
      };
    });
  }, []);

  const markStylusSeen = useCallback(() => {
    setState((s) => (s.stylusSeen ? s : { ...s, stylusSeen: true }));
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
  }, []);

  const reset = useCallback(() => setState(initialProgress), []);

  const penOnly =
    state.settings.penMode === 'penOnly' || (state.settings.penMode === 'auto' && state.stylusSeen);

  const api = useMemo(
    () => ({ state, ready, completeLesson, markStylusSeen, updateSettings, reset, penOnly }),
    [state, ready, completeLesson, markStylusSeen, updateSettings, reset, penOnly],
  );

  return <ProgressContext.Provider value={api}>{children}</ProgressContext.Provider>;
}

export function useProgress(): ProgressApi {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error('useProgress must be used inside <ProgressProvider>');
  return ctx;
}
