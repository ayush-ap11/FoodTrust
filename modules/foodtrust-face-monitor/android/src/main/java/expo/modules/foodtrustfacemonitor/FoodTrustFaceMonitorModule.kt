package expo.modules.foodtrustfacemonitor

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class FoodTrustFaceMonitorModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("FoodTrustFaceMonitor")

    Function("isNativeDetectorAvailable") {
      return@Function true
    }

    View(FoodTrustFaceMonitorView::class) {
      Events("onFaceObservation", "onCameraReady", "onMountError")

      Prop("active") { view: FoodTrustFaceMonitorView, active: Boolean ->
        view.setMonitoringActive(active)
      }

      Prop("analysisIntervalMs") { view: FoodTrustFaceMonitorView, intervalMs: Int ->
        view.setAnalysisIntervalMs(intervalMs.coerceIn(150, 2000))
      }
    }
  }
}
