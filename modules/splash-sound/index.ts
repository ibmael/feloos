import {requireOptionalNativeModule} from 'expo';
const sound = requireOptionalNativeModule<{play():void}>('SplashSound');
export function playSplash(){sound?.play();}
