package expo.modules.quickaddwidget

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class QuickAddWidgetModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("QuickAddWidget")
    Function("configure") { language: String, theme: String ->
      appContext.reactContext?.let { QuickAddProvider.configure(it, language, theme) }
    }
  }
}
