import * as ImagePicker from 'expo-image-picker';
import { withExternalIntent } from './externalIntent';

/**
 * Opens the photo library and returns a small, self-contained data URI so the
 * avatar survives restarts without a file-system dependency. Returns null when
 * the person cancels or denies access.
 */
export async function pickAvatar(): Promise<string | null> {
  try {
    const permission = await withExternalIntent(() => ImagePicker.requestMediaLibraryPermissionsAsync());
    if (!permission.granted) return null;
    const result = await withExternalIntent(() => ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.4,
      base64: true,
    }));
    if (result.canceled || !result.assets?.length) return null;
    const asset = result.assets[0];
    if (asset.base64) return `data:${asset.mimeType ?? 'image/jpeg'};base64,${asset.base64}`;
    return asset.uri;
  } catch {
    return null;
  }
}
