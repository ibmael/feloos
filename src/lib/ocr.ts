import { Platform } from 'react-native';
import { explicitReceiptTotals, parseReceiptText } from './receipt';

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
 *
 * A failure here is never silent: every engine reports why it gave nothing back,
 * so the screen can say which part broke instead of a generic "could not read".
 */

export type OcrEngine = 'mlkit' | 'tesseract';

export interface OcrAttempt {
  engine: OcrEngine;
  text: string;
  band?: boolean;
}

/** Why no text came back, in the order the screen should prefer to explain it. */
export type OcrFailure = 'unavailable' | 'model' | 'image' | 'timeout' | 'no-text' | 'failed';

export interface OcrProblem {
  reason: OcrFailure;
  /** The engine's own words, kept verbatim so it can be shown and copied. */
  detail: string;
  engine: OcrEngine | null;
}

export type OcrOutcome = { ok: true; attempts: OcrAttempt[] } | ({ ok: false } & OcrProblem);

const MLKIT_TIMEOUT_MS = 12000;
const TESSERACT_TIMEOUT_MS = 23000;

// Metro needs static require calls, and each one is wrapped so a module that is
// missing (or a platform where it cannot load) just means "not available".
function loadMlKit(): any | null {
  try {
    return require('expo-mlkit-ocr');
  } catch {
    return null;
  }
}

function loadTesseract(): any | null {
  try {
    return require('tesseract-ocr');
  } catch {
    return null;
  }
}

export function ocrAvailable(): boolean {
  if (Platform.OS === 'web') return false;
  const mlkit = loadMlKit();
  const tesseract = loadTesseract();
  return Boolean(mlkit || tesseract);
}

interface EngineRead {
  text: string | null;
  error: string | null;
}

function withTimeout<T>(work: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${Math.round(ms / 1000)}s`)), ms);
    work.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

function messageOf(error: unknown): string {
  if (!error) return '';
  if (typeof error === 'string') return error;
  const candidate = error as { message?: unknown; code?: unknown };
  const parts = [candidate.code, candidate.message].filter((part) => typeof part === 'string' && part.length > 0);
  if (parts.length) return parts.join(': ');
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

async function readWithMlKit(uri: string): Promise<EngineRead> {
  const module = loadMlKit();
  if (!module) return { text: null, error: 'ML Kit module not loaded' };
  try {
    if (typeof module.isSupported === 'function' && !module.isSupported()) {
      return { text: null, error: 'ML Kit reports the device as unsupported' };
    }
    const result: any = await withTimeout<any>(module.recognizeText(uri), MLKIT_TIMEOUT_MS, 'ML Kit');
    const text = typeof result?.text === 'string' ? result.text.trim() : '';
    return { text: text || null, error: null };
  } catch (error) {
    return { text: null, error: `ML Kit: ${messageOf(error)}` };
  }
}

async function readWithTesseract(uri: string, lang: string, mode: 'auto' | 'column' | 'band'): Promise<EngineRead> {
  const module = loadTesseract();
  if (!module) return { text: null, error: 'Tesseract module not loaded' };
  try {
    const raw = await withTimeout(module.recognize(uri, lang, mode), TESSERACT_TIMEOUT_MS, 'Tesseract');
    const text = typeof raw === 'string' ? raw.trim() : '';
    return { text: text || null, error: null };
  } catch (error) {
    return { text: null, error: `Tesseract: ${messageOf(error)}` };
  }
}

/** Maps an engine's error text onto the reason the screen explains. */
function classify(detail: string): OcrFailure {
  const text = detail.toLowerCase();
  if (text.includes('timed out')) return 'timeout';
  if (text.includes('traineddata') || text.includes('could not start')) return 'model';
  if (text.includes('could not read the image') || text.includes('could not decode') || text.includes('image')) return 'image';
  return 'failed';
}

/** Runs ML Kit first, then Tesseract, and hands back whatever text came out. */
export async function readReceiptText(uri: string, preferArabic = false): Promise<OcrOutcome> {
  if (!ocrAvailable()) {
    return {
      ok: false,
      reason: 'unavailable',
      engine: null,
      detail: 'No OCR module in this build',
    };
  }

  const attempts: OcrAttempt[] = [];
  let mlkit: EngineRead = { text: null, error: null };
  let tesseract: EngineRead = { text: null, error: null };
  const takeMlKit = async () => {
    mlkit = await readWithMlKit(uri);
    if (mlkit.text) attempts.push({ engine: 'mlkit', text: mlkit.text });
    return mlkit.text !== null && parseReceiptText(mlkit.text).total !== null;
  };
  const takeTesseract = async (mode: 'auto' | 'column' | 'band') => {
    const result = await readWithTesseract(uri, preferArabic ? 'ara+eng' : 'eng+ara', mode);
    tesseract = { text: result.text ?? tesseract.text, error: result.error ?? tesseract.error };
    if (result.text) attempts.push({ engine: 'tesseract', text: result.text, band: mode === 'band' });
    return result.text !== null && (mode === 'band' ? explicitReceiptTotals(result.text.split(/\r?\n/)).length === 1 : parseReceiptText(result.text).total !== null);
  };
  // An Arabic receipt should get the Arabic-capable engine before any guess from the Latin model.
  if (preferArabic) {
    const full = await takeTesseract('column');
    const labelled = attempts.some((a) => explicitReceiptTotals(a.text.split(/\r?\n/)).length === 1);
    if (!labelled && !tesseract.error) {
      const band = await takeTesseract('band');
      if (!band && !full && !tesseract.error) await takeTesseract('auto');
    }
    if (!attempts.some((a) => a.band ? explicitReceiptTotals(a.text.split(/\r?\n/)).length === 1 : parseReceiptText(a.text).total !== null)) await takeMlKit();
  } else if (!(await takeMlKit()) && !(await takeTesseract('auto')) && !tesseract.error) await takeTesseract('band');
  if (attempts.length) return { ok: true, attempts };

  const details = [mlkit.error, tesseract.error].filter((entry): entry is string => Boolean(entry));
  const detail = details.join(' | ') || 'Both engines returned empty text';
  const engine: OcrEngine | null = tesseract.error ? 'tesseract' : mlkit.error ? 'mlkit' : null;
  // Two engines that ran cleanly and simply saw no text is a different problem
  // from an engine that threw, and the screen words it differently.
  const reason: OcrFailure = details.length ? classify(detail) : 'no-text';
  return { ok: false, reason, engine, detail };
}

declare function require(name: string): any;
