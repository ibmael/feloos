import {Platform} from 'react-native';
import * as N from 'expo-notifications';
import type {AppState} from '../types';
import type {T} from '../i18n';
import {fromISO} from './dates';
import {occurrence} from './recurring';
const channel='feloos-local';
const prefix='feloos-planned:';
const isNative=Platform.OS==='android'||Platform.OS==='ios';
if(isNative) N.setNotificationHandler({handleNotification:async()=>({shouldShowBanner:true,shouldShowList:true,shouldPlaySound:false,shouldSetBadge:false})});
async function setup(){if(Platform.OS==='android') await N.setNotificationChannelAsync(channel,{name:'Feloos reminders',importance:N.AndroidImportance.DEFAULT,lockscreenVisibility:N.AndroidNotificationVisibility.PRIVATE});}
export async function allowNotices(){if(!isNative)return false;try{await setup();const current=await N.getPermissionsAsync();return current.granted||(await N.requestPermissionsAsync()).granted;}catch{return false;}}
async function schedule(state:AppState,t:T){
 if(!isNative)return;
 const granted=(await N.getPermissionsAsync()).granted;
 const desired=new Map<string,{title:string;body:string; trigger:N.NotificationTriggerInput}>();
 const lang=state.settings.lang;
 if(granted){
  await setup();
  for(const r of state.recurring.filter(x=>x.reminder).slice(0,40)){
   let sent=0;
   const now=new Date();const anchor=fromISO(r.anchor);
   const months=(now.getFullYear()-anchor.getFullYear())*12+now.getMonth()-anchor.getMonth();
   const rough=r.frequency==='weekly'?Math.floor((now.getTime()-anchor.getTime())/(7*864e5)):r.frequency==='yearly'?Math.floor(months/12):months;
   const start=Math.max(r.nextIndex,rough-1);
   for(let i=start;i<start+8&&sent<3;i++){
    const due=occurrence(r.anchor,r.frequency,i), date=fromISO(due);date.setHours(9,0,0,0);
    if(date.getTime()<=Date.now())continue;
    desired.set(`${prefix}rule:${r.id}:${due}:${lang}`,{title:t('ruleReminderTitle'),body:t('ruleReminderBody'),trigger:{type:N.SchedulableTriggerInputTypes.DATE,date,channelId:channel}});sent++;
   }
  }
  if(state.settings.dailyReminder){const [hour,minute]=state.settings.dailyReminder.split(':').map(Number);if(Number.isInteger(hour)&&hour>=0&&hour<24&&Number.isInteger(minute)&&minute>=0&&minute<60)desired.set(`${prefix}daily:${hour}:${minute}:${lang}`,{title:t('dailyLogTitle'),body:t('dailyLogBody'),trigger:{type:N.SchedulableTriggerInputTypes.DAILY,hour,minute,channelId:channel}});}
 }
 const active=await N.getAllScheduledNotificationsAsync();
 for(const row of active)if(row.identifier.startsWith(prefix)&&!desired.has(row.identifier))await N.cancelScheduledNotificationAsync(row.identifier);
 const known=new Set(active.map(r=>r.identifier));
 for(const [identifier,{title,body,trigger}] of desired)if(!known.has(identifier))await N.scheduleNotificationAsync({identifier,content:{title,body},trigger});
}
let queue=Promise.resolve();
export function syncNotices(state:AppState,t:T){queue=queue.then(()=>schedule(state,t)).catch(()=>{});}
export async function sendBudgetNotice(title:string,body:string){if(!isNative)return false;try{if(!(await N.getPermissionsAsync()).granted)return false;await setup();await N.scheduleNotificationAsync({content:{title,body},trigger:{channelId:channel}});return true;}catch{return false;}}
