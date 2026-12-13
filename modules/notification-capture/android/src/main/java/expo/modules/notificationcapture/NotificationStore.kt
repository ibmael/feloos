package expo.modules.notificationcapture

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/** Bounded local queue of payment fields only. Raw notifications never enter it. */
internal object NotificationStore {
  private const val PREFS = "feloos_notification_capture"
  private const val KEY = "payment_drafts_v2"
  private const val MAX_ITEMS = 200

  private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
  private fun read(context: Context) = JSONArray(prefs(context).getString(KEY, "[]") ?: "[]")

  @Synchronized
  fun append(context: Context, id: String, postedAt: Long, channel: String, match: PaymentNotification.Match) {
    val items = read(context)
    if ((0 until items.length()).any { items.getJSONObject(it).optString("id") == id }) return
    items.put(JSONObject().put("id", id).put("postedAt", postedAt)
      .put("channel", channel).put("amount", match.amount).put("currency", match.currency).put("kind", match.kind)
      .put("merchant", match.merchant ?: JSONObject.NULL).put("source", match.source)
      .put("card", match.card ?: JSONObject.NULL).put("incomeClass", match.incomeClass ?: JSONObject.NULL))
    val trimmed = JSONArray()
    for (index in maxOf(0, items.length() - MAX_ITEMS) until items.length()) trimmed.put(items.get(index))
    prefs(context).edit().remove("pending").putString(KEY, trimmed.toString()).apply()
  }

  @Synchronized
  fun peek(context: Context): String = read(context).toString()

  @Synchronized
  fun acknowledge(context: Context, ids: List<String>) {
    val items = read(context)
    val seen = ids.toHashSet()
    val next = JSONArray()
    for (index in 0 until items.length()) {
      val item = items.getJSONObject(index)
      if (item.optString("id") !in seen) next.put(item)
    }
    prefs(context).edit().remove("pending").putString(KEY, next.toString()).apply()
  }

  @Synchronized
  fun clear(context: Context) {
    prefs(context).edit().remove("pending").remove(KEY).apply()
  }
}
