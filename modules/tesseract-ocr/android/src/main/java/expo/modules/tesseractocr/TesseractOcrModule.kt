package expo.modules.tesseractocr

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import androidx.exifinterface.media.ExifInterface
import android.net.Uri
import com.googlecode.tesseract.android.TessBaseAPI
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.util.concurrent.Semaphore

/**
 * Tesseract 4 running on the device. The traineddata files ship inside the APK
 * assets and are copied to app storage the first time they are needed.
 */
class TesseractOcrModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("TesseractOcr")

    AsyncFunction("recognize") { uri: String, lang: String ->
      if (!ocrSlot.tryAcquire()) throw IllegalStateException("A receipt scan is already running")
      var temporary: File? = null
      var bitmap: Bitmap? = null
      var api: TessBaseAPI? = null
      try {
        val context = appContext.reactContext ?: throw IllegalStateException("No Android context")
        val root = File(context.filesDir, "tesseract")
        val tessdata = File(root, "tessdata")
        if (!tessdata.isDirectory && !tessdata.mkdirs()) {
          throw IllegalStateException("Could not create the tessdata folder")
        }
        val languages = lang.split("+")
        require(languages.isNotEmpty() && languages.all { it == "ara" || it == "eng" })
        for (code in languages) {
          val target = File(tessdata, "$code.traineddata")
          if (!target.isFile || target.length() == 0L) {
            val staged = File.createTempFile("model-", ".tmp", tessdata)
            try {
              context.assets.open("tessdata/$code.traineddata").use { input ->
                staged.outputStream().use { output -> input.copyTo(output) }
              }
              check(staged.renameTo(target)) { "Could not save traineddata for $code" }
            } catch (error: Exception) {
              throw IllegalStateException("Missing traineddata for $code", error)
            } finally {
              staged.delete()
            }
          }
        }

        val inputUri = Uri.parse(uri)
        val path = when (inputUri.scheme) {
          "content" -> {
            val target = File.createTempFile("ocr-", ".img", context.cacheDir)
            temporary = target
            context.contentResolver.openInputStream(inputUri).use { input ->
              requireNotNull(input) { "Could not open the picked image" }
              target.outputStream().use { output -> input.copyTo(output) }
            }
            target.absolutePath
          }
          "file" -> requireNotNull(inputUri.path) { "Could not open the image path" }
          else -> uri
        }
        bitmap = decodeUpright(path)
        val engine = TessBaseAPI()
        api = engine
        if (!engine.init(root.absolutePath, lang)) throw IllegalStateException("Tesseract could not start with $lang")
        engine.setPageSegMode(TessBaseAPI.PageSegMode.PSM_AUTO)
        engine.setImage(bitmap)
        engine.utF8Text ?: ""
      } finally {
        try { api?.recycle() } finally {
          bitmap?.recycle()
          temporary?.delete()
          ocrSlot.release()
        }
      }
    }
  }

  private fun decodeUpright(path: String): Bitmap {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(path, bounds)
    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) throw IllegalStateException("Could not read the image")
    val longest = maxOf(bounds.outWidth, bounds.outHeight)
    var sample = 1
    while (longest / sample > 4700) sample *= 2
    val decoded = BitmapFactory.decodeFile(path, BitmapFactory.Options().apply {
      inSampleSize = sample
      inPreferredConfig = Bitmap.Config.ARGB_8888
    }) ?: throw IllegalStateException("Could not decode the image")
    val exif = runCatching { ExifInterface(path) }.getOrNull()
    val scale = minOf(1f, 2350f / maxOf(decoded.width, decoded.height))
    if (scale == 1f && exif?.rotationDegrees in listOf(null, 0) && exif?.isFlipped != true) return decoded
    val transform = Matrix().apply {
      if (exif?.isFlipped == true) postScale(-1f, 1f)
      postRotate((exif?.rotationDegrees ?: 0).toFloat())
      postScale(scale, scale)
    }
    var transformed: Bitmap? = null
    try {
      transformed = Bitmap.createBitmap(decoded, 0, 0, decoded.width, decoded.height, transform, true)
      return transformed
    } finally {
      if (transformed !== decoded) decoded.recycle()
    }
  }

  private companion object {
    val ocrSlot = Semaphore(1)
  }
}
