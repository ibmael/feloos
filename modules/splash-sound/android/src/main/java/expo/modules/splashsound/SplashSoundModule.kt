package expo.modules.splashsound

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.MediaPlayer
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Plays the launch sound with the phone's own player, so no audio library is shipped for it. */
class SplashSoundModule : Module() {
  // Held while it plays: a player nobody refers to can be collected and cut off.
  private var player: MediaPlayer? = null

  override fun definition() = ModuleDefinition {
    Name("SplashSound")
    Function("play") { play() }
    OnDestroy { stop() }
  }

  private fun play() {
    val context = appContext.reactContext ?: return
    val audio = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return
    // A phone on silent stays silent, and nobody's music gets a splash over it.
    if (audio.ringerMode != AudioManager.RINGER_MODE_NORMAL || audio.isMusicActive) return
    stop()
    val attributes = AudioAttributes.Builder()
      .setUsage(AudioAttributes.USAGE_MEDIA)
      .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
      .build()
    try {
      player = MediaPlayer.create(context, R.raw.feloos_splash, attributes, audio.generateAudioSessionId())?.apply {
        setOnCompletionListener { stop() }
        start()
      }
    } catch (_: IllegalStateException) {
      // The app opens the same way without its sound.
      stop()
    }
  }

  private fun stop() {
    player?.release()
    player = null
  }
}
