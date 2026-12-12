package expo.modules.notificationcapture

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony
import java.security.MessageDigest

internal fun captureFingerprint(value: String): String = MessageDigest.getInstance("SHA-256")
  .digest(value.toByteArray(Charsets.UTF_8)).joinToString("") { "%02x".format(it) }

/** Only receives new SMS. It does not access the inbox or become the SMS app. */
class BankSmsReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return
    try {
      val parts = Telephony.Sms.Intents.getMessagesFromIntent(intent)
      val first = parts.firstOrNull() ?: return
      val sender = first.originatingAddress ?: return
      if (PaymentNotification.smsSource(sender) == null || parts.any { it?.originatingAddress != sender }) return
      val body = parts.joinToString("") { it?.messageBody.orEmpty() }.take(768)
      val match = PaymentNotification.parseSms(sender, body) ?: return
      val postedAt = System.currentTimeMillis()
      val id = captureFingerprint("sms:$sender:${first.timestampMillis}:$body")
      NotificationStore.append(context, id, postedAt, "sms", match)
    } catch (_: Exception) {
      // Never store or log messages or exceptions that may contain their text.
    }
  }
}
