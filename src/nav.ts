export type Route =
  | 'home'
  | 'reports'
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
  go: (route: Route, captureId?: string) => void;
  back: () => void;
  route: Route;
}
