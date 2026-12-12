import { en, type Dict } from './en';
import { ar } from './ar';

export type Lang = 'en' | 'ar';
export type TKey = keyof Dict;
export type Vars = Record<string, string | number>;

const dicts: Record<Lang, Dict> = { en, ar };

export function interpolate(template: string, vars?: Vars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match
  );
}

export function makeT(lang: Lang) {
  const dict = dicts[lang] ?? en;
  return (key: TKey, vars?: Vars): string => interpolate(dict[key] ?? en[key] ?? String(key), vars);
}

export function listOf(lang: Lang) {
  return (key: TKey): string[] => {
    const value = dicts[lang][key] ?? en[key];
    return Array.isArray(value) ? value : [];
  };
}

export type T = ReturnType<typeof makeT>;

export { en, ar };
