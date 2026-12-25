import { useStore } from '../store';
import { makeBackup } from './backup';
import { exportFile } from './backupFiles';

/**
 * Hands the full copy to the share sheet and notes the day. The phone does not say whether
 * the file was really kept, so the message lets him take the note back.
 */
export function useBackup(): () => Promise<void> {
  const { state, t, actions } = useStore();
  return async () => {
    const before = state.settings.lastBackup;
    const lastBackup = Date.now();
    await exportFile('Feloos-backup.json', makeBackup({ ...state, settings: { ...state.settings, lastBackup } }), 'application/json');
    actions.updateSettings({ lastBackup, backupSnooze: undefined });
    actions.showToast({ tone: 'info', title: t('backupNoted'), body: t('backupNotedBody'), undo: () => actions.updateSettings({ lastBackup: before }) });
  };
}
