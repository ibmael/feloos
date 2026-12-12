import { requireNativeModule } from 'expo';

export interface RawNotification {
  id: string;
  package: string;
  title: string;
  text: string;
  postedAt: number;
}

interface NativeNotificationCapture {
  isEnabled(): boolean;
  openSettings(): void;
  drain(): string;
  peek(): string;
  clear(): void;
}

function loadNative(): NativeNotificationCapture | null {
  try {
    return requireNativeModule('NotificationCapture') as NativeNotificationCapture;
  } catch {
    return null;
  }
}

/** True when this build can read notifications at all (Android only). */
export function captureAvailable(): boolean {
  return loadNative() !== null;
}

/** True when the user has granted notification access in Android settings. */
export function captureEnabled(): boolean {
  const native = loadNative();
  if (!native) return false;
  try {
    return native.isEnabled();
  } catch {
    return false;
  }
}

/** Opens the exact Android screen where notification access is granted. */
export function openCaptureSettings(): boolean {
  const native = loadNative();
  if (!native) return false;
  try {
    native.openSettings();
    return true;
  } catch {
    return false;
  }
}

function parseList(raw: string): RawNotification[] {
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is RawNotification =>
        Boolean(item) && typeof item.package === 'string' && typeof item.text === 'string' && typeof item.postedAt === 'number'
    );
  } catch {
    return [];
  }
}

/** Everything captured since the last drain, newest last. */
export function drainNotifications(): RawNotification[] {
  const native = loadNative();
  if (!native) return [];
  try {
    return parseList(native.drain());
  } catch {
    return [];
  }
}

export function peekNotifications(): RawNotification[] {
  const native = loadNative();
  if (!native) return [];
  try {
    return parseList(native.peek());
  } catch {
    return [];
  }
}
