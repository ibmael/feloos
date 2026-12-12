import { requireNativeModule } from 'expo';

export interface PaymentDraft {
  id: string;
  postedAt: number;
  channel: 'sms' | 'notification';
  amount: number;
  currency: 'EGP' | 'SAR' | 'AED' | 'EUR';
  kind: 'expense' | 'income';
  merchant: string | null;
  source: string;
  card: string | null;
  incomeClass?: 'salary' | 'personTransfer' | 'unsortedIncome' | null;
}
interface NativeNotificationCapture {
  isEnabled(): boolean;
  openSettings(): void;
  peek(): string;
  acknowledge(ids: string[]): void;
  clear(): void;
}
function load(): NativeNotificationCapture | null {
  try { return requireNativeModule('NotificationCapture'); } catch { return null; }
}
export function captureAvailable() { return load() !== null; }
export function captureEnabled() {
  try { return load()?.isEnabled() ?? false; } catch { return false; }
}
export function openCaptureSettings() {
  try { load()?.openSettings(); } catch { /* Manual entry remains available. */ }
}
export function peekPayments(): PaymentDraft[] {
  try {
    const items: unknown = JSON.parse(load()?.peek() ?? '[]');
    if (!Array.isArray(items)) return [];
    return items.filter((d): d is PaymentDraft => Boolean(d && typeof d === 'object' && /^[0-9a-f]{64}$/.test(d.id)
      && Number.isFinite(d.amount) && d.amount > 0 && Number.isFinite(d.postedAt)
      && ['EGP','SAR','AED','EUR'].includes(d.currency) && ['income','expense'].includes(d.kind)
      && ['sms','notification'].includes(d.channel) && typeof d.source === 'string' && (d.merchant === null || typeof d.merchant === 'string')
      && (d.card === null || typeof d.card === 'string')));
  } catch { return []; }
}
export function acknowledgePayments(ids: string[]) {
  try { load()?.acknowledge(ids); } catch { /* The queue is safe to retry. */ }
}
export function clearPayments() {
  try { load()?.clear(); } catch { /* No active Android listener. */ }
}
