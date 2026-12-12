import type { CaptureSignature } from '../types';
import type { PaymentDraft } from 'notification-capture';

const WINDOW = 2 * 60_000;
const norm = (value: string) => value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function matchNewDraft(draft: PaymentDraft, recent: CaptureSignature[]): { duplicate: boolean; recent: CaptureSignature[] } {
  // A similar amount alone is not enough to hide a real purchase. Pair across channels only,
  // one-to-one, and require the issuer and transaction details to agree.
  const merchant = norm(draft.merchant ?? '');
  if (!draft.card || !merchant) return { duplicate: false, recent };
  const matchKey = JSON.stringify([draft.source, draft.currency, draft.kind, draft.amount, draft.card, merchant]);
  const candidates = recent.filter((event) => !event.paired && event.channel !== draft.channel
    && matchKey === event.matchKey && Math.abs(event.postedAt - draft.postedAt) <= WINDOW);
  if (candidates.length === 1) {
    return { duplicate: true, recent: recent.map((event) => event.id === candidates[0].id ? { ...event, paired: true } : event) };
  }
  return { duplicate: false, recent: [...recent, { id: draft.id, channel: draft.channel, matchKey, postedAt: draft.postedAt, paired: false }].slice(-300) };
}
