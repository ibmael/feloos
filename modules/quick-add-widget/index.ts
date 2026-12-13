import {requireOptionalNativeModule} from 'expo';
const widget = requireOptionalNativeModule<{configure(lang:string, theme:string):void}>('QuickAddWidget');
export function refreshQuickAddWidget(lang:string,theme:string){widget?.configure(lang,theme);}
