import type { GestureResponderEvent } from 'react-native';
import type { Settings } from './types';

export type Route =
  | 'home'
  | 'reports'
  | 'recap'
  | 'transactions'
  | 'calendar'
  | 'recurring'
  | 'budgets'
  | 'settings'
  | 'add'
  | 'voice'
  | 'goals'
  | 'accounts'
  | 'household'
  | 'supplies'
  | 'ask'
  | 'capture'
  | 'capture-review'
  | 'edit-txn'
  | 'receipt';

export interface Nav {
  /** `id` is the record to open, the category a new expense starts with, or the month to sum up. */
  go: (route: Route, id?: string) => void;
  back: () => void;
  route: Route;
  /** Changes the look, spreading from where the tap landed. */
  setTheme: (theme: NonNullable<Settings['theme']>, event: GestureResponderEvent) => void;
}
