import React, {useState} from 'react';
import {View,Switch} from 'react-native';
import {Button,Card,Chip,EmptyState,Field,Header,Screen,Sheet,Text,useLayout} from '../components/ui';
import {useStore} from '../store';
import {colors,spacing} from '../theme';
import type {Nav} from '../nav';
import type {RecurringRule} from '../types';
import {isoDate} from '../lib/dates';
import {occurrence,validDay,type Frequency} from '../lib/recurring';
import {readReceiptAmount,normalizeDigits} from '../lib/receipt';
import {INCOME_CATEGORIES,SPEND_CATEGORIES} from '../lib/categories';
import {allowNotices} from '../lib/localNotices';
import { convert } from '../lib/money';
import { monthProjection } from '../lib/selectors';
import { DateField } from '../components/DateField';
export function Recurring({nav}:{nav:Nav}){
 const {state,t,money,actions}=useStore(); const layout=useLayout(); const today=isoDate(new Date());
 const [editing,setEditing]=useState<RecurringRule|null>(null),[price,setPrice]=useState(''),[remError,setRemError]=useState(false),[confirm,setConfirm]=useState<{rule:RecurringRule;action:'skip'|'remove'}>();
 const start=(r?:RecurringRule)=>{setPrice(r?String(convert(r.amount,r.currency,state.settings.currency)):'');setRemError(false);setEditing(r?{...r,currency:state.settings.currency}:{id:'',title:'',amount:0,kind:'expense',category:'bills',currency:state.settings.currency,accountId:state.accounts[0]?.id??'',anchor:today,frequency:'monthly',nextIndex:0,reminder:false});};
 const projection=monthProjection(state);const sep=layout.isRTL?'، ':', ';
 const patch=(x:Partial<RecurringRule>)=>setEditing(e=>e?{...e,...x}:e);
 const amount=readReceiptAmount(price);const valid=!!editing?.title.trim()&&!!amount&&validDay(editing.anchor)&&state.accounts.some(a=>a.id===editing.accountId);
 const row=(children:React.ReactNode)=><View style={{flexDirection:layout.row,gap:spacing.sm,flexWrap:'wrap'}}>{children}</View>;
 return <Screen><Header title={t('rulesTitle')} subtitle={t('rulesHelp')} onBack={nav.back} large/>{state.recurring.length?<Card style={{gap:4,marginBottom:spacing.md}}>
  <Text size={13} color={colors.muted} align={layout.textAlign}>{t('projectedLeft')}</Text>
  <Text weight="bold" size={24} align={layout.textAlign} color={projection.projected<0?colors.danger:colors.ink}>{money(projection.projected,undefined,{decimals:0})}</Text>
  <Text size={12} color={colors.muted} align={layout.textAlign}>{projection.counted.length?t('projectedCounted',{list:projection.counted.map(b=>`${b.rule.title} ${money(b.amount,undefined,{bare:true})}`).join(sep)}):t('projectedHint')}</Text>
  {projection.uncounted.length?<Text size={12} color={colors.warn} align={layout.textAlign}>{t('projectedUncounted',{list:projection.uncounted.map(r=>r.title).join(sep)})}</Text>:null}
 </Card>:null}
 <Button icon="plus" label={t('ruleAdd')} onPress={()=>start()} />
 <View style={{gap:spacing.md,marginTop:spacing.md}}>{!state.recurring.length?<EmptyState icon="calendar-clock" title={t('rulesEmpty')}/>:state.recurring.map(r=>{const due=occurrence(r.anchor,r.frequency,r.nextIndex);return <Card key={r.id} style={{gap:spacing.sm}}><Text weight="bold" size={17} align={layout.textAlign}>{r.title} · {money(r.amount,r.currency)}</Text><Text size={13} color={due<=today?colors.warn:colors.muted}>{t('ruleDue')} · {due} · {t(`rule_${r.frequency}`)}</Text>{row(<><Chip label={t('edit')} onPress={()=>start(r)}/>{due<=today?<><Chip label={t('rulePost')} onPress={()=>actions.resolveRule(r.id,r.nextIndex,true)}/><Chip label={t('skip')} onPress={()=>setConfirm({rule:r,action:'skip'})}/></>:null}</>)}</Card>;})}</View>
 {editing?<Sheet visible title={editing.id?t('edit'):t('ruleAdd')} onClose={()=>setEditing(null)} footer={<Button label={t('save')} disabled={!valid} onPress={()=>{if(!valid||!amount)return;actions.saveRule({...editing,amount,title:editing.title.trim()},editing.id||undefined);setEditing(null);}}/>}>
 <View style={{gap:spacing.sm}}><Field label={t('ruleName')} value={editing.title} maxLength={80} onChangeText={v=>patch({title:v})}/><Field label={t('amount')} keyboardType="decimal-pad" value={price} onChangeText={setPrice}/><DateField label={t('ruleStart')} value={editing.anchor} onChange={v=>patch({anchor:v})}/>
 {row((['weekly','monthly','yearly'] as Frequency[]).map(f=><Chip key={f} label={t(`rule_${f}`)} active={editing.frequency===f} onPress={()=>patch({frequency:f})}/>))}
 {row((['expense','income'] as const).map(k=><Chip key={k} label={t(k)} active={editing.kind===k} onPress={()=>patch({kind:k,category:k==='income'?'unsortedIncome':'bills'})}/>))}
 <Text weight="semibold">{t('category')}</Text>{row((editing.kind==='income'?INCOME_CATEGORIES:SPEND_CATEGORIES).map(c=><Chip key={c.id} label={t(`cat.${c.id}`)} active={editing.category===c.id} onPress={()=>patch({category:c.id})}/>))}
 <Text weight="semibold">{t('account')}</Text>{row(state.accounts.map(a=><Chip key={a.id} label={a.name} active={editing.accountId===a.id} onPress={()=>patch({accountId:a.id,currency:a.currency})}/>))}
 <View style={{flexDirection:layout.row,justifyContent:'space-between',alignItems:'center'}}><Text size={13}>{t('ruleReminder')}</Text><Switch value={editing.reminder} onValueChange={async on=>{if(!on){patch({reminder:false});return;}const ok=await allowNotices();setRemError(!ok);patch({reminder:ok});}}/></View>{remError?<Text color={colors.warn} size={12}>{t('noticesUnavailable')}</Text>:null}
 {editing.id?<Button label={t('delete')} variant="danger" onPress={()=>{setConfirm({rule:editing,action:'remove'});setEditing(null);}}/>:null}</View></Sheet>:null}
 {confirm?<Sheet visible title={t(confirm.action==='skip'?'ruleSkipQuestion':'ruleDeleteQuestion')} onClose={()=>setConfirm(undefined)} footer={<Button label={t(confirm.action==='skip'?'skip':'delete')} variant="danger" onPress={()=>{if(confirm.action==='skip')actions.resolveRule(confirm.rule.id,confirm.rule.nextIndex,false);else actions.removeRule(confirm.rule.id);setConfirm(undefined);}}/>}><Text>{t('ruleNoPost')}</Text></Sheet>:null}</Screen>;
}
