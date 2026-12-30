import {z} from 'zod';
import type {AppState} from '../types';
import {CATEGORIES} from './categories';
import {validDay} from './recurring';
const num=z.number().finite();const positive=num.positive();const text=z.string().max(2048);const id=z.string().min(1).max(160);const day=z.string().refine(validDay);const currency=z.enum(['EGP','SAR','AED','EUR']);const category=z.custom<AppState['txns'][number]['category']>(v=>CATEGORIES.some(c=>c.id===v));const kind=z.enum(['expense','income','withdrawal']);const timestamp=num.int().nonnegative();const arr=<T extends z.ZodType>(s:T)=>z.array(s).max(100000);
const capture=z.object({id,channel:z.enum(['sms','notification']),amount:positive,currency,kind:z.enum(['expense','income']),merchant:text.nullable(),category,card:text.nullable(),source:text,postedAt:timestamp});
const state=z.object({
 version:z.literal(1),settings:z.object({lang:z.enum(['en','ar']),country:z.enum(['EG','SA','AE','DE']),currency,name:text,budgetAlerts:z.boolean(),budgetPush:z.boolean().optional(),appLock:z.boolean().optional(),startSound:z.boolean().optional(),appSounds:z.boolean().optional(),lastBackup:timestamp.optional(),backupSnooze:timestamp.optional(),backupReminder:z.boolean().optional(),recapSeen:z.string().regex(/^\d{4}-\d{2}$/).optional(),dailyReminder:z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).optional(),alertAt:num.min(0).max(100),onboarded:z.boolean(),avatar:z.string().max(4_000_000).regex(/^data:image\/(?:png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/).optional(),theme:z.enum(['light','dark','system']).optional()}),
 accounts:arr(z.object({id,name:text,kind:z.enum(['bank','wallet','cash','card']),currency,opening:num,color:z.string().regex(/^#[\da-f]{6}$/i)})),
 txns:arr(z.object({id,amount:positive,currency,kind,category,accountId:id,toAccountId:id.optional(),note:text,merchant:text.optional(),date:day,source:z.enum(['manual','voice','sms','notification','sample','receipt']),createdAt:timestamp,household:z.boolean().optional(),pot:text.optional()})),
 budgets:arr(z.object({id,category,amount:positive,currency,alertAt:num.min(0).max(100)})),
 goals:arr(z.object({id,name:text,emoji:text,target:positive,saved:num.nonnegative(),currency,deadline:day.optional()})),
 recurring:arr(z.object({id,title:text,amount:positive,currency,kind:z.enum(['expense','income']),category,accountId:id,anchor:day,frequency:z.enum(['weekly','monthly','yearly']),nextIndex:num.int().min(0).max(20000),reminder:z.boolean()})),
 household:z.object({enabled:z.boolean(),name:text,budget:num.nonnegative(),currency,members:arr(z.object({id,name:text,share:num.min(0).max(1)}))}),
 supplyItems:arr(z.object({id,name:text,unit:text,lowAt:num.nonnegative(),target:positive,createdAt:timestamp})),
 supplyEvents:arr(z.object({id,itemId:id,at:timestamp,kind:z.enum(['initial','buy','take']),quantity:positive,person:text.optional(),cost:positive.optional(),currency:currency.optional(),txnId:id.optional()})),
 alertsSeen:arr(text),captures:arr(capture),captureSeen:arr(id),captureSignatures:arr(z.object({id,channel:z.enum(['sms','notification']),matchKey:text,postedAt:timestamp,paired:z.boolean()})),
});
const envelope=z.object({format:z.literal('feloos-backup'),schema:z.literal(1),exportedAt:z.string(),state});
export const MAX_BACKUP=24_000_000;
export function makeBackup(s:AppState){return JSON.stringify({format:'feloos-backup',schema:1,exportedAt:new Date().toISOString(),state:s});}
export function parseBackup(raw:string):AppState|null{if(raw.length>MAX_BACKUP)return null;try{const val=envelope.safeParse(JSON.parse(raw));if(!val.success)return null;const s=val.data.state;for(const list of [s.accounts,s.txns,s.budgets,s.goals,s.recurring,s.supplyItems,s.supplyEvents,s.captures,s.household.members])if(new Set(list.map(x=>x.id)).size!==list.length)return null;return s;}catch{return null;}}
const csvCell=(v:unknown)=>{const s=String(v??'');return '"'+(typeof v==='string'&&/^[\s\u200e\u200f]*[=+\-@\t\r\n]/.test(s)?"'"+s:s).replace(/"/g,'""')+'"';};
export function makeCsv(s:AppState){const accounts=new Map(s.accounts.map(x=>[x.id,x.name]));return '\ufeff'+[['Date','Kind','Amount','Currency','Category','Account','Merchant','Note','Pot','Source'],...s.txns.map(x=>[x.date,x.kind,x.amount,x.currency,x.category,accounts.get(x.accountId)??x.accountId,x.merchant,x.note,x.pot,x.source])].map(row=>row.map(csvCell).join(',')).join('\r\n');}
