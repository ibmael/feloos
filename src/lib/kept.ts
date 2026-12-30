import { useState } from 'react';

/** What a page was showing, for coming back to it from a record it opened. */
const kept = new Map<string, unknown>();

/** Like `useState`, but the value is still there after a step deeper and back. */
export function useKept<T>(key: string, initial: T): [T, (next: T | ((before: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => (kept.has(key) ? (kept.get(key) as T) : initial));
  return [value, (next) => setValue((before) => {
    const result = typeof next === 'function' ? (next as (before: T) => T)(before) : next;
    kept.set(key, result);
    return result;
  })];
}

export function keptValue<T>(key: string, fallback: T): T {
  return kept.has(key) ? (kept.get(key) as T) : fallback;
}

/** For something that changes too often to be state, such as a scroll position. */
export function rememberKept(key: string, value: unknown): void {
  kept.set(key, value);
}

/** Opening a page afresh forgets what it showed last time, or starts it with `value`. */
export function resetKept(key: string, value?: unknown): void {
  if (value === undefined) kept.delete(key);
  else kept.set(key, value);
}
