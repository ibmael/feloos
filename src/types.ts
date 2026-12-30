import type { CurrencyCode } from './lib/money';
import type { CategoryId } from './lib/categories';
import type { Lang } from './i18n';

export type AccountKind = 'bank' | 'wallet' | 'cash' | 'card';
export type TxnSource = 'manual' | 'voice' | 'sms' | 'notification' | 'sample' | 'receipt';
/**
 * `withdrawal` is cash taken out of a bank account: money that moved, not money
 * spent, so it is reported next to spending instead of inside it.
 */
export type TxnKind = 'expense' | 'income' | 'withdrawal';

export interface Account {
  id: string;
  name: string;
  kind: AccountKind;
  currency: CurrencyCode;
  opening: number;
  color: string;
}

export interface Txn {
  id: string;
  amount: number;
  currency: CurrencyCode;
  kind: TxnKind;
  category: CategoryId;
  accountId: string;
  /** Where a withdrawal landed. Older ones have none and only left their account. */
  toAccountId?: string;
  note: string;
  merchant?: string;
  /** yyyy-mm-dd */
  date: string;
  source: TxnSource;
  createdAt: number;
  household?: boolean;
  /** Empty for personal; otherwise a local named pot outside the personal budget. */
  pot?: string;
}

export interface Budget {
  id: string;
  category: CategoryId;
  amount: number;
  currency: CurrencyCode;
  alertAt: number;
}

export interface Goal {
  id: string;
  name: string;
  emoji: string;
  target: number;
  saved: number;
  currency: CurrencyCode;
  deadline?: string;
}

export interface Member {
  id: string;
  name: string;
  share: number;
}

export interface Household {
  enabled: boolean;
  name: string;
  budget: number;
  currency: CurrencyCode;
  members: Member[];
}

export interface Settings {
  lang: Lang;
  country: 'EG' | 'SA' | 'AE' | 'DE';
  currency: CurrencyCode;
  name: string;
  budgetAlerts: boolean;
  budgetPush?: boolean;
  dailyReminder?: string;
  appLock?: boolean;
  /** The sound of the launch screen. On unless switched off. */
  startSound?: boolean;
  /** The short sounds for what is saved, removed or needs a look; on unless switched off. */
  appSounds?: boolean;
  /** When the last full copy was saved, and until when the reminder was put off. */
  lastBackup?: number;
  backupSnooze?: number;
  /** A monthly phone notice when a copy is due. */
  backupReminder?: boolean;
  /** The month whose recap was opened or put away on the home screen. */
  recapSeen?: string;
  alertAt: number;
  onboarded: boolean;
  /** Data URI of the chosen profile photo, stored on the device only. */
  avatar?: string;
  /** 'system' follows the phone; the other two override it. */
  theme?: 'system' | 'light' | 'dark';
}

/** A purchase read from a phone notification, waiting for the user to confirm it. */
export interface Capture {
  channel: 'sms' | 'notification';
  id: string;
  amount: number;
  currency: CurrencyCode;
  kind: 'expense' | 'income';
  merchant: string | null;
  category: CategoryId;
  card: string | null;
  source: string;
  postedAt: number;
}

export interface CaptureSignature {
  id: string;
  channel: Capture['channel'];
  matchKey: string;
  postedAt: number;
  paired: boolean;
}

export interface SupplyItem {
  id: string;
  name: string;
  unit: string;
  lowAt: number;
  target: number;
  createdAt: number;
}

export interface SupplyEvent {
  id: string;
  itemId: string;
  at: number;
  kind: 'initial' | 'buy' | 'take';
  quantity: number;
  person?: string;
  cost?: number;
  currency?: CurrencyCode;
  txnId?: string;
}

export interface RecurringRule {
  id:string; title:string; amount:number; currency:CurrencyCode; kind:'expense'|'income'; category:CategoryId; accountId:string;
  anchor:string; frequency:import('./lib/recurring').Frequency; nextIndex:number; reminder:boolean;
}

export interface AppState {
  version: 1;
  settings: Settings;
  accounts: Account[];
  txns: Txn[];
  budgets: Budget[];
  recurring: RecurringRule[];
  goals: Goal[];
  household: Household;
  supplyItems: SupplyItem[];
  supplyEvents: SupplyEvent[];
  /** Budget alert keys already shown, so a warning fires once per period. */
  alertsSeen: string[];
  /** Purchases picked up from notifications, waiting to be confirmed. */
  captures: Capture[];
  captureSeen: string[];
  captureSignatures: CaptureSignature[];
}
