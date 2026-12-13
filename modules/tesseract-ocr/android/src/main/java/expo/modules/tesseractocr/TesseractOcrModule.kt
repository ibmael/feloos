package expo.modules.tesseractocr

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import com.googlecode.tesseract.android.TessBaseAPI
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

/**
 * Tesseract 4 running on the device. The traineddata files ship inside the APK
 * assets and are copied to app storage the first time they are needed.
 */
class TesseractOcrModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("TesseractOcr")

    AsyncFunction("recognize") { uri: String, lang: String ->
      val context = appContext.reactContext ?: throw IllegalStateException("No Android context")
      val root = File(context.filesDir, "tesseract")
      val tessdata = File(root, "tessdata")
      if (!tessdata.exists() && !tessdata.mkdirs()) {
        throw IllegalStateException("Could not create the tessdata folder")
      }

      val languages = lang.split("+").map { it.trim() }.filter { it.isNotEmpty() }
      for (code in languages) {
        val target = File(tessdata, "$code.traineddata")
        if (!target.exists() || target.length() == 0L) {
          try {
            context.assets.open("tessdata/$code.traineddata").use { input ->
              target.outputStream().use { output -> input.copyTo(output) }
            }
          } catch (error: Exception) {
            throw IllegalStateException("Missing traineddata for $code", error)
          }
        }
      }

      val path = uri.removePrefix("file://").removePrefix("content://")
      val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
      BitmapFactory.decodeFile(path, bounds)
      if (bounds.outWidth <= 0 || bounds.outHeight <= 0) {
        throw IllegalStateException("Could not read the image")
      }
      var sample = 1
      val longest = maxOf(bounds.outWidth, bounds.outHeight)
      while (longest / sample > 1800) sample *= 2
      val bitmap = BitmapFactory.decodeFile(path, BitmapFactory.Options().apply { inSampleSize = sample })
        ?: throw IllegalStateException("Could not decode the image")

      val api = TessBaseAPI()
      try {
        if (!api.init(root.absolutePath, languages.joinToString("+"))) {
          throw IllegalStateException("Tesseract could not start with $lang")
        }
        api.setPageSegMode(TessBaseAPI.PageSegMode.PSM_AUTO)
        api.setImage(bitmap)
        api.utF8Text ?: ""
      } finally {
        api.recycle()
        bitmap.recycle()
      }
    }
  }
}
