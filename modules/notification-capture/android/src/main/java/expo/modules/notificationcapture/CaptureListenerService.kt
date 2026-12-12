package expo.modules.notificationcapture

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

class CaptureListenerService : NotificationListenerService() {
  override fun onNotificationPosted(sbn: StatusBarNotification?) {
    val pkg = sbn?.packageName ?: return
    if (!PaymentNotification.supports(pkg)) return // Do not look at text from other apps.
    val notification = sbn.notification ?: return
    if (notification.flags and (Notification.FLAG_ONGOING_EVENT or Notification.FLAG_GROUP_SUMMARY) != 0) return
    try {
      val extras = notification.extras ?: return
      val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
      val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString().orEmpty()
      val big = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString().orEmpty()
      val match = PaymentNotification.parse(pkg, title, if (big.length > text.length) big else text) ?: return
      val id = captureFingerprint("push:${sbn.key}:${sbn.postTime}")
      NotificationStore.append(applicationContext, id, sbn.postTime, "notification", match)
    } catch (_: Exception) {
      // Bad or incomplete notifications are skipped. Never log their contents.
    }
  }
}
