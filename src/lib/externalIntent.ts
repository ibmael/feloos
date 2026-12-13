/**
 * Marks the stretch where Feloos has handed control to another activity - camera,
 * gallery, file picker, share sheet, system settings. The app lock must treat the
 * trip back as a return to work, not as a fresh open.
 */
let pending = 0;

export const externalIntentActive = () => pending > 0;

export async function withExternalIntent<T>(run: () => Promise<T>): Promise<T> {
  pending += 1;
  try {
    return await run();
  } finally {
    pending = Math.max(0, pending - 1);
  }
}
