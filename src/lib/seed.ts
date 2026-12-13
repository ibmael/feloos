import type { AppState, Account } from '../types';
import type { CountryCode, CurrencyCode } from './money';
import { CURRENCIES, currencyForCountry } from './money';

/**
 * A fresh install starts empty: three accounts with nothing in them, no
 * transactions, no budgets, no goals. Everything in the app is the user's own.
 */
export function buildAccounts(country: CountryCode, base: CurrencyCode): Account[] {
  const bank = country === 'DE' ? 'N26' : country === 'SA' ? 'Al Rajhi' : country === 'AE' ? 'Emirates NBD' : 'CIB';
  const wallet = country === 'DE' ? 'PayPal' : country === 'SA' ? 'STC Pay' : country === 'AE' ? 'e& money' : 'Vodafone Cash';
  return [
    { id: 'acc_bank', name: bank, kind: 'bank', currency: base, opening: 0, color: '#0E7490' },
    { id: 'acc_cash', name: 'Cash', kind: 'cash', currency: base, opening: 0, color: '#5B7FD4' },
    { id: 'acc_wallet', name: wallet, kind: 'wallet', currency: base, opening: 0, color: '#C2607E' },
  ];
}

export function createSeedState(params: {
  name: string;
  country: CountryCode;
  currency: CurrencyCode;
}): AppState {
  const { name, country, currency } = params;
  return {
    version: 1,
    settings: {
      lang: 'en',
      country,
      currency,
      name,
      budgetAlerts: true,
      alertAt: 80,
      onboarded: false,
    },
    accounts: buildAccounts(country, currency),
    txns: [],
    budgets: [],
    recurring: [],
    goals: [],
    household: {
      enabled: false,
      name: 'Home',
      budget: 0,
      currency,
      members: [{ id: 'mem_you', name, share: 1 }],
    },
    alertsSeen: [],
    supplyItems: [],
    supplyEvents: [],
    captures: [],
    captureSeen: [],
    captureSignatures: [],
  };
}

export function currencyFor(country: CountryCode): CurrencyCode {
  return currencyForCountry(country) ?? CURRENCIES.EGP.code;
}
