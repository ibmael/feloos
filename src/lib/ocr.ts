import { Platform } from 'react-native';

/**
 * On-device OCR. Google ML Kit reads the photo on the phone: no network, no key,
 * no account. It is native code, so it only exists in an installed Android build
 * (a development build or an APK); in Expo Go and in the browser this reports
 * itself as unavailable and the screen asks the user to type the total instead.
 *
 * Google's ML Kit text recognition covers Latin, Chinese, Devanagari, Japanese
 * and Korean scripts. Arabic script has no model, so an Arabic-only receipt may
 * come back partly unreadable; the draft then has no total and says so.
 */

export type OcrOutcome =
  | { ok: true; text: string }
  | { ok: false; reason: 'unavailable' | 'failed' };

export function ocrAvailable(): boolean {
  if (Platform.OS === 'web') return false;
  try {
    // Guarded so the app still runs where the native module is missing.
    const module = require('expo-mlkit-ocr');
    if (typeof module.isSupported === 'function') return Boolean(module.isSupported());
    return typeof module.recognizeText === 'function';
  } catch {
    return false;
  }
}

export async function readReceiptText(uri: string): Promise<OcrOutcome> {
  if (!ocrAvailable()) return { ok: false, reason: 'unavailable' };
  try {
    const module = require('expo-mlkit-ocr');
    const result = await module.recognizeText(uri);
    const text = typeof result?.text === 'string' ? result.text.trim() : '';
    if (!text) return { ok: false, reason: 'failed' };
    return { ok: true, text };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}

declare function require(name: string): any;
