import { playSplash } from 'splash-sound';

/** The wave and the coin. It is cut to the timings in `Splash.tsx`. */
export function playSplashSound(): void {
  try {
    playSplash();
  } catch {
    // The launch screen never depends on its sound.
  }
}
