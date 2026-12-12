package expo.modules.notificationcapture

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/**
 * Reads the notification text of the apps that announce a purchase: InstaPay,
 * the bank apps and the wallet apps. It never acts on a notification itself;
 * it only copies the text into the store so the app can parse it and ask the
 * user to confirm.
 */
class CaptureListenerService : NotificationListenerService() {
  override fun onNotificationPosted(sbn: StatusBarNotification?) {
    val notification = sbn?.notification ?: return
    val pkg = sbn.packageName ?: return
    val context = applicationContext ?: return
    if (pkg == context.packageName) return
    if (notification.flags and Notification.FLAG_ONGOING_EVENT != 0) return
    if (notification.flags and Notification.FLAG_GROUP_SUMMARY != 0) return

    val extras = notification.extras ?: return
    val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim().orEmpty()
    val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.trim().orEmpty()
    val big = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()?.trim().orEmpty()
    val body = if (big.length > text.length) big else text
    if (body.isEmpty()) return

    try {
      NotificationStore.append(context, pkg, title, body, sbn.postTime)
    } catch (_: Throwable) {
      // Never let a capture failure crash the listener.
    }
  }
}
