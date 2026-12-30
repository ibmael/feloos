import type { Txn } from '../types';
export const searchKey = (s: string) => s.normalize('NFKC').toLocaleLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[إأآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[٠-٩]/g, c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).trim();
export function filterTransactions(txns: Txn[], f: {text:string; category:string; account:string; kind:string; from:string; to:string; pot:string}, label:(t:Txn)=>string) {
 const terms = searchKey(f.text).split(/\s+/).filter(Boolean);
 return txns.filter(t => (!f.category || t.category===f.category) && (!f.account || t.accountId===f.account) && (!f.kind || t.kind===f.kind) && (!f.from || t.date>=f.from) && (!f.to || t.date<=f.to) && (!f.pot || (f.pot==='personal' ? !t.pot : `pot:${t.pot}`===f.pot)) && (!terms.length || terms.every(w=>searchKey([t.note,t.merchant,t.pot,t.amount,label(t)].filter(Boolean).join(' ')).includes(w)))).sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt-a.createdAt);
}
