import { useLayoutEffect, useRef } from 'react';

/**
 * A ref that always holds the latest `value`. Gesture configs are memoised, so their
 * callbacks read changing props through this instead of being rebuilt on every render.
 * Read `.current` only in callbacks, never during render.
 */
export function useLatest<T>(value: T) {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}
