package expo.modules.notificationcapture

import android.content.Intent
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class NotificationCaptureModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("NotificationCapture")

    /** Whether the user has granted notification access to this app. */
    Function("isEnabled") {
      val context = appContext.reactContext ?: return@Function false
      val enabled = NotificationManagerCompat.getEnabledListenerPackages(context)
      enabled.contains(context.packageName)
    }

    /** Opens the system screen where notification access is granted. */
    Function("openSettings") {
      val context = appContext.reactContext
      if (context != null) {
        val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
      }
    }

    Function("peek") {
      val context = appContext.reactContext
      if (context == null) "[]" else NotificationStore.peek(context)
    }

    Function("drain") {
      val context = appContext.reactContext
      if (context == null) "[]" else NotificationStore.drain(context)
    }

    Function("clear") {
      val context = appContext.reactContext
      if (context != null) NotificationStore.clear(context)
    }
  }
}
