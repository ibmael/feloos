import type { ComponentRef, RefObject } from 'react';
import { Platform, type View } from 'react-native';
import * as Share from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';
import { withExternalIntent } from './externalIntent';

/** Turns a view into a picture and opens the share sheet. The browser preview downloads it. */
export async function shareView(view: RefObject<ComponentRef<typeof View> | null>, name: string): Promise<void> {
  if (Platform.OS === 'web') {
    const link = document.createElement('a');
    link.href = await captureRef(view, { format: 'png', result: 'data-uri' });
    link.download = `${name}.png`;
    link.click();
    return;
  }
  if (!(await Share.isAvailableAsync())) throw new Error('No share sheet');
  const uri = await captureRef(view, { format: 'png', result: 'tmpfile', fileName: name });
  await withExternalIntent(() => Share.shareAsync(uri, { mimeType: 'image/png' }));
}
