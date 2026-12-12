import type { SupplyEvent, SupplyItem } from '../types';

export const roundQuantity = (n: number) => Math.round(n * 1000) / 1000;

export function supplyStats(item: SupplyItem, events: SupplyEvent[], now = Date.now()) {
  const items = events.filter((event) => event.itemId === item.id);
  const quantity = roundQuantity(items.reduce((sum, event) => sum + (event.kind === 'take' ? -event.quantity : event.quantity), 0));
  const days = Math.min(14, Math.max(1, Math.ceil((now - item.createdAt) / 86_400_000)));
  const taken = items.filter((event) => event.kind === 'take' && event.at >= now - 14 * 86_400_000 && event.at <= now)
    .reduce((sum, event) => sum + event.quantity, 0);
  const rate = taken / days;
  return { quantity, low: quantity <= item.lowAt, toBuy: roundQuantity(Math.max(0, item.target - quantity)), rate, days };
}
