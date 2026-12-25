const file: unknown = require('../../modules/splash-sound/android/src/main/res/raw/feloos_splash.m4a');

/** Browsers keep a page silent until it has been tapped once; then the promise rejects and nothing plays. */
export function playSplashSound(): void {
  const uri = typeof file === 'string' ? file : (file as { uri?: string } | null)?.uri;
  if (uri) new Audio(uri).play().catch(() => undefined);
}
