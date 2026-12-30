import React, {useMemo,useState} from 'react';
import {View} from 'react-native';
import {Button,Card,Chip,EmptyState,Field,IconButton,Sheet,Text,useLayout} from '../components/ui';
import {colors,spacing} from '../theme';
import {useStore} from '../store';
import {filterTransactions} from '../lib/transactionSearch';
import {CATEGORIES} from '../lib/categories';
import {TxnRow} from '../components/TxnRow';
import type {Txn} from '../types';
import {dayLabel,dayMonth,fromISO,isoDate} from '../lib/dates';
import {normalizeDigits} from '../lib/receipt';
import { SubPage } from '../components/SubPage';
import type {Nav} from '../nav';
import {useKept} from '../lib/kept';
import { DateField } from '../components/DateField';
const empty={text:'',category:'',account:'',kind:'',from:'',to:'',pot:''};
function dateOK(s:string){return !s||(/^\d{4}-\d{2}-\d{2}$/.test(s)&&isoDate(fromISO(s))===s);}
export function Transactions({nav}:{nav:Nav}){
 const {state,t,lang}=useStore(); const layout=useLayout(); const [f,setF]=useKept('ledger',empty); const [open,setOpen]=useState(false);const [limit,setLimit]=useKept('ledger-limit',50);
 const set=(k:keyof typeof f,v:string)=>{setF(p=>({...p,[k]:v}));setLimit(50);};
 const pots=[...new Set(state.txns.flatMap(x=>x.pot?[x.pot]:[]))];
 const ok=dateOK(f.from)&&dateOK(f.to)&&(!f.to||!f.from||f.from<=f.to);
 const rows=useMemo(()=>ok?filterTransactions(state.txns,f,x=>`${t(`cat.${x.category}`)} ${state.accounts.find(a=>a.id===x.accountId)?.name??''}`):[],[state.txns,state.accounts,f,t,ok]);
 const days=useMemo(()=>{const out=new Map<string,Txn[]>();for(const x of rows.slice(0,limit)){const list=out.get(x.date);if(list)list.push(x);else out.set(x.date,[x]);}return [...out];},[rows,limit]);
 const filtered=Object.entries(f).some(([k,v])=>k!=='text'&&v!=='');
 // A weekday names a day only while it is within the last week.
 const weekAgo=new Date();weekAgo.setDate(weekAgo.getDate()-6);const recent=isoDate(weekAgo);
 const chips=(key:'kind'|'category'|'account'|'pot',label:string,items:{id:string;label:string}[])=><View style={{gap:spacing.xs,marginBottom:spacing.md}}><Text weight="semibold" size={13} align={layout.textAlign}>{label}</Text><View style={{flexDirection:layout.row,flexWrap:'wrap',gap:spacing.xs}}>{[{id:'',label:t('all')},...items].map(i=><Chip key={i.id} label={i.label} active={f[key]===i.id} onPress={()=>set(key,i.id)}/>)}</View></View>;
 return <SubPage id="transactions" keep="ledger-y" title={t('ledgerTitle')} onBack={nav.back} hero={<View style={{flexDirection:layout.row,alignItems:'center',gap:spacing.sm}}><View style={{flex:1}}><Field placeholder={t('ledgerSearch')} accessibilityLabel={t('ledgerSearch')} value={f.text} onChangeText={v=>set('text',v)}/></View><IconButton icon="filter-outline" accessibilityLabel={t('ledgerFilters')} color={filtered?colors.brand:colors.onBrand} background={filtered?colors.onBrand:colors.onBrandSoft} onPress={()=>setOpen(true)}/></View>}>
 {filtered?<View style={{flexDirection:layout.row,marginBottom:spacing.md}}><Chip label={t('ledgerReset')} icon="close" onPress={()=>{setF({...empty,text:f.text});setLimit(50);}}/></View>:null}
 {!ok?<Text color={colors.danger}>{t('ledgerDateError')}</Text>:!rows.length?<EmptyState icon="magnify" title={t(state.txns.length?'ledgerEmpty':'recentEmpty')}/>:days.map(([day,list])=><View key={day} style={{marginBottom:spacing.lg,gap:spacing.sm}}>
  <Text weight="semibold" size={14} color={colors.muted} align={layout.textAlign}>{day>=recent?dayLabel(day,lang):`${dayMonth(day,lang)} ${day.slice(0,4)}`}</Text>
  <Card padded={false} style={{paddingVertical:spacing.sm}}>{list.map(x=><TxnRow key={x.id} txn={x} showDay={false} onPress={()=>nav.go('edit-txn',x.id)}/>)}</Card>
 </View>)}{rows.length>limit?<Button style={{marginTop:spacing.md}} variant="soft" label={t('ledgerMore')} onPress={()=>setLimit(limit+50)}/>:null}
 <Sheet title={t('ledgerFilters')} icon="filter-outline" visible={open} onClose={()=>setOpen(false)} footer={<Button label={t('done')} disabled={!ok} onPress={()=>setOpen(false)}/>}>
 {chips('kind',t('ledgerKind'),(['expense','income','withdrawal'] as const).map(id=>({id,label:t(id)})))}{chips('account',t('account'),state.accounts.map(a=>({id:a.id,label:a.name})))}{chips('pot',t('txnPot'),[{id:'personal',label:t('txnPersonal')},...pots.map(p=>({id:`pot:${p}`,label:p}))])}{chips('category',t('category'),CATEGORIES.map(a=>({id:a.id,label:t(`cat.${a.id}`)})))}
 <DateField label={t('ledgerFrom')} value={f.from} onChange={v=>set('from',v)} allowEmpty/><DateField label={t('ledgerTo')} value={f.to} onChange={v=>set('to',v)} allowEmpty/>{!ok?<Text color={colors.danger}>{t('ledgerDateError')}</Text>:null}</Sheet></SubPage>;
}
