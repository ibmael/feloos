import {AppState as NativeState, Platform} from 'react-native';
import {syncNotices,sendBudgetNotice,notifyCaptures} from './lib/localNotices';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as Localization from 'expo-localization';
import { createSeedState } from './lib/seed';
import { makeT, type Lang, type T, type TKey } from './i18n';
import type {
  Account,
  AppState,
  Capture,
  Budget,
  Goal,
  Household,
  Member,
  Settings,
  RecurringRule,
  SupplyEvent,
  SupplyItem,
  Txn,
  TxnKind,
  TxnSource,
} from './types';
import { detectCategory, type CategoryId } from './lib/categories';
import { convert, currencyForCountry, formatMoney, formatNumber, type CountryCode, type CurrencyCode } from './lib/money';
import { mergeSupplyTransfer } from './lib/supplyTransfer';
import { supplyStats } from './lib/supplies';
import { backupNoticeAt } from './lib/backupReminder';
import { matchNewDraft } from './lib/captureDedup';
import { occurrence, validDay } from './lib/recurring';
import { isoDate, monthKey } from './lib/dates';
import { loadText, saveText } from './lib/storage';
import { playSound, type SoundName } from './lib/sounds';
import type { IconName } from './components/Icon';
import { budgetUsage, toBase } from './lib/selectors';
import { acknowledgePayments, clearPayments, peekPayments, captureAvailable, captureEnabled, openCaptureSettings } from 'notification-capture';

const STORAGE_KEY = 'feloos.state.v1';
/** A record that would not open is moved here instead of being written over. */
const BROKEN_KEY = 'feloos.state.broken';

/** How long a message with an undo stays. The line under it runs out in the same time. */
export const UNDO_MS = 6500;

export interface Toast {
  /** `done` is something saved; `info` is anything else worth a line. */
  tone: 'done' | 'info' | 'warn' | 'danger';
  title: string;
  body?: string;
  icon?: IconName;
  /** Tells two messages with the same words apart; set when it is shown. */
  id?: number;
  /** What it sounds like, when its tone does not say enough. */
  sound?: SoundName;
  /** Puts back what the message is about. */
  undo?: () => void;
}

export interface NewTxnInput {
  amount: number;
  currency?: CurrencyCode;
  kind?: TxnKind;
  category: CategoryId;
  accountId?: string;
  note?: string;
  merchant?: string;
  date?: string;
  source?: TxnSource;
  household?: boolean;
  pot?: string;
  /** Where a withdrawal goes: the cash account when left out, none of them when null. */
  toAccountId?: string | null;
}

export interface StoreValue {
  state: AppState;
  ready: boolean;
  /** The saved record is there but the phone could not read it. Nothing is written until it can. */
  unreadable: boolean;
  reload: () => void;
  lang: Lang;
  dir: 'ltr' | 'rtl';
  isRTL: boolean;
  t: T;
  toast: Toast | null;
  money: (value: number, currency?: CurrencyCode, opts?: { decimals?: number; bare?: boolean; signed?: boolean }) => string;
  num: (value: number, decimals?: number) => string;
  actions: {
    completeOnboarding: (input: { name: string; lang: Lang; country: CountryCode; currency: CurrencyCode }) => void;
    setLang: (lang: Lang) => void;
    setCountry: (country: CountryCode, currency?: CurrencyCode) => void;
    setBaseCurrency: (currency: CurrencyCode) => void;
    changeCurrency: (currency: CurrencyCode, mode: 'convert' | 'relabel') => void;
    updateSettings: (patch: Partial<Settings>) => void;
    setAvatar: (uri: string | null) => void;
    setTheme: (theme: 'system' | 'light' | 'dark') => void;
    addTxn: (input: NewTxnInput) => Txn;
    removeTxn: (id: string) => void;
    updateTxn: (id: string, input: NewTxnInput) => void;
    upsertBudget: (input: { id?: string; category: CategoryId; amount: number; alertAt?: number }) => void;
    removeBudget: (id: string) => void;
    addGoal: (input: { name: string; emoji?: string; target: number; saved?: number }) => void;
    contributeToGoal: (id: string, amount: number) => void;
    removeGoal: (id: string) => void;
    addAccount: (input: { name: string; kind: Account['kind']; currency: CurrencyCode; opening: number }) => void;
    removeAccount: (id: string) => void;
    updateHousehold: (patch: Partial<Household>) => void;
    addMember: (name: string) => void;
    removeMember: (id: string) => void;
    addSupply: (input: {name: string; unit: string; lowAt: number; target: number; initial: number}) => boolean;
    moveSupply: (input: {id: string; kind: 'buy' | 'take'; quantity: number; person: string; cost?: number; accountId?: string}) => boolean;
    importSupplies: (value: string) => number | null;
    saveRule: (input: Omit<RecurringRule,'id'|'nextIndex'>, id?: string) => void;
    removeRule: (id:string) => void;
    resolveRule: (id:string, index:number, post:boolean) => void;
    syncCaptures: () => void;
    acceptCapture: (id: string, input: NewTxnInput) => void;
    ignoreCapture: (id: string) => void;
    captureStatus: () => { available: boolean; enabled: boolean };
    openCaptureSettings: () => void;
    restoreBackup: (v:AppState)=>void;
    eraseAll: () => void;
    showToast: (toast: Toast) => void;
    dismissToast: () => void;
  };
}

