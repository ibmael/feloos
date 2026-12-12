import type { SupplyEvent, SupplyItem } from '../types';
import { roundQuantity } from './supplies';

type SharedEvent = Omit<SupplyEvent, 'cost' | 'currency' | 'txnId'>;
const id = (v: unknown): v is string => typeof v === 'string' && /^(supply|stock)_[a-z0-9]{6,32}$/.test(v);
const word = (v: unknown, max: number): v is string => typeof v === 'string' && v.trim() === v && v.length > 0 && v.length <= max && !/[\u0000-\u001f\u007f]/.test(v);
const quantity = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1_000_000 && roundQuantity(v) === v;
const time = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v > 0 && v <= Date.now() + 86_400_000;
const itemRecord = (i: SupplyItem) => ({id: i.id, name: i.name, unit: i.unit, lowAt: i.lowAt, target: i.target, createdAt: i.createdAt});
const eventRecord = (e: SharedEvent) => ({id: e.id, itemId: e.itemId, at: e.at, kind: e.kind, quantity: e.quantity, person: e.person});

export function makeSupplyTransfer(items: SupplyItem[], events: SupplyEvent[]) {
  return JSON.stringify({ type: 'feloos-stock-v1', items: items.map(itemRecord), events: events.map(eventRecord) });
}

export function mergeSupplyTransfer(value: string, localItems: SupplyItem[], localEvents: SupplyEvent[]) {
  if (value.length > 500_000) return null;
  try {
    const parsed = JSON.parse(value);
    if (parsed?.type !== 'feloos-stock-v1' || !Array.isArray(parsed.items) || !Array.isArray(parsed.events) || parsed.items.length > 500 || parsed.events.length > 5000) return null;
    const names = new Map(localItems.map((item) => [item.name.toLocaleLowerCase(), item.id]));
    const items = new Map(localItems.map((item) => [item.id, item]));
    const events = new Map(localEvents.map((event) => [event.id, event]));
    for (const raw of parsed.items) {
      if (!raw || !id(raw.id) || !word(raw.name, 50) || !word(raw.unit, 15) || !quantity(raw.lowAt) || !quantity(raw.target) || raw.target <= raw.lowAt || !time(raw.createdAt)) return null;
      const item = itemRecord(raw);
      const existing = items.get(item.id);
      const key = item.name.toLocaleLowerCase();
      if ((names.has(key) && names.get(key) !== item.id) || (existing && JSON.stringify(itemRecord(existing)) !== JSON.stringify(item))) return null;
      names.set(key, item.id);
      items.set(item.id, item);
    }
    for (const raw of parsed.events) {
      if (!raw || !id(raw.id) || !id(raw.itemId) || !items.has(raw.itemId) || !time(raw.at) || !quantity(raw.quantity) || raw.quantity <= 0 || !['initial','buy','take'].includes(raw.kind) || (raw.kind !== 'initial' && !word(raw.person, 50))) return null;
      const event = eventRecord(raw);
      const existing = events.get(event.id);
      if (existing && JSON.stringify(eventRecord(existing)) !== JSON.stringify(event)) return null;
      if (!existing) events.set(event.id, event);
    }
    const balances = new Map<string, number>();
    const byTime = [...events.values()].sort((a,b) => a.at - b.at || Number(a.kind === 'take') - Number(b.kind === 'take') || a.id.localeCompare(b.id));
    for (const event of byTime) {
      const balance = roundQuantity((balances.get(event.itemId) ?? 0) + event.quantity * (event.kind === 'take' ? -1 : 1));
      if (balance < 0) return null;
      balances.set(event.itemId, balance);
    }
    return { items: [...items.values()], events: byTime, added: items.size - localItems.length + events.size - localEvents.length };
  } catch { return null; }
}
