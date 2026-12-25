import { play, type SoundName } from 'splash-sound';

export type { SoundName };

/** `splash` is cut to the timings in `Splash.tsx`; the rest come from `scripts/app-sounds.py`. */
export function playSound(name: SoundName): void {
  try {
    play(name);
  } catch {
    // Nothing in the app depends on being heard.
  }
}
