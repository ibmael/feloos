import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** The lightest tick a phone has, for a finger moving from one day to the next. */
export function tick(): void {
  if (Platform.OS === 'web') return;
  void Haptics.selectionAsync().catch(() => undefined);
}
