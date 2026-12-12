package expo.modules.notificationcapture

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/**
 * A small ring buffer of the notifications we have seen, kept in shared
 * preferences so the app can pick them up even if it was closed when they
 * arrived. Capped so it can never grow without limit.
 */
object NotificationStore {
  private const val PREFS = "feloos_notification_capture"
  private const val KEY = "pending"
  private const val MAX_ITEMS = 300

  @Synchronized
  fun append(context: Context, pkg: String, title: String, text: String, postedAt: Long) {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val items = JSONArray(prefs.getString(KEY, "[]") ?: "[]")
    val item = JSONObject()
      .put("id", "$pkg:$postedAt")
      .put("package", pkg)
      .put("title", title)
      .put("text", text)
      .put("postedAt", postedAt)
    items.put(item)
    val trimmed = JSONArray()
    val start = maxOf(0, items.length() - MAX_ITEMS)
    for (index in start until items.length()) trimmed.put(items.get(index))
    prefs.edit().putString(KEY, trimmed.toString()).apply()
  }

  @Synchronized
  fun peek(context: Context): String {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    return prefs.getString(KEY, "[]") ?: "[]"
  }

  @Synchronized
  fun drain(context: Context): String {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val value = prefs.getString(KEY, "[]") ?: "[]"
    prefs.edit().putString(KEY, "[]").apply()
    return value
  }

  @Synchronized
  fun clear(context: Context) {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    prefs.edit().putString(KEY, "[]").apply()
  }
}