export const StoreContext = createContext<StoreValue | null>(null);

function phoneLanguage(): Lang {
  try {
    const code = Localization.getLocales()?.[0]?.languageCode;
    return code === 'ar' ? 'ar' : 'en';
  } catch {
    return 'en';
  }
}

function initialState(): AppState {
  const state = createSeedState({ name: '', country: 'EG', currency: 'EGP' });
  return { ...state, settings: { ...state.settings, lang: phoneLanguage() } };
}

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

/** Money taken out ends up as cash in hand, when there is a cash account to hold it. */
export function cashFor(accounts: Account[], from: string): string | undefined {
  return accounts.find((account) => account.kind === 'cash' && account.id !== from)?.id;
}

function landing(input: NewTxnInput, accounts: Account[], from: string): string | undefined {
  return input.toAccountId === undefined ? cashFor(accounts, from) : input.toAccountId ?? undefined;
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(initialState);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [unreadable, setUnreadable] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let raw: string | null;
      try {
        raw = await loadText(STORAGE_KEY);
      } catch {
        // Starting empty here would save the empty state over everything he recorded.
        if (!cancelled) setUnreadable(true);
        return;
      }
      if (cancelled) return;
      setUnreadable(false);
      try {
        if (raw) {
          const parsed = JSON.parse(raw) as AppState;
          if (!parsed || parsed.version !== 1 || !parsed.settings) throw new Error('Not a record this version knows');
          {
            const base = initialState();
            setState({
              ...base,
              ...parsed,
              settings: { ...base.settings, ...parsed.settings },
              captures: Array.isArray(parsed.captures) ? parsed.captures.filter((item) => /^[a-f0-9]{64}$/.test(item?.id)) : [],
              supplyItems: Array.isArray(parsed.supplyItems) ? parsed.supplyItems : [],
              supplyEvents: Array.isArray(parsed.supplyEvents) ? parsed.supplyEvents : [],
              recurring: Array.isArray(parsed.recurring) ? parsed.recurring : [],
              captureSeen: Array.isArray(parsed.captureSeen) ? parsed.captureSeen : [],
              captureSignatures: Array.isArray(parsed.captureSignatures) ? parsed.captureSignatures : [],
              alertsSeen: Array.isArray(parsed.alertsSeen) ? parsed.alertsSeen : [],
            });
          }
        }
      } catch {
        // It cannot be used, so the app starts fresh, but what was there is put aside first.
        if (raw) await saveText(BROKEN_KEY, raw).catch(() => undefined);
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt]);
  const reload = useCallback(() => setAttempt((count) => count + 1), []);

  useEffect(() => {
    if (!ready) return;
    const save = () => {
      saveTimer.current = null;
      saveText(STORAGE_KEY, JSON.stringify(state))
        .then(() => { if (state.captureSeen.length) acknowledgePayments(state.captureSeen); })
        .catch(() => undefined);
    };
    saveTimer.current = setTimeout(save, 200);
    // Leaving the app right after saving must not lose what was saved.
    const leaving = NativeState.addEventListener('change', (next) => {
      if (next === 'active' || !saveTimer.current) return;
      clearTimeout(saveTimer.current);
      save();
    });
    return () => {
      leaving.remove();
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [state, ready]);

  const lang = state.settings.lang;
  const t = useMemo(() => makeT(lang), [lang]);
  const backupNotice=backupNoticeAt(state)?.getTime();
  useEffect(()=>{if(ready)syncNotices(state,t);},[ready,state.recurring,state.settings.dailyReminder,backupNotice,t]);
  useEffect(()=>{if(!ready||Platform.OS==='web')return;const listener=NativeState.addEventListener('change',s=>{if(s==='active')syncNotices(state,t);});return ()=>listener.remove();},[ready,state.recurring,state.settings.dailyReminder,backupNotice,t]);
  const budgetPending=useRef(new Set<string>());
  useEffect(()=>{
    if(!ready||!state.settings.budgetAlerts||!state.settings.budgetPush||Platform.OS==='web')return;
    const month=monthKey(new Date());
    for(const {budget,ratio} of budgetUsage(state,month)){
      const level=ratio>=1?'over':ratio*100>=(budget.alertAt??state.settings.alertAt)?'warn':null;
      if(!level)continue;
      const key=`push:${month}:${budget.id}:${level}`;
      if(state.alertsSeen.includes(key)||budgetPending.current.has(key))continue;
      budgetPending.current.add(key);
      void sendBudgetNotice(t(level==='over'?'overBudgetTitle':'budgetAlertTitle'),t('budgetPushBody')).then(sent=>{
        budgetPending.current.delete(key);
        if(sent)setState(current=>current.alertsSeen.includes(key)?current:{...current,alertsSeen:[...current.alertsSeen,key]});
      });
    }
  },[ready,state.settings,state.budgets,state.txns,state.alertsSeen,t]);
  // The second argument is the currency the amount was recorded in, never the currency
  // to print. Everything prints in the settings currency, converted when it differs.
  const money = useCallback(
    (value: number, recordedIn?: CurrencyCode, opts?: { decimals?: number; bare?: boolean; signed?: boolean }) =>
      formatMoney(
        recordedIn && recordedIn !== state.settings.currency ? convert(value, recordedIn, state.settings.currency) : value,
        state.settings.currency,
        lang,
        opts
      ),
    [lang, state.settings.currency]
  );
  const num = useCallback((value: number, decimals = 2) => formatNumber(value, decimals), []);

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Read when it plays, so a message queued before the switch was turned off stays quiet.
  const audible = useRef(true);
  audible.current = state.settings.appSounds !== false;
  const sound = useCallback((name: SoundName) => { if (audible.current) playSound(name); }, []);

  const showToast = useCallback((next: Toast) => {
    const { undo } = next;
    sound(next.sound ?? ({ done: 'done', info: 'done', warn: 'alert', danger: 'over' } as const)[next.tone]);
    const id = Date.now();
    setToast(undo ? { ...next, id, undo: () => { sound('undone'); undo(); } } : { ...next, id });
    // One timer, so an older message cannot take a newer one off the screen.
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), next.undo ? UNDO_MS : 4200);
  }, [sound]);

  const dismissToast = useCallback(() => setToast(null), []);

  const completeOnboarding = useCallback<StoreValue['actions']['completeOnboarding']>((input) => {
    setState((prev) => {
      const seeded = createSeedState({
        name: input.name.trim(),
        country: input.country,
        currency: input.currency,
      });
      return {
        ...seeded,
        settings: {
          ...seeded.settings,
          lang: input.lang,
          country: input.country,
          currency: input.currency,
          name: input.name.trim(),
          onboarded: true,
        },
      };
    });
  }, []);

  const setLang = useCallback((next: Lang) => {
    setState((prev) => ({ ...prev, settings: { ...prev.settings, lang: next } }));
  }, []);

  const setCountry = useCallback((country: CountryCode, currency?: CurrencyCode) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        country,
        currency: currency ?? currencyForCountry(country),
      },
    }));
  }, []);

  const setBaseCurrency = useCallback((currency: CurrencyCode) => {
    setState((prev) => ({ ...prev, settings: { ...prev.settings, currency } }));
  }, []);

  // Every screen shows one currency. Changing it either converts the amounts already
  // recorded or keeps their numbers and only relabels them, and nothing else in the app
  // may hold a second idea of what currency to print.
  const changeCurrency = useCallback((next: CurrencyCode, mode: 'convert' | 'relabel') => {
    setState((prev) => {
      const from = prev.settings.currency;
      if (from === next) return prev;
      const value = (amount: number, currency: CurrencyCode) =>
        mode === 'convert' && currency === from ? Number(convert(amount, from, next).toFixed(2)) : amount;
      const code = (currency: CurrencyCode) => (currency === from ? next : currency);
      return {
        ...prev,
        settings: { ...prev.settings, currency: next },
        accounts: prev.accounts.map((account) => ({ ...account, opening: value(account.opening, account.currency), currency: code(account.currency) })),
        txns: prev.txns.map((txn) => ({ ...txn, amount: value(txn.amount, txn.currency), currency: code(txn.currency) })),
        budgets: prev.budgets.map((budget) => ({ ...budget, amount: value(budget.amount, budget.currency), currency: code(budget.currency) })),
        goals: prev.goals.map((goal) => ({ ...goal, target: value(goal.target, goal.currency), saved: value(goal.saved, goal.currency), currency: code(goal.currency) })),
        recurring: prev.recurring.map((rule) => ({ ...rule, amount: value(rule.amount, rule.currency), currency: code(rule.currency) })),
        household: { ...prev.household, budget: value(prev.household.budget, prev.household.currency), currency: code(prev.household.currency) },
        captures: (prev.captures ?? []).map((draft) => ({ ...draft, amount: value(draft.amount, draft.currency), currency: code(draft.currency) })),
        supplyEvents: (prev.supplyEvents ?? []).map((event) => event.cost !== undefined && event.currency ? { ...event, cost: value(event.cost, event.currency), currency: code(event.currency) } : event),
      };
    });
  }, []);

  const setAvatar = useCallback((uri: string | null) => {
    setState((prev) => ({ ...prev, settings: { ...prev.settings, avatar: uri ?? undefined } }));
  }, []);

  const setTheme = useCallback((theme: 'system' | 'light' | 'dark') => {
    setState((prev) => ({ ...prev, settings: { ...prev.settings, theme } }));
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  }, []);

  const addTxn = useCallback<StoreValue['actions']['addTxn']>(
    (input) => {
      const accountId = input.accountId ?? state.accounts[0]?.id ?? 'acc_bank';
      const account = state.accounts.find((a) => a.id === accountId);
      const created: Txn = {
        id: uid('txn'),
        amount: Math.abs(input.amount),
        currency: input.currency ?? account?.currency ?? state.settings.currency,
        kind: input.kind ?? 'expense',
        category: input.category,
        accountId,
        note: input.note?.trim() ?? '',
        merchant: input.merchant?.trim() || undefined,
        date: input.date ?? isoDate(new Date()),
        source: input.source ?? 'manual',
        createdAt: Date.now(),
        household: input.household || undefined,
        toAccountId: input.kind === 'withdrawal' ? landing(input, state.accounts, accountId) : undefined,
      };

      // The alert goes with it, so the same limit can warn again.
      const alerted = state.alertsSeen;
      const undo = () => setState((prev) => ({ ...prev, alertsSeen: prev.alertsSeen.filter((key) => alerted.includes(key)), txns: prev.txns.filter((txn) => txn.id !== created.id) }));
      showToast({
        tone: 'done',
        title: t('savedAmount', { amount: formatMoney(created.amount, created.currency, lang) }),
        icon: created.kind === 'income' ? 'tray-arrow-down' : undefined,
        sound: created.kind === 'income' ? 'income' : 'spend',
        undo,
      });

      setState((prev) => {
        const next: AppState = { ...prev, txns: [created, ...prev.txns] };
        if (prev.settings.budgetAlerts && created.kind === 'expense') {
          const month = monthKey(created.date);
          const usage = budgetUsage(next, month).find((u) => u.budget.category === created.category);
          if (usage) {
            const threshold = usage.budget.alertAt ?? next.settings.alertAt;
            const level = usage.ratio >= 1 ? 'over' : usage.ratio * 100 >= threshold ? 'warn' : null;
            const key = level ? `${month}:${usage.budget.id}:${level}` : '';
            if (level && !next.alertsSeen.includes(key)) {
              const category = t(`cat.${created.category}` as TKey);
              const body =
                level === 'over'
                  ? t('overBudgetBody', {
                      category,
                      amount: formatMoney(Math.abs(usage.remaining), next.settings.currency, next.settings.lang),
                    })
                  : t('budgetAlertBody', {
                      category,
                      percent: Math.round(usage.ratio * 100),
                    });
              setTimeout(
                () =>
                  showToast({
                    tone: level === 'over' ? 'danger' : 'warn',
                    title: t(level === 'over' ? 'overBudgetTitle' : 'budgetAlertTitle'),
                    body,
                    undo,
                  }),
                // After the coin of the saved amount has been heard.
                600
              );
              return { ...next, alertsSeen: [...next.alertsSeen, key] };
            }
          }
        }
        return next;
      });

      return created;
    },
    [showToast, state.accounts, state.alertsSeen, state.settings.currency, lang, t]
  );

  const removeTxn = useCallback((id: string) => {
    const gone = state.txns.find((txn) => txn.id === id);
    if (!gone) return;
    setState((prev) => ({ ...prev, txns: prev.txns.filter((txn) => txn.id !== id) }));
    const name = gone.merchant || gone.note || t(gone.kind === 'withdrawal' ? 'withdrawal' : `cat.${gone.category}`);
    showToast({
      tone: 'info', icon: 'trash-can-outline', sound: 'removed',
      title: t('removed', { name: `\u2068${name}\u2069` }),
      body: formatMoney(gone.amount, gone.currency, lang),
      undo: () => setState((prev) => (prev.txns.some((txn) => txn.id === id) ? prev : { ...prev, txns: [gone, ...prev.txns] })),
    });
  }, [state.txns, showToast, lang, t]);

  const upsertBudget = useCallback<StoreValue['actions']['upsertBudget']>((input) => {
    setState((prev) => {
      const existing = input.id ? prev.budgets.find((b) => b.id === input.id) : prev.budgets.find((b) => b.category === input.category);
      if (existing) {
        return {
          ...prev,
          // One budget to a category: moving this one onto another's takes its place.
          budgets: prev.budgets.filter((b) => b.id === existing.id || b.category !== input.category).map((b) =>
            b.id === existing.id
              ? { ...b, amount: input.amount, currency: prev.settings.currency, category: input.category, alertAt: input.alertAt ?? b.alertAt }
              : b
          ),
        };
      }
      const budget: Budget = {
        id: uid('bud'),
        category: input.category,
        amount: input.amount,
        currency: prev.settings.currency,
        alertAt: input.alertAt ?? prev.settings.alertAt,
      };
      return { ...prev, budgets: [...prev.budgets, budget] };
    });
  }, []);

  const removeBudget = useCallback((id: string) => {
    setState((prev) => ({ ...prev, budgets: prev.budgets.filter((b) => b.id !== id) }));
  }, []);

  const addGoal = useCallback<StoreValue['actions']['addGoal']>((input) => {
    setState((prev) => ({
      ...prev,
      goals: [
        {
          id: uid('goal'),
          name: input.name,
          emoji: input.emoji ?? '🎯',
          target: input.target,
          saved: input.saved ?? 0,
          currency: prev.settings.currency,
        },
        ...prev.goals,
      ],
    }));
  }, []);

  const contributeToGoal = useCallback((id: string, amount: number) => {
    const goal = state.goals.find((g) => g.id === id);
    if (!goal) return;
    const currency = state.settings.currency;
    const saved = Math.max(0, goal.saved + convert(amount, currency, goal.currency));
    const put = (value: number) => setState((prev) => ({ ...prev, goals: prev.goals.map((g) => (g.id === id ? { ...g, saved: value } : g)) }));
    put(saved);
    const reached = goal.saved < goal.target && saved >= goal.target;
    showToast({
      tone: 'done',
      icon: 'target',
      sound: reached ? 'reached' : 'saved',
      title: reached ? t('goalReached') : t('goalAdded', { amount: formatMoney(amount, currency, lang) }),
      body: goal.name,
      undo: () => put(goal.saved),
    });
  }, [state.goals, state.settings.currency, lang, showToast, t]);

  const removeGoal = useCallback((id: string) => {
    const gone = state.goals.find((g) => g.id === id);
    if (!gone) return;
    setState((prev) => ({ ...prev, goals: prev.goals.filter((g) => g.id !== id) }));
    showToast({ tone: 'info', icon: 'trash-can-outline', sound: 'removed', title: t('removed', { name: `\u2068${gone.name}\u2069` }), undo: () => setState((prev) => ({ ...prev, goals: [gone, ...prev.goals] })) });
  }, [state.goals, showToast, t]);

  const addAccount = useCallback<StoreValue['actions']['addAccount']>((input) => {
    const palette = ['#0E7A45', '#2E7DE0', '#E84F93', '#5E45CF', '#D97400'];
    setState((prev) => ({
      ...prev,
      accounts: [
        ...prev.accounts,
        {
          id: uid('acc'),
          name: input.name,
          kind: input.kind,
          currency: input.currency,
          opening: input.opening,
          color: palette[prev.accounts.length % palette.length],
        },
      ],
    }));
  }, []);

  const removeAccount = useCallback((id: string) => {
    sound('removed');
    setState((prev) => {
      const accounts = prev.accounts.filter((a) => a.id !== id);
      const heir = accounts[0]?.id;
      return {
        ...prev,
        accounts,
        txns: prev.txns.filter((t) => t.accountId !== id).map((t) => (t.toAccountId === id ? { ...t, toAccountId: undefined } : t)),
        // A bill still has to be paid, from an account that exists.
        recurring: heir ? prev.recurring.map((rule) => (rule.accountId === id ? { ...rule, accountId: heir } : rule)) : prev.recurring,
      };
    });
  }, [sound]);

  const updateHousehold = useCallback((patch: Partial<Household>) => {
    setState((prev) => ({ ...prev, household: { ...prev.household, ...patch } }));
  }, []);

  const addMember = useCallback((name: string) => {
    setState((prev) => {
      const members: Member[] = [...prev.household.members, { id: uid('mem'), name, share: 0 }];
      const even = 1 / members.length;
      return {
        ...prev,
        household: { ...prev.household, members: members.map((m) => ({ ...m, share: Number(even.toFixed(2)) })) },
      };
    });
  }, []);

  const removeMember = useCallback((id: string) => {
    const before = state.household.members;
    const gone = before.find((m) => m.id === id);
    if (!gone) return;
    showToast({ tone: 'info', icon: 'trash-can-outline', sound: 'removed', title: t('removed', { name: `\u2068${gone.name}\u2069` }), undo: () => setState((prev) => ({ ...prev, household: { ...prev.household, members: before } })) });
    setState((prev) => {
      const members = prev.household.members.filter((m) => m.id !== id);
      const even = members.length ? 1 / members.length : 0;
      return {
        ...prev,
        household: { ...prev.household, members: members.map((m) => ({ ...m, share: Number(even.toFixed(2)) })) },
      };
    });
  }, [state.household.members, showToast, t]);

  const addSupply = useCallback<StoreValue['actions']['addSupply']>((input) => {
    const name = input.name.trim(), unit = input.unit.trim();
    if (!name || !unit || ![input.lowAt, input.target, input.initial].every((n) => Number.isFinite(n) && n >= 0 && n <= 1_000_000) || input.target <= input.lowAt) return false;
    if (state.supplyItems.some((item) => item.name.toLocaleLowerCase() === name.toLocaleLowerCase())) return false;
    const at = Date.now();
    const item: SupplyItem = { id: uid('supply'), name, unit, lowAt: input.lowAt, target: input.target, createdAt: at };
    const event: SupplyEvent = { id: uid('stock'), itemId: item.id, at, kind: 'initial', quantity: input.initial };
    setState((prev) => ({ ...prev, supplyItems: [...prev.supplyItems, item], supplyEvents: input.initial > 0 ? [...prev.supplyEvents, event] : prev.supplyEvents }));
    return true;
  }, [state.supplyItems]);

  const moveSupply = useCallback<StoreValue['actions']['moveSupply']>((input) => {
    const item = state.supplyItems.find((entry) => entry.id === input.id);
    const person = input.person.trim();
    if (!item || !person || !Number.isFinite(input.quantity) || input.quantity <= 0 || input.quantity > 1_000_000) return false;
    const previous = supplyStats(item, state.supplyEvents);
    if (input.kind === 'take' && input.quantity > previous.quantity) return false;
    const account = state.accounts.find((entry) => entry.id === input.accountId);
    if (input.cost !== undefined && (input.kind !== 'buy' || !Number.isFinite(input.cost) || input.cost <= 0 || !account)) return false;
    const at = Date.now();
    const event: SupplyEvent = { id: uid('stock'), itemId: item.id, kind: input.kind, quantity: input.quantity, person, at, cost: input.cost, currency: account?.currency };
    const txn: Txn | undefined = input.cost && account ? {
      id: uid('txn'), amount: input.cost, currency: account.currency, kind: 'expense', category: 'groceries',
      accountId: account.id, merchant: item.name, note: '', date: isoDate(new Date(at)), createdAt: at, source: 'manual', household: true,
    } : undefined;
    if (txn) event.txnId = txn.id;
    setState((prev) => {
      if (input.kind === 'take' && input.quantity > supplyStats(item, prev.supplyEvents).quantity) return prev;
      return { ...prev, supplyEvents: [...prev.supplyEvents, event], txns: txn ? [txn, ...prev.txns] : prev.txns };
    });
    if (txn) sound('spend');
    if (input.kind === 'take' && !previous.low && supplyStats(item, [...state.supplyEvents, event]).low) {
      showToast({tone: 'warn', title: t('suppliesLow'), body: item.name});
    }
    return true;
  }, [state.supplyItems, state.supplyEvents, state.accounts, showToast, sound, t]);

  const importSupplies = useCallback((value: string) => {
    const result = mergeSupplyTransfer(value, state.supplyItems, state.supplyEvents);
    if (!result) return null;
    if (result.added) setState((prev) => {
      const fresh = mergeSupplyTransfer(value, prev.supplyItems, prev.supplyEvents);
      return fresh ? { ...prev, supplyItems: fresh.items, supplyEvents: fresh.events } : prev;
    });
    return result.added;
  }, [state.supplyItems, state.supplyEvents]);

  const saveRule = useCallback<StoreValue['actions']['saveRule']>((input,id) => {
    if (!input.title.trim() || !validDay(input.anchor) || !Number.isFinite(input.amount) || input.amount<=0) return;
    const ruleId=id??uid('rule');
    setState(prev=>{
      if(!prev.accounts.some(a=>a.id===input.accountId)) return prev;
      const existing=prev.recurring.find(x=>x.id===ruleId);
      const rule={...input,id:ruleId,nextIndex:existing?.anchor===input.anchor&&existing.frequency===input.frequency?existing.nextIndex:0};
      return {...prev,recurring:[...prev.recurring.filter(x=>x.id!==ruleId),rule]};
    });
  },[]);
  const removeRule=useCallback((id:string)=>{sound('removed');setState(prev=>({...prev,recurring:prev.recurring.filter(x=>x.id!==id)}));},[sound]);
  const resolveRule=useCallback((id:string,index:number,post:boolean)=>{
    const createdAt=Date.now();
    const before=state.recurring.find(x=>x.id===id);
    if(!before||before.nextIndex!==index)return;
    const due=occurrence(before.anchor,before.frequency,index);
    if(post)showToast({
      tone:'done',icon:before.kind==='income'?'tray-arrow-down':undefined,sound:before.kind==='income'?'income':'spend',
      title:t('savedAmount',{amount:formatMoney(before.amount,before.currency,lang)}),body:before.title,
      undo:()=>setState(prev=>({...prev,txns:prev.txns.filter(x=>x.id!==`rec-${id}-${due}`),recurring:prev.recurring.map(x=>x.id===id&&x.nextIndex===index+1?{...x,nextIndex:index}:x)})),
    });
    setState(prev=>{
      const rule=prev.recurring.find(x=>x.id===id);
      if(!rule||rule.nextIndex!==index) return prev;
      const due=occurrence(rule.anchor,rule.frequency,index);
      if(due>isoDate(new Date(createdAt))|| (post&&!prev.accounts.some(a=>a.id===rule.accountId))) return prev;
      const txn:Txn={ id:`rec-${id}-${due}`, amount:rule.amount,currency:rule.currency,kind:rule.kind,category:rule.kind==='income'?'salary':rule.category,accountId:rule.accountId, note:rule.title,date:due,source:'manual',createdAt };
      return {...prev,txns:post&&!prev.txns.some(t=>t.id===txn.id)?[txn,...prev.txns]:prev.txns,recurring:prev.recurring.map(x=>x.id===id?{...x,nextIndex:index+1}:x)};
    });
  },[showToast,state.recurring,lang,t]);

  const syncCaptures = useCallback(() => {
    const incoming = peekPayments();
    if (!incoming.length) return;
    setState((prev) => {
      const seen = new Set([...prev.captureSeen, ...prev.captures.map((item) => item.id)]);
      const next: Capture[] = [];
      let captureSignatures = prev.captureSignatures.filter((item) => Date.now() - item.postedAt < 24 * 60 * 60_000);
      const addedIds: string[] = [];
      for (const draft of incoming) {
        if (seen.has(draft.id)) continue;
        seen.add(draft.id);
        addedIds.push(draft.id);
        const match = matchNewDraft(draft, captureSignatures);
        captureSignatures = match.recent;
        if (match.duplicate) continue;
        next.push({ ...draft, category: draft.kind === 'income' ? (draft.incomeClass === 'salary' || draft.incomeClass === 'personTransfer' ? draft.incomeClass : 'unsortedIncome') : detectCategory(draft.merchant ?? '') ?? 'other' });
      }
      if (!addedIds.length) return prev;
      return {
        ...prev,
        captures: [...next.reverse(), ...prev.captures].slice(0, 200),
        captureSeen: [...prev.captureSeen, ...addedIds].slice(-1000),
        captureSignatures,
      };
    });
  }, []);

  // Tell him once about new drafts, and only when the app is not already in his hand.
  const pendingDrafts = useRef<number | null>(null);
  useEffect(() => {
    if (!ready) return;
    const count = state.captures.length;
    if (pendingDrafts.current === null) { pendingDrafts.current = count; return; }
    const before = pendingDrafts.current;
    pendingDrafts.current = count;
    if (count > before) notifyCaptures(count, state.settings.lang);
  }, [ready, state.captures.length, state.settings.lang]);

  const acceptCapture = useCallback((id: string, input: NewTxnInput) => {
    const txnId = uid('txn');
    const createdAt = Date.now();
    setState((prev) => {
      const capture = prev.captures.find((item) => item.id === id);
      const account = prev.accounts.find((entry) => entry.id === input.accountId);
      if (!capture || !account || !input.currency || !Number.isFinite(input.amount) || input.amount <= 0) return prev;
      const txn: Txn = {
        id: txnId,
        amount: input.amount,
        currency: input.currency,
        kind: input.kind ?? capture.kind,
        category: input.category,
        accountId: account.id,
        note: input.note ?? '',
        merchant: input.merchant?.trim() || undefined,
        date: input.date ?? isoDate(new Date(capture.postedAt)),
        createdAt,
        source: capture.channel,
        household: input.household || undefined,
        toAccountId: input.kind === 'withdrawal' ? landing(input, prev.accounts, account.id) : undefined,
        pot: input.pot?.trim().slice(0, 50) || undefined,
      };
      return { ...prev, txns: [txn, ...prev.txns], captures: prev.captures.filter((item) => item.id !== id) };
    });
  }, []);

  const updateTxn = useCallback((id: string, input: NewTxnInput) => {
    setState((prev) => {
      if (!input.currency || !Number.isFinite(input.amount) || input.amount <= 0 || !prev.accounts.some((a) => a.id === input.accountId)) return prev;
      return { ...prev, txns: prev.txns.map((txn) => {
        if (txn.id !== id) return txn;
        return {
          ...txn, amount: input.amount, currency: input.currency!, kind: input.kind ?? txn.kind, date: input.date ?? txn.date,
          household: input.household || undefined, toAccountId: input.kind === 'withdrawal' ? input.toAccountId ?? undefined : undefined,
          accountId: input.accountId!, category: input.category, note: input.note ?? '',
          merchant: input.merchant?.trim() || undefined, pot: input.pot?.trim().slice(0, 50) || undefined,
        };
      }) };
    });
  }, []);

  const ignoreCapture = useCallback((id: string) => {
    setState((prev) => ({ ...prev, captures: prev.captures.filter((item) => item.id !== id) }));
  }, []);

  const captureStatus = useCallback(() => ({ available: captureAvailable(), enabled: captureEnabled() }), []);

  const openCaptureSettingsAction = useCallback(() => {
    openCaptureSettings();
  }, []);

  const restoreBackup = useCallback((backup:AppState)=>{
    clearPayments();
    // Device credentials and notification consent belong to this installation, not the file.
    setState(prev=>({...backup,settings:{...backup.settings,onboarded:prev.settings.onboarded,appLock:prev.settings.appLock,budgetPush:prev.settings.budgetPush,dailyReminder:undefined,backupReminder:prev.settings.backupReminder,backupSnooze:undefined},recurring:backup.recurring.map(r=>({...r,reminder:false}))}));
  },[]);

  const eraseAll = useCallback(() => {
    clearPayments();
    setState((prev) => ({
      ...createSeedState({
        name: prev.settings.name,
        country: prev.settings.country,
        currency: prev.settings.currency,
      }),
      settings: { ...prev.settings, onboarded: true, lastBackup: undefined, backupSnooze: undefined, recapSeen: undefined },
      budgets: [],
      goals: [],
    }));
  }, []);

  const value = useMemo<StoreValue>(
    () => ({
      state,
      ready,
      unreadable,
      reload,
      lang,
      dir: lang === 'ar' ? 'rtl' : 'ltr',
      isRTL: lang === 'ar',
      t,
      toast,
      money,
      num,
      actions: {
        addSupply,
        moveSupply,
        importSupplies,
        saveRule, removeRule, resolveRule,
        syncCaptures,
        acceptCapture,
        ignoreCapture,
        captureStatus,
        openCaptureSettings: openCaptureSettingsAction,
        completeOnboarding,
        setLang,
        setCountry,
        setBaseCurrency,
        changeCurrency,
        updateSettings,
        setAvatar,
        setTheme,
        addTxn,
        removeTxn,
        updateTxn,
        upsertBudget,
        removeBudget,
        addGoal,
        contributeToGoal,
        removeGoal,
        addAccount,
        removeAccount,
        updateHousehold,
        addMember,
        removeMember,
        restoreBackup,
        eraseAll,
        showToast,
        dismissToast,
      },
    }),
    [
      state, ready, unreadable, reload, lang, t, toast, money, num,
      completeOnboarding, setLang, setCountry, setBaseCurrency, updateSettings, setAvatar, setTheme,
      addTxn, removeTxn, updateTxn, upsertBudget, removeBudget, addGoal, contributeToGoal, removeGoal,
      addAccount, removeAccount, updateHousehold, addMember, removeMember, restoreBackup, eraseAll,
      showToast, dismissToast, addSupply, moveSupply, importSupplies, saveRule, removeRule, resolveRule, syncCaptures, acceptCapture, ignoreCapture, captureStatus, openCaptureSettingsAction,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}

export { toBase };
