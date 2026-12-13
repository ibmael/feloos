/**
 * Registers the notification listener service in the Android manifest. The
 * service is guarded by BIND_NOTIFICATION_LISTENER_SERVICE, so only the system
 * can bind it, and only after the user grants notification access.
 */
const { withAndroidManifest, withDangerousMod, withGradleProperties } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const SERVICE = 'expo.modules.notificationcapture.CaptureListenerService';

const KEEP = `<?xml version="1.0" encoding="utf-8"?>
<!-- The chime is named from JavaScript, so the resource shrinker cannot see the
     reference and would strip it out of the release APK. -->
<resources xmlns:tools="http://schemas.android.com/tools" tools:keep="@raw/feloos_chime" />
`;

/**
 * Keeps the notification chime in the release APK. The sound is referenced by name
 * from JavaScript, so nothing in the compiled code points at it and resource
 * shrinking would otherwise drop it.
 */
function withChimeKeepRule(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const dir = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res', 'raw');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'keep.xml'), KEEP);
      return cfg;
    },
  ]);
}

/**
 * The chime is a raw resource named only from JavaScript. Resource shrinking has no
 * compiled reference to it and drops it, which makes the app fall back to the system
 * sound with no error, so shrinking stays off for this app.
 */
function withResourceShrinkingOff(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const file = path.join(cfg.modRequest.platformProjectRoot, 'gradle.properties');
      const key = 'android.enableShrinkResourcesInReleaseBuilds';
      const body = fs.readFileSync(file, 'utf8');
      const next = body.match(new RegExp('^' + key + '=.*$', 'm'))
        ? body.replace(new RegExp('^' + key + '=.*$', 'm'), key + '=false')
        : body.trimEnd() + '\n' + key + '=false\n';
      fs.writeFileSync(file, next);
      return cfg;
    },
  ]);
}

module.exports = function withNotificationCapture(config) {
  config = withChimeKeepRule(config);
  config = withResourceShrinkingOff(config);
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
    if (process.env.FELOOS_BANK_SMS === '1') {
      application.receiver ??= [];
      const receiver = 'expo.modules.notificationcapture.BankSmsReceiver';
      if (!application.receiver.some((entry) => entry.$?.['android:name'] === receiver)) {
        application.receiver.push({
          $: { 'android:name': receiver, 'android:exported': 'true', 'android:permission': 'android.permission.BROADCAST_SMS' },
          'intent-filter': [{ action: [{ $: { 'android:name': 'android.provider.Telephony.SMS_RECEIVED' } }] }],
        });
      }
      manifest['uses-permission'] ??= [];
      if (!manifest['uses-permission'].some((entry) => entry.$?.['android:name'] === 'android.permission.RECEIVE_SMS')) {
        manifest['uses-permission'].push({ $: { 'android:name': 'android.permission.RECEIVE_SMS' } });
      }
    }
    return cfg;
  });
};
