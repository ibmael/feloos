/**
 * Registers the notification listener service in the Android manifest. The
 * service is guarded by BIND_NOTIFICATION_LISTENER_SERVICE, so only the system
 * can bind it, and only after the user grants notification access.
 */
const { withAndroidManifest } = require('expo/config-plugins');

const SERVICE = 'expo.modules.notificationcapture.CaptureListenerService';

module.exports = function withNotificationCapture(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    const application = manifest.application?.[0];
    if (!application) return cfg;
    const services = application.service ?? [];
    if (services.some((entry) => entry.$?.['android:name'] === SERVICE)) return cfg;
    services.push({
      $: {
        'android:name': SERVICE,
        'android:exported': 'false',
        'android:label': 'Feloos',
        'android:permission': 'android.permission.BIND_NOTIFICATION_LISTENER_SERVICE',
      },
      'intent-filter': [
        { action: [{ $: { 'android:name': 'android.service.notification.NotificationListenerService' } }] },
      ],
    });
    application.service = services;
    return cfg;
  });
};
