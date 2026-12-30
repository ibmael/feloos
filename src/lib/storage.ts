import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Android cannot read back a stored value past 2 MB, and a photo or a few years of
 * entries can get there. Long text is cut into parts, written in one transaction.
 */
const PART = 400_000;
const MARK = 'parts:';

export async function saveText(key: string, text: string): Promise<void> {
  if (text.length <= PART) return AsyncStorage.setItem(key, text);
  const parts: [string, string][] = [];
  for (let at = 0; at < text.length; ) {
    let end = Math.min(text.length, at + PART);
    // Never between the two halves of an emoji.
    const last = text.charCodeAt(end - 1);
    if (end < text.length && last >= 0xd800 && last <= 0xdbff) end -= 1;
    parts.push([`${key}.${parts.length}`, text.slice(at, end)]);
    at = end;
  }
  await AsyncStorage.multiSet([...parts, [key, `${MARK}${parts.length}`]]);
}

/** Null when nothing was ever saved. Throws when something was and it cannot be read. */
export async function loadText(key: string): Promise<string | null> {
  const text = await AsyncStorage.getItem(key);
  if (!text?.startsWith(MARK)) return text;
  const keys = Array.from({ length: Number(text.slice(MARK.length)) }, (_, index) => `${key}.${index}`);
  const parts = await AsyncStorage.multiGet(keys);
  if (!parts.length || parts.some(([, value]) => value === null)) throw new Error('A stored part is missing');
  return parts.map(([, value]) => value).join('');
}
