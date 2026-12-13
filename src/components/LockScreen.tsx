import React from 'react';
import {View} from 'react-native';
import {Button,Card,Text} from './ui';
import {colors,spacing} from '../theme';
import {useStore} from '../store';
export function LockScreen({unlock,busy,showRetry}:{unlock:()=>void;busy:boolean;showRetry:boolean}){
 const {t}=useStore();
 return <View style={{flex:1,backgroundColor:colors.canvas,justifyContent:'center',padding:spacing.xl}}><Card style={{gap:spacing.md}}><Text size={23} weight="bold" align="center">{t('lockTitle')}</Text><Text align="center" color={colors.muted}>{t('lockBody')}</Text>{showRetry?<Text color={colors.warn} align="center">{t('lockRetry')}</Text>:null}<Button label={t('lockUnlock')} icon="lock-open-variant-outline" onPress={unlock} loading={busy}/></Card></View>;
}
