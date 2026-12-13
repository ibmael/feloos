import {Platform} from 'react-native';
import {File,Paths} from 'expo-file-system';
import * as Share from 'expo-sharing';
import * as Picker from 'expo-document-picker';
import {MAX_BACKUP,parseBackup} from './backup';
import {withExternalIntent} from './externalIntent';
export async function exportFile(name:string,data:string,mime:string){
 if(Platform.OS==='web'){const url=URL.createObjectURL(new Blob([data],{type:mime}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);return;}
 if(!(await Share.isAvailableAsync()))throw new Error('No share sheet');
 const file=new File(Paths.cache,`${Date.now()}-${name}`);file.create({overwrite:true});file.write(data);try{await withExternalIntent(()=>Share.shareAsync(file.uri,{mimeType:mime}));}finally{setTimeout(()=>{try{file.delete();}catch{}},60_000);}
}
export async function pickBackup(){
 const result=await withExternalIntent(()=>Picker.getDocumentAsync({type:['application/json','application/octet-stream','text/plain'],copyToCacheDirectory:true}));
 if(result.canceled)return undefined;
 const asset=result.assets[0];if((asset.size??0)>MAX_BACKUP)return null;
 if(Platform.OS==='web'&&asset.file)return parseBackup(await asset.file.text());
 const file=new File(asset.uri);try{return file.size>MAX_BACKUP?null:parseBackup(await file.text());}finally{if(asset.uri.startsWith(Paths.cache.uri)){try{file.delete();}catch{}}}
}
