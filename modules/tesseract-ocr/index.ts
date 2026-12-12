import { requireNativeModule } from 'expo';

const native = requireNativeModule('TesseractOcr');

/** Reads text from an image file URI on the device. `lang` uses Tesseract's "+" form, e.g. "ara+eng". */
export function recognize(uri: string, lang = 'ara+eng'): Promise<string> {
  return native.recognize(uri, lang);
}
