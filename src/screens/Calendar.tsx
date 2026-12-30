import React,{useMemo} from 'react';
import {Pressable,View} from 'react-native';
import {Card,EmptyState,IconButton,Text,useLayout} from '../components/ui';
import {colors,spacing,radius} from '../theme';
import {FadeIn} from '../components/motion';
import {useStore} from '../store';
import {TxnRow} from '../components/TxnRow';
import {dayMonth,isoDate,fromISO,monthKey,monthLabel,monthRange} from '../lib/dates';
import {isPersonal,spendTotal,txnAmount} from '../lib/selectors';
import { SubPage } from '../components/SubPage';
import type {Nav} from '../nav';
import {useKept} from '../lib/kept';
import type {Txn} from '../types';
export function Calendar({nav}:{nav:Nav}){
 const {state,t,lang,money,num}=useStore();const l=useLayout(); const today=isoDate(new Date()); const [month,setMonth]=useKept('calendar',monthKey(new Date()));const [day,setDay]=useKept('calendar-day',today);
 const first=fromISO(`${month}-01`), offset=(first.getDay()+1)%7, count=new Date(first.getFullYear(),first.getMonth()+1,0).getDate();
 const groups=useMemo(()=>{const out=new Map<string,Txn[]>();for(const x of state.txns)if(x.date.startsWith(month)&&isPersonal(x)){const list=out.get(x.date)??[];list.push(x);out.set(x.date,list);}return out;},[state.txns,month]);
 const spendOn=(date:string)=>(groups.get(date)??[]).reduce((sum,x)=>x.kind==='expense'?sum+txnAmount(state,x):sum,0);
 const most=Math.max(0,...[...groups.keys()].map(spendOn));
 const grid=Array.from({length:Math.ceil((offset+count)/7)*7},(_,i)=>i-offset+1);
 const move=(step:number)=>{const m=monthKey(new Date(first.getFullYear(),first.getMonth()+step,1));setMonth(m);setDay(today.startsWith(m)?today:`${m}-01`);};
 const weekday=Array.from({length:7},(_,i)=>new Intl.DateTimeFormat(lang==='ar'?'ar-EG':'en',{weekday:'narrow'}).format(new Date(2026,0,3+i)));
 return <SubPage id="calendar" keep="calendar-y" title={t('calendarTitle')} onBack={nav.back} hero={
  <View style={{flexDirection:l.row,alignItems:'center',gap:spacing.sm}}>
   <IconButton icon={l.isRTL?'chevron-right':'chevron-left'} color={colors.onBrand} background={colors.onBrandSoft} accessibilityLabel={t('calendarPrev')} onPress={()=>move(-1)}/>
   <View style={{flex:1}}>
    <Text weight="semibold" size={16} align="center" color={colors.onBrandMuted}>{monthLabel(month,lang)}</Text>
    <Text weight="bold" size={32} align="center" color={colors.onBrand} numberOfLines={1} adjustsFontSizeToFit>{money(spendTotal(state,monthRange(month)),undefined,{decimals:0})}</Text>
   </View>
   <IconButton icon={l.isRTL?'chevron-left':'chevron-right'} color={colors.onBrand} background={colors.onBrandSoft} accessibilityLabel={t('calendarNext')} onPress={()=>move(1)}/>
  </View>}>
 <FadeIn key={month} offset={18}><Card style={{gap:spacing.xs}}>
 <View style={{flexDirection:l.row,gap:2}}>{weekday.map((label,i)=><Text key={i} style={{flex:1}} size={12} align="center" color={colors.muted} numberOfLines={1}>{label}</Text>)}</View>
 {Array.from({length:grid.length/7},(_,i)=><View key={i} style={{flexDirection:l.row,gap:2}}>{grid.slice(i*7,i*7+7).map(n=>{if(n<1||n>count)return <View key={n} style={{flex:1}}/>;const date=`${month}-${String(n).padStart(2,'0')}`;const rows=groups.get(date)??[];const spend=spendOn(date);const on=date===day;const income=rows.some(x=>x.kind==='income');return <Pressable key={n} accessibilityRole="button" accessibilityState={{selected:date===day}} accessibilityLabel={`${date} · ${money(spend)}${income?` · ${t('income')}`:''}`} onPress={()=>setDay(date)} style={{flex:1,minWidth:0,minHeight:52,alignItems:'center',justifyContent:'center',borderRadius:radius.sm,borderWidth:2,borderColor:date===today&&!on?colors.brand:'transparent',backgroundColor:on?colors.bar:spend?(spend>=most/2?colors.brand:colors.onBrandSoft):'transparent'}}><Text size={14} weight={on||spend||date===today?'semibold':'regular'} color={on?colors.brand:spend?colors.onBrand:colors.inkSoft}>{num(n,0)}</Text>{spend?<Text size={12} color={on?colors.onBar:colors.onBrand} numberOfLines={1} adjustsFontSizeToFit>{spend>=1e6?`${num(spend/1e6,1)}M`:spend>=1e5?`${num(spend/1000,0)}K`:num(spend,0)}</Text>:null}{income?<View style={{width:5,height:5,borderRadius:3,backgroundColor:colors.positive}}/>:null}</Pressable>;})}</View>)}
 <View style={{flexDirection:l.row,flexWrap:'wrap',gap:spacing.lg,marginTop:spacing.sm}}>{([['calendarLess',colors.onBrandSoft],['calendarMore',colors.brand],['income',colors.positive]] as const).map(([key,color])=><View key={key} style={{flexDirection:l.row,alignItems:'center',gap:6}}><View style={{width:12,height:12,borderRadius:6,backgroundColor:color}}/><Text size={12} color={colors.muted}>{t(key)}</Text></View>)}</View></Card></FadeIn>
 <View style={{flexDirection:l.row,alignItems:'center',justifyContent:'space-between',marginTop:spacing.xl,marginBottom:spacing.md}}><Text weight="bold" size={20}>{dayMonth(day,lang)}</Text>{spendOn(day)?<Text weight="semibold" size={16} color={colors.muted}>{money(spendOn(day),undefined,{decimals:0})}</Text>:null}</View>
 {!groups.get(day)?.length?<EmptyState icon="receipt-text-outline" title={t('calendarNone')}/>:<Card padded={false} style={{paddingVertical:spacing.sm}}>{(groups.get(day)??[]).map(x=><TxnRow key={x.id} txn={x} showDay={false} onPress={()=>nav.go('edit-txn',x.id)}/>)}</Card>}</SubPage>;
}
