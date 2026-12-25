import {requireOptionalNativeModule} from 'expo';
export type SoundName = 'splash'|'spend'|'income'|'saved'|'reached'|'removed'|'undone'|'done'|'alert'|'over';
const sound = requireOptionalNativeModule<{play(name:SoundName):void}>('SplashSound');
export function play(name:SoundName){sound?.play(name);}
