import React, {useMemo,useState} from 'react';
import {Pressable,View} from 'react-native';
import {Button,Card,Chip,EmptyState,Field,Header,Screen,Sheet,Text,useLayout} from '../components/ui';
import {colors,spacing} from '../theme';
import {useStore} from '../store';
import {filterTransactions} from '../lib/transactionSearch';
import {CATEGORIES} from '../lib/categories';
import {fromISO,isoDate} from '../lib/dates';
import {normalizeDigits} from '../lib/receipt';
import type {Nav} from '../nav';
const empty={text:'',category:'',account:'',kind:'',from:'',to:'',pot:''};
function dateOK(s:string){return !s||(/^\d{4}-\d{2}-\d{2}$/.test(s)&&isoDate(fromISO(s))===s);}
export function Transactions({nav}:{nav:Nav}){
 const {state,t,money}=useStore(); const layout=useLayout(); const [f,setF]=useState(empty); const [open,setOpen]=useState(false);const [limit,setLimit]=useState(50);
 const set=(k:keyof typeof f,v:string)=>{setF(p=>({...p,[k]:v}));setLimit(50);};
 const pots=[...new Set(state.txns.flatMap(x=>x.pot?[x.pot]:[]))];
 const ok=dateOK(f.from)&&dateOK(f.to)&&(!f.to||!f.from||f.from<=f.to);
 const rows=useMemo(()=>ok?filterTransactions(state.txns,f,x=>`${t(`cat.${x.category}`)} ${state.accounts.find(a=>a.id===x.accountId)?.name??''}`):[],[state.txns,state.accounts,f,t,ok]);
 const chips=(key:'kind'|'category'|'account'|'pot',label:string,items:{id:string;label:string}[])=><View style={{gap:spacing.xs,marginBottom:spacing.md}}><Text weight="semibold" size={13}>{label}</Text><View style={{flexDirection:layout.row,flexWrap:'wrap',gap:spacing.xs}}>{[{id:'',label:t('all')},...items].map(i=><Chip key={i.id} label={i.label} active={f[key]===i.id} onPress={()=>set(key,i.id)}/>)}</View></View>;
 return <Screen><Header title={t('ledgerTitle')} onBack={nav.back} large/><Field placeholder={t('ledgerSearch')} value={f.text} onChangeText={v=>set('text',v)}/><View style={{flexDirection:layout.row,marginVertical:spacing.md,gap:spacing.sm}}><Button label={t('ledgerFilters')} icon="filter-outline" variant="soft" onPress={()=>setOpen(true)}/><Chip label={t('ledgerReset')} onPress={()=>{setF(empty);setLimit(50);}}/></View>
 {!ok?<Text color={colors.danger}>{t('ledgerDateError')}</Text>:!rows.length?<EmptyState icon="magnify" title={t('ledgerEmpty')}/>:<Card style={{gap:spacing.md}}>{rows.slice(0,limit).map(x=><Pressable key={x.id} accessibilityRole="button" onPress={()=>nav.go('edit-txn',x.id)} style={{flexDirection:layout.row,gap:spacing.md,alignItems:'center',paddingVertical:5}}><View style={{flex:1}}><Text weight="semibold" align={layout.textAlign}>{x.merchant||x.note||t(`cat.${x.category}`)}</Text><Text size={11} color={colors.muted} align={layout.textAlign}>{x.date} · {x.pot||t('txnPersonal')}</Text></View><Text weight="semibold" color={x.kind==='income'?colors.positive:colors.ink}>{x.kind==='income'?'+':'−'}{money(x.amount,x.currency)}</Text></Pressable>)}</Card>}{rows.length>limit?<Button style={{marginTop:spacing.md}} variant="soft" label={t('ledgerMore')} onPress={()=>setLimit(limit+50)}/>:null}
 <Sheet title={t('ledgerFilters')} visible={open} onClose={()=>setOpen(false)} footer={<Button label={t('done')} disabled={!ok} onPress={()=>setOpen(false)}/>}>
 {chips('kind',t('ledgerKind'),(['expense','income','withdrawal'] as const).map(id=>({id,label:t(id)})))}{chips('account',t('account'),state.accounts.map(a=>({id:a.id,label:a.name})))}{chips('pot',t('txnPot'),[{id:'personal',label:t('txnPersonal')},...pots.map(p=>({id:`pot:${p}`,label:p}))])}{chips('category',t('category'),CATEGORIES.map(a=>({id:a.id,label:t(`cat.${a.id}`)})))}
 <Field label={t('ledgerFrom')} placeholder="YYYY-MM-DD" value={f.from} onChangeText={v=>set('from',normalizeDigits(v.trim()))}/><Field label={t('ledgerTo')} placeholder="YYYY-MM-DD" value={f.to} onChangeText={v=>set('to',normalizeDigits(v.trim()))}/>{!ok?<Text color={colors.danger}>{t('ledgerDateError')}</Text>:null}</Sheet></Screen>;
}
