import {fromISO,isoDate} from './dates';
export type Frequency='weekly'|'monthly'|'yearly';
export function validDay(s:string){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&s>='2000-01-01'&&s<='2199-12-31'&&isoDate(fromISO(s))===s;}
export function occurrence(anchor:string, frequency:Frequency, index:number):string {
 const start=fromISO(anchor);
 if(frequency==='weekly') return isoDate(new Date(start.getFullYear(),start.getMonth(),start.getDate()+7*index));
 const first=new Date(start.getFullYear(),start.getMonth()+(frequency==='monthly'?index:12*index),1);
 return isoDate(new Date(first.getFullYear(),first.getMonth(),Math.min(start.getDate(),new Date(first.getFullYear(),first.getMonth()+1,0).getDate())));
}
