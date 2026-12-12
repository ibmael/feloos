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
  | 'ask'
  | 'capture'
  | 'capture-review'
  | 'receipt';

export interface Nav {
  go: (route: Route, captureId?: string) => void;
  back: () => void;
  route: Route;
}
