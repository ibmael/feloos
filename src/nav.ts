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
  | 'receipt';

export interface Nav {
  go: (route: Route) => void;
  back: () => void;
  route: Route;
}
