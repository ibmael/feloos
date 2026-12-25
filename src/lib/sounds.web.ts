import type { SoundName } from 'splash-sound';

export type { SoundName };

const files: Record<SoundName, unknown> = {
  splash: require('../../modules/splash-sound/android/src/main/res/raw/feloos_splash.m4a'),
  spend: require('../../modules/splash-sound/android/src/main/res/raw/feloos_spend.m4a'),
  income: require('../../modules/splash-sound/android/src/main/res/raw/feloos_income.m4a'),
  saved: require('../../modules/splash-sound/android/src/main/res/raw/feloos_saved.m4a'),
  reached: require('../../modules/splash-sound/android/src/main/res/raw/feloos_reached.m4a'),
  removed: require('../../modules/splash-sound/android/src/main/res/raw/feloos_removed.m4a'),
  undone: require('../../modules/splash-sound/android/src/main/res/raw/feloos_undone.m4a'),
  done: require('../../modules/splash-sound/android/src/main/res/raw/feloos_done.m4a'),
  alert: require('../../modules/splash-sound/android/src/main/res/raw/feloos_alert.m4a'),
  over: require('../../modules/splash-sound/android/src/main/res/raw/feloos_over.m4a'),
};
let playing: HTMLAudioElement | undefined;

/** Browsers keep a page silent until it has been tapped once; then the promise rejects and nothing plays. */
export function playSound(name: SoundName): void {
  const file = files[name];
  const uri = typeof file === 'string' ? file : (file as { uri?: string } | null)?.uri;
  if (!uri) return;
  playing?.pause();
  playing = new Audio(uri);
  playing.play().catch(() => undefined);
}
