import React, {useState} from 'react';
import {Pressable,View} from 'react-native';
import {AddTile,Button,Card,CategoryBadge,Chip,EmptyState,Field,Sheet,Text,Toggle,useLayout} from '../components/ui';
import {useStore} from '../store';
import {colors,spacing} from '../theme';
import { SubPage } from '../components/SubPage';
import type {Nav} from '../nav';
import type {RecurringRule} from '../types';
import {SummaryText} from '../components/SummaryPanel';
import {dayMonth,isoDate} from '../lib/dates';
import {occurrence,validDay,type Frequency} from '../lib/recurring';
import {readReceiptAmount,normalizeDigits} from '../lib/receipt';
import {INCOME_CATEGORIES,SPEND_CATEGORIES,categoryColor,categoryIcon} from '../lib/categories';
import {allowNotices} from '../lib/localNotices';
import { convert } from '../lib/money';
import { billsByRule, monthProjection } from '../lib/selectors';
import { DateField } from '../components/DateField';
export function Recurring({nav}:{nav:Nav}){
 const {state,t,lang,money,actions}=useStore(); const layout=useLayout(); const today=isoDate(new Date());
 const [editing,setEditing]=useState<RecurringRule|null>(null),[price,setPrice]=useState(''),[remError,setRemError]=useState(false),[confirm,setConfirm]=useState<{rule:RecurringRule;action:'skip'|'remove'}>();
 const start=(r?:RecurringRule)=>{setPrice(r?String(convert(r.amount,r.currency,state.settings.currency)):'');setRemError(false);setEditing(r?{...r,currency:state.settings.currency}:{id:'',title:'',amount:0,kind:'expense',category:'bills',currency:state.settings.currency,accountId:state.accounts[0]?.id??'',anchor:today,frequency:'monthly',nextIndex:0,reminder:false});};
 const projection=monthProjection(state);const sep=layout.isRTL?'، ':', ';
 // What is due comes first, then whatever is next.
 const rules=state.recurring.map(rule=>({rule,due:occurrence(rule.anchor,rule.frequency,rule.nextIndex)})).sort((a,b)=>a.due<b.due?-1:a.due>b.due?1:0);
 const patch=(x:Partial<RecurringRule>)=>setEditing(e=>e?{...e,...x}:e);
 const amount=readReceiptAmount(price);const valid=!!editing?.title.trim()&&!!amount&&validDay(editing.anchor)&&state.accounts.some(a=>a.id===editing.accountId);
 const row=(children:React.ReactNode)=><View style={{flexDirection:layout.row,gap:spacing.sm,flexWrap:'wrap'}}>{children}</View>;
 return <SubPage id="recurring" title={t('rulesTitle')} onBack={nav.back} hero={<SummaryText label={t('projectedLeft')} danger={projection.projected<0} value={money(projection.projected,undefined,{decimals:0})}
  note={projection.counted.length?t('projectedCounted',{list:billsByRule(projection.counted).map(b=>`${b.title}${b.times>1?` ×${b.times}`:''} ${money(b.amount,undefined,{bare:true})}`).join(sep)}):t('projectedHint')}>
  {projection.uncounted.length?<Text size={13} color={colors.onBrandDanger} align={layout.textAlign}>{t('projectedUncounted',{list:projection.uncounted.map(r=>r.title).join(sep)})}</Text>:null}
 </SummaryText>}>
 {rules.length?null:<EmptyState icon="calendar-clock" title={t('rulesEmpty')}/>}
 <View style={{gap:spacing.md}}>
  {rules.map(({rule:r,due})=>{
   const late=due<=today;
   return <Card key={r.id} style={{gap:spacing.md}}>
    <Pressable accessibilityRole="button" accessibilityLabel={`${t('edit')}: ${r.title}`} onPress={()=>start(r)} style={{flexDirection:layout.row,alignItems:'center',gap:spacing.md}}>
     <CategoryBadge icon={categoryIcon(r.category)} color={categoryColor(r.category)} size={46}/>
     <View style={{flex:1,gap:2}}>
      <Text weight="semibold" size={16} align={layout.textAlign} numberOfLines={1}>{r.title}</Text>
      <Text size={13} weight={late?'semibold':'regular'} color={late?colors.warn:colors.muted} align={layout.textAlign}>{late?`${t('ruleOverdue')} · `:''}{dayMonth(due,lang)} · {t(`rule_${r.frequency}`)}</Text>
     </View>
     <Text weight="bold" size={18} color={r.kind==='income'?colors.positive:colors.ink}>{r.kind==='income'?'+':'−'}{money(r.amount,r.currency,{bare:true})}</Text>
    </Pressable>
    {late?<View style={{flexDirection:layout.row,gap:spacing.sm}}>
     <Button label={t('ruleRecord')} icon="check" onPress={()=>actions.resolveRule(r.id,r.nextIndex,true)} style={{flex:1}}/>
     <Button label={t('skip')} variant="ghost" onPress={()=>setConfirm({rule:r,action:'skip'})}/>
    </View>:null}
   </Card>;})}
  <AddTile label={t('ruleAdd')} onPress={()=>start()}/>
 </View>
 {editing?<Sheet visible title={editing.id?t('edit'):t('ruleAdd')} icon="calendar-clock" onClose={()=>setEditing(null)} footer={<Button label={!editing.title.trim()?t('typeName'):!amount?t('typeAmount'):t('save')} disabled={!valid} onPress={()=>{if(!valid||!amount)return;actions.saveRule({...editing,amount,title:editing.title.trim()},editing.id||undefined);setEditing(null);}}/>}>
 <View style={{gap:spacing.sm}}><Field label={t('ruleName')} value={editing.title} maxLength={80} onChangeText={v=>patch({title:v})}/><Field label={t('amount')} keyboardType="decimal-pad" value={price} onChangeText={setPrice}/><DateField label={t('ruleStart')} value={editing.anchor} onChange={v=>patch({anchor:v})}/>
 {row((['weekly','monthly','yearly'] as Frequency[]).map(f=><Chip key={f} label={t(`rule_${f}`)} active={editing.frequency===f} onPress={()=>patch({frequency:f})}/>))}
 {row((['expense','income'] as const).map(k=><Chip key={k} label={t(k)} active={editing.kind===k} onPress={()=>patch({kind:k,category:k==='income'?'unsortedIncome':'bills'})}/>))}
 <Text weight="semibold" align={layout.textAlign}>{t('category')}</Text>{row((editing.kind==='income'?INCOME_CATEGORIES:SPEND_CATEGORIES).map(c=><Chip key={c.id} label={t(`cat.${c.id}`)} active={editing.category===c.id} onPress={()=>patch({category:c.id})}/>))}
 <Text weight="semibold" align={layout.textAlign}>{t('account')}</Text>{row(state.accounts.map(a=><Chip key={a.id} label={a.name} active={editing.accountId===a.id} onPress={()=>patch({accountId:a.id,currency:a.currency})}/>))}
 <View style={{flexDirection:layout.row,justifyContent:'space-between',alignItems:'center'}}><Text size={14} style={{flex:1}} align={layout.textAlign}>{t('ruleReminder')}</Text><Toggle label={t('ruleReminder')} value={editing.reminder} onChange={async on=>{if(!on){patch({reminder:false});return;}const ok=await allowNotices();setRemError(!ok);patch({reminder:ok});}}/></View>{remError?<Text color={colors.warn} size={12}>{t('noticesUnavailable')}</Text>:null}
 {editing.id?<Button label={t('delete')} variant="danger" onPress={()=>{setConfirm({rule:editing,action:'remove'});setEditing(null);}}/>:null}</View></Sheet>:null}
 {confirm?<Sheet visible title={t(confirm.action==='skip'?'ruleSkipQuestion':'ruleDeleteQuestion')} icon="calendar-clock" tone="danger" onClose={()=>setConfirm(undefined)} footer={<Button label={t(confirm.action==='skip'?'skip':'delete')} variant="danger" onPress={()=>{if(confirm.action==='skip')actions.resolveRule(confirm.rule.id,confirm.rule.nextIndex,false);else actions.removeRule(confirm.rule.id);setConfirm(undefined);}}/>}><Text align={layout.textAlign}>{t('ruleNoPost')}</Text></Sheet>:null}</SubPage>;
}
