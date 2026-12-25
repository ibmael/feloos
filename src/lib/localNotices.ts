import {AppState as RNState, Platform} from 'react-native';
import * as N from 'expo-notifications';
import type {AppState} from '../types';
import type {T} from '../i18n';
import {backupNoticeAt} from './backupReminder';
import {fromISO,isoDate} from './dates';
import {occurrence} from './recurring';
// New channel ids on purpose: Android keeps a channel's sound once it exists, so the
// only way to move an installed phone onto the app's own chime is a fresh channel.
const channel='feloos-reminders-v2';
const alertChannel='feloos-alerts-v2';
const legacyChannel='feloos-local';
const chime='feloos_chime';
const prefix='feloos-planned:';
const isNative=Platform.OS==='android'||Platform.OS==='ios';
if(isNative) N.setNotificationHandler({handleNotification:async()=>({shouldShowBanner:true,shouldShowList:true,shouldPlaySound:false,shouldSetBadge:false})});
// The chime plays as a normal notification: the system decides whether it is heard, so
// Do Not Disturb and the notification volume slider both still apply.
const channelSound={
  sound:chime,
  audioAttributes:{usage:N.AndroidAudioUsage.NOTIFICATION,contentType:N.AndroidAudioContentType.SONIFICATION},
  enableVibrate:true,
  vibrationPattern:[0,180],
  bypassDnd:false,
};
async function setup(){
  if(Platform.OS!=='android')return;
  await N.setNotificationChannelAsync(channel,{name:'Feloos reminders',importance:N.AndroidImportance.DEFAULT,lockscreenVisibility:N.AndroidNotificationVisibility.PRIVATE,...channelSound});
  await N.setNotificationChannelAsync(alertChannel,{name:'Feloos budget alerts',importance:N.AndroidImportance.DEFAULT,lockscreenVisibility:N.AndroidNotificationVisibility.PRIVATE,...channelSound});
  try{await N.deleteNotificationChannelAsync(legacyChannel);}catch{}
}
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
  const backup=backupNoticeAt(state);
  if(backup)desired.set(`${prefix}backup:${isoDate(backup)}:${lang}`,{title:t('backupDueTitle'),body:t('backupNoticeBody'),trigger:{type:N.SchedulableTriggerInputTypes.DATE,date:backup,channelId:channel}});
 }
 const active=await N.getAllScheduledNotificationsAsync();
 for(const row of active)if(row.identifier.startsWith(prefix)&&!desired.has(row.identifier))await N.cancelScheduledNotificationAsync(row.identifier);
 const known=new Set(active.map(r=>r.identifier));
 for(const [identifier,{title,body,trigger}] of desired)if(!known.has(identifier))await N.scheduleNotificationAsync({identifier,content:{title,body},trigger});
}
// One summary, never a pile: a fixed identifier means a newer capture replaces the
// previous notice instead of stacking, and nothing is posted while he is in the app or
// for a draft he already dismissed.
let captureTimer:ReturnType<typeof setTimeout>|null=null;
export function notifyCaptures(count:number,lang:'ar'|'en'){
  if(!isNative)return;
  if(RNState.currentState==='active')return;
  if(captureTimer)clearTimeout(captureTimer);
  captureTimer=setTimeout(()=>{captureTimer=null;void postCaptures(count,lang);},4000);
}
async function postCaptures(count:number,lang:'ar'|'en'){
  try{
    if(!(await N.getPermissionsAsync()).granted)return;
    await setup();
    const title=lang==='ar'?'اتسجلت عملية':'A payment was captured';
    const body=count>1
      ?(lang==='ar'?`${count} عمليات مستنية مراجعتك`:`${count} payments are waiting for review`)
      :(lang==='ar'?'راجعها من شاشة الالتقاط التلقائي':'Review it on the Auto capture screen');
    await N.scheduleNotificationAsync({identifier:'feloos-capture-summary',content:{title,body},trigger:{channelId:alertChannel}});
  }catch{}
}
let queue=Promise.resolve();
export function syncNotices(state:AppState,t:T){queue=queue.then(()=>schedule(state,t)).catch(()=>{});}
export async function sendBudgetNotice(title:string,body:string){if(!isNative)return false;try{if(!(await N.getPermissionsAsync()).granted)return false;await setup();await N.scheduleNotificationAsync({content:{title,body},trigger:{channelId:alertChannel}});return true;}catch{return false;}}
