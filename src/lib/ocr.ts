import { Platform } from 'react-native';

/**
 * On-device OCR, two engines, no network and no key.
 *
 * 1. Google ML Kit text recognition (via `expo-mlkit-ocr`). Fast and accurate,
 *    but Google ships no Arabic script model: its recognisers cover Latin,
 *    Chinese, Devanagari, Japanese and Korean.
 * 2. Tesseract 4 (via the local `tesseract-ocr` module) with Arabic and English
 *    traineddata bundled in the app. Slower and rougher, but it reads Arabic
 *    script, so it is the fallback when ML Kit gives nothing usable.
 *
 * Both are native code and only exist in an installed Android build; in Expo Go
 * and in the browser this reports itself as unavailable and the screen asks the
 * user to type the total.
 */

export type OcrEngine = 'mlkit' | 'tesseract';

export interface OcrAttempt {
  engine: OcrEngine;
  text: string;
}

export type OcrOutcome =
  | { ok: true; attempts: OcrAttempt[] }
  | { ok: false; reason: 'unavailable' | 'failed' };

function loadModule(name: string): any | null {
  try {
    return require(name);
  } catch {
    return null;
  }
}

export function ocrAvailable(): boolean {
  if (Platform.OS === 'web') return false;
  const mlkit = loadModule('expo-mlkit-ocr');
  const tesseract = loadModule('tesseract-ocr');
  return Boolean(mlkit || tesseract);
}

async function readWithMlKit(uri: string): Promise<OcrAttempt | null> {
  const module = loadModule('expo-mlkit-ocr');
  if (!module) return null;
  try {
    if (typeof module.isSupported === 'function' && !module.isSupported()) return null;
    const result = await module.recognizeText(uri);
    const text = typeof result?.text === 'string' ? result.text.trim() : '';
    return text ? { engine: 'mlkit', text } : null;
  } catch {
    return null;
  }
}

async function readWithTesseract(uri: string): Promise<OcrAttempt | null> {
  const module = loadModule('tesseract-ocr');
  if (!module) return null;
  try {
    const text = await module.recognize(uri, 'ara+eng');
    const clean = typeof text === 'string' ? text.trim() : '';
    return clean ? { engine: 'tesseract', text: clean } : null;
  } catch {
    return null;
  }
}

/** Runs ML Kit first, then Tesseract, and hands back whatever text came out. */
export async function readReceiptText(uri: string): Promise<OcrOutcome> {
  if (!ocrAvailable()) return { ok: false, reason: 'unavailable' };
  const attempts: OcrAttempt[] = [];
  const mlkit = await readWithMlKit(uri);
  if (mlkit) attempts.push(mlkit);
  // Tesseract only runs when ML Kit gave nothing, or gave something with no
  // digits in it (which is what a failed read of an Arabic receipt looks like).
  const needsFallback = !mlkit || !/\d/.test(mlkit.text);
  if (needsFallback) {
    const tesseract = await readWithTesseract(uri);
    if (tesseract) attempts.push(tesseract);
  }
  if (!attempts.length) return { ok: false, reason: 'failed' };
  return { ok: true, attempts };
}

declare function require(name: string): any;
