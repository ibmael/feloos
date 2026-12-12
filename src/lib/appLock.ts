import {Platform} from 'react-native';
import * as Auth from 'expo-local-authentication';
export const lockSupported=Platform.OS==='android'||Platform.OS==='ios';
export async function verifyDevice(promptMessage:string,cancelLabel:string){
 if(!lockSupported)return 'unsupported' as const;
 try{if((await Auth.getEnrolledLevelAsync())===Auth.SecurityLevel.NONE)return 'unsecured' as const;
 const result=await Auth.authenticateAsync({promptMessage,cancelLabel,disableDeviceFallback:false,biometricsSecurityLevel:'strong'});
 return result.success?'ok' as const:'denied' as const;
 }catch{return 'denied' as const;}
}
