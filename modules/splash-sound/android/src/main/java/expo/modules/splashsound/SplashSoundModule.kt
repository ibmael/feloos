package expo.modules.splashsound

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.MediaPlayer
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Plays the app's own short sounds with the phone's own player, so no audio library is shipped for it. */
class SplashSoundModule : Module() {
  // Held while it plays: a player nobody refers to can be collected and cut off.
  private var player: MediaPlayer? = null

  override fun definition() = ModuleDefinition {
    Name("SplashSound")
    Function("play") { name: String -> play(name) }
    OnDestroy { stop() }
  }

  // Named one by one, so resource shrinking can see that each file is used.
  private fun file(name: String): Int? = when (name) {
    "splash" -> R.raw.feloos_splash
    "spend" -> R.raw.feloos_spend
    "income" -> R.raw.feloos_income
    "saved" -> R.raw.feloos_saved
    "reached" -> R.raw.feloos_reached
    "removed" -> R.raw.feloos_removed
    "undone" -> R.raw.feloos_undone
    "done" -> R.raw.feloos_done
    "alert" -> R.raw.feloos_alert
    "over" -> R.raw.feloos_over
    else -> null
  }

  private fun play(name: String) {
    val sound = file(name) ?: return
    val context = appContext.reactContext ?: return
    val audio = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return
    // A phone on silent stays silent, and nobody's music gets a splash over it.
    // While one of ours is playing, the music that is active is that one.
    if (audio.ringerMode != AudioManager.RINGER_MODE_NORMAL || (player == null && audio.isMusicActive)) return
    stop()
    val attributes = AudioAttributes.Builder()
      .setUsage(AudioAttributes.USAGE_MEDIA)
      .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
      .build()
    try {
      player = MediaPlayer.create(context, sound, attributes, audio.generateAudioSessionId())?.apply {
        setOnCompletionListener { stop() }
        start()
      }
    } catch (_: IllegalStateException) {
      // The app works the same way without its sound.
      stop()
    }
  }

  private fun stop() {
    player?.release()
    player = null
  }
}
