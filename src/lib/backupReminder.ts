import type { AppState } from '../types';

const DAY = 86_400_000;
const EVERY = 30 * DAY;
/** The first copy is asked for sooner: until it exists there is nothing to go back to. */
const FIRST = 7 * DAY;
export const SNOOZE = 7 * DAY;

/** When the next copy is due, or null while there is nothing to lose. */
export function backupDueAt(state: AppState): number | null {
  if (!state.txns.length) return null;
  const last = state.settings.lastBackup;
  if (last === undefined) return Math.min(...state.txns.map((txn) => txn.createdAt)) + FIRST;
  // Nothing recorded since: the copy he has is still complete enough.
  return state.txns.some((txn) => txn.createdAt > last) ? last + EVERY : null;
}

export function backupDue(state: AppState, now = Date.now()): boolean {
  const due = backupDueAt(state);
  return due !== null && now >= due && now >= (state.settings.backupSnooze ?? 0);
}

/** The next evening to send the phone notice. An overdue one keeps to its monthly beat, so it never nags daily. */
export function backupNoticeAt(state: AppState, now = Date.now()): Date | null {
  if (!state.settings.backupReminder) return null;
  let due = backupDueAt(state) ?? (state.settings.lastBackup ?? now) + EVERY;
  const evening = (at: number) => { const date = new Date(at); date.setHours(19, 0, 0, 0); return date; };
  while (evening(due).getTime() <= now) due += EVERY;
  return evening(due);
}
