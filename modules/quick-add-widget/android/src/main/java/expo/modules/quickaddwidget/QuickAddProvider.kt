package expo.modules.quickaddwidget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.net.Uri
import android.widget.RemoteViews
import java.util.Locale

class QuickAddProvider : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    update(context, manager, ids)
  }

  companion object {
    private const val PREFS = "feloos_widget_appearance"
    fun configure(context: Context, language: String, theme: String) {
      context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
        .putString("language", language).putString("theme", theme).apply()
      val manager = AppWidgetManager.getInstance(context)
      update(context, manager, manager.getAppWidgetIds(ComponentName(context, QuickAddProvider::class.java)))
    }
    private fun update(context: Context, manager: AppWidgetManager, ids: IntArray) {
      if (ids.isEmpty()) return
      val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      val language = prefs.getString("language", null)
      val localized = if (language == null) context else context.createConfigurationContext(
        Configuration(context.resources.configuration).apply { setLocale(Locale.forLanguageTag(language)) })
      val dark = when (prefs.getString("theme", "system")) {
        "dark" -> true
        "light" -> false
        else -> (context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
      }
      val launch = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return
      launch.action = Intent.ACTION_VIEW
      launch.data = Uri.parse("feloos://quick-add")
      launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
      val tap = PendingIntent.getActivity(context, 7301, launch, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
      val view = RemoteViews(context.packageName, R.layout.feloos_quick_add)
      view.setTextViewText(R.id.feloos_quick_label, localized.getString(R.string.feloos_widget_name))
      view.setInt(R.id.feloos_quick_root, "setBackgroundResource", if (dark) R.drawable.feloos_widget_dark else R.drawable.feloos_widget_light)
      view.setOnClickPendingIntent(R.id.feloos_quick_root, tap)
      manager.updateAppWidget(ids, view)
    }
  }
}
