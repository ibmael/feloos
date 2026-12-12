import React,{useMemo,useState} from 'react';
import {Pressable,View} from 'react-native';
import {Button,Card,Header,Screen,Text,useLayout} from '../components/ui';
import {colors,spacing,radius} from '../theme';
import {useStore} from '../store';
import {isoDate,fromISO,monthKey,monthLabel} from '../lib/dates';
import {isPersonal,txnAmount} from '../lib/selectors';
import type {Nav} from '../nav';
import type {Txn} from '../types';
export function Calendar({nav}:{nav:Nav}){
 const {state,t,lang,money,num}=useStore();const l=useLayout(); const today=isoDate(new Date()); const [month,setMonth]=useState(monthKey(new Date()));const [day,setDay]=useState(today);
 const first=fromISO(`${month}-01`), offset=(first.getDay()+1)%7, count=new Date(first.getFullYear(),first.getMonth()+1,0).getDate();
 const groups=useMemo(()=>{const out=new Map<string,Txn[]>();for(const x of state.txns)if(x.date.startsWith(month)&&isPersonal(x)){const list=out.get(x.date)??[];list.push(x);out.set(x.date,list);}return out;},[state.txns,month]);
 const grid=Array.from({length:Math.ceil((offset+count)/7)*7},(_,i)=>i-offset+1);
 const move=(step:number)=>{const m=monthKey(new Date(first.getFullYear(),first.getMonth()+step,1));setMonth(m);setDay(today.startsWith(m)?today:`${m}-01`);};
 const weekday=Array.from({length:7},(_,i)=>new Intl.DateTimeFormat(lang==='ar'?'ar-EG':'en',{weekday:'short'}).format(new Date(2026,0,3+i)));
 return <Screen><Header title={t('calendarTitle')} subtitle={t('calendarHint')} onBack={nav.back} large/>
 <Card style={{gap:spacing.sm}}><View style={{flexDirection:l.row,justifyContent:'space-between',alignItems:'center',gap:spacing.xs}}><Pressable accessibilityRole="button" accessibilityLabel={t('calendarPrev')} onPress={()=>move(-1)} hitSlop={8}><Text color={colors.primary} size={23}>{l.isRTL?'›':'‹'}</Text></Pressable><Text weight="bold" size={16}>{monthLabel(month,lang)}</Text><Pressable accessibilityRole="button" accessibilityLabel={t('calendarNext')} onPress={()=>move(1)} hitSlop={8}><Text color={colors.primary} size={23}>{l.isRTL?'‹':'›'}</Text></Pressable></View>
 <View style={{flexDirection:l.row,gap:2}}>{weekday.map((label,i)=><Text key={i} style={{flex:1}} size={9} align="center" color={colors.muted} numberOfLines={1}>{label}</Text>)}</View>
 {Array.from({length:grid.length/7},(_,i)=><View key={i} style={{flexDirection:l.row,gap:2}}>{grid.slice(i*7,i*7+7).map(n=>{if(n<1||n>count)return <View key={n} style={{flex:1}}/>;const date=`${month}-${String(n).padStart(2,'0')}`;const rows=groups.get(date)??[];const spend=rows.reduce((s,x)=>x.kind==='expense'?s+txnAmount(state,x):s,0);const income=rows.some(x=>x.kind==='income');return <Pressable key={n} accessibilityRole="button" accessibilityState={{selected:date===day}} accessibilityLabel={`${date} · ${money(spend)}${income?` · ${t('income')}`:''}`} onPress={()=>setDay(date)} style={{flex:1,minWidth:0,minHeight:48,alignItems:'center',justifyContent:'center',borderRadius:radius.sm,backgroundColor:date===day?colors.primarySoft:colors.cardMuted}}><Text size={12} weight={date===day||date===today?'bold':'regular'} color={date===day?colors.primary:colors.ink}>{num(n,0)}</Text><Text size={9} color={colors.inkSoft} numberOfLines={1} adjustsFontSizeToFit>{spend?num(spend,2):'0'}</Text>{income?<View style={{width:5,height:5,borderRadius:3,backgroundColor:colors.positive}}/>:null}</Pressable>;})}</View>)}
 <Text color={colors.muted} size={11} align={l.textAlign}>{state.settings.currency} · {t('calendarLegend')}</Text></Card>
 <Card style={{marginTop:spacing.md,gap:spacing.sm}}><Text weight="bold" align={l.textAlign}>{day}</Text>{!(groups.get(day)?.length)?<Text size={12} color={colors.muted}>{t('ledgerEmpty')}</Text>:(groups.get(day)??[]).map(x=><Pressable accessibilityRole="button" onPress={()=>nav.go('edit-txn',x.id)} key={x.id} style={{flexDirection:l.row,justifyContent:'space-between',gap:spacing.sm,paddingVertical:5}}><Text style={{flex:1}}>{x.merchant||x.note||t(`cat.${x.category}`)}</Text><Text color={x.kind==='income'?colors.positive:colors.ink}>{x.kind==='income'?'+':'−'}{money(x.amount,x.currency)}</Text></Pressable>)}</Card></Screen>;
}
