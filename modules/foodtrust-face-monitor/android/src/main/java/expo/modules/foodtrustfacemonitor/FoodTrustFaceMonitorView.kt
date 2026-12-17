package expo.modules.foodtrustfacemonitor

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Rect
import android.os.SystemClock
import android.util.Size
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.lifecycle.LifecycleOwner
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.face.Face
import com.google.mlkit.vision.face.FaceDetection
import com.google.mlkit.vision.face.FaceDetector
import com.google.mlkit.vision.face.FaceDetectorOptions
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sqrt

/**
 * Single-session Android CameraX + Google ML Kit Face Detection view.
 * Processes downsampled YUV frames off the UI thread with at most one frame in flight,
 * emits only numeric observations (zero images, landmarks, or embeddings leave native).
 */
@SuppressLint("ViewConstructor")
class FoodTrustFaceMonitorView(
  context: Context,
  appContext: AppContext
) : ExpoView(context, appContext) {

  private val onFaceObservation by EventDispatcher()
  private val onCameraReady by EventDispatcher()
  private val onMountError by EventDispatcher()

  private val previewView = PreviewView(context).apply {
    layoutParams = LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT)
    implementationMode = PreviewView.ImplementationMode.COMPATIBLE
  }

  private val cameraExecutor: ExecutorService = Executors.newSingleThreadExecutor()
  private val isProcessing = AtomicBoolean(false)
  private val isDetached = AtomicBoolean(false)
  @Volatile private var monitoringActive = false
  @Volatile private var analysisIntervalMs = 250L
  @Volatile private var lastAnalyzedAtMs = 0L
  private var cameraProvider: ProcessCameraProvider? = null

  private val faceDetector: FaceDetector = FaceDetection.getClient(
    FaceDetectorOptions.Builder()
      .setPerformanceMode(FaceDetectorOptions.PERFORMANCE_MODE_FAST)
      .setMinFaceSize(0.12f)
      .build()
  )

  init {
    addView(previewView)
  }

  fun setMonitoringActive(active: Boolean) {
    if (monitoringActive == active) return
    monitoringActive = active
    if (active) {
      startCamera()
    } else {
      stopCamera()
    }
  }

  fun setAnalysisIntervalMs(intervalMs: Int) {
    analysisIntervalMs = intervalMs.toLong()
  }

  private fun startCamera() {
    val providerFuture = ProcessCameraProvider.getInstance(context)
    providerFuture.addListener({
      try {
        val provider = providerFuture.get()
        cameraProvider = provider

        val preview = Preview.Builder().build().also {
          it.setSurfaceProvider(previewView.surfaceProvider)
        }

        val resolutionSelector = ResolutionSelector.Builder()
          .setResolutionStrategy(
            ResolutionStrategy(
              Size(640, 480),
              ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER
            )
          )
          .build()

        val imageAnalysis = ImageAnalysis.Builder()
          .setResolutionSelector(resolutionSelector)
          .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
          .build()
          .also { analysis ->
            analysis.setAnalyzer(cameraExecutor) { imageProxy ->
              analyzeFrame(imageProxy)
            }
          }

        val lifecycleOwner = (appContext.currentActivity as? LifecycleOwner)
          ?: (context as? LifecycleOwner)
        if (lifecycleOwner == null) {
          onMountError(mapOf("message" to "missing_lifecycle_owner"))
          return@addListener
        }

        provider.unbindAll()
        provider.bindToLifecycle(
          lifecycleOwner,
          CameraSelector.DEFAULT_FRONT_CAMERA,
          preview,
          imageAnalysis
        )
        onCameraReady(emptyMap<String, Any>())
      } catch (e: Exception) {
        onMountError(mapOf("message" to (e.message ?: "camera_bind_failed")))
      }
    }, ContextCompat.getMainExecutor(context))
  }

  private fun stopCamera() {
    try {
      cameraProvider?.unbindAll()
    } catch (_: Exception) {
    }
  }

  @SuppressLint("UnsafeOptInUsageError")
  private fun analyzeFrame(imageProxy: ImageProxy) {
    val nowMs = SystemClock.elapsedRealtime()
    if (!monitoringActive ||
      nowMs - lastAnalyzedAtMs < analysisIntervalMs ||
      !isProcessing.compareAndSet(false, true)
    ) {
      imageProxy.close()
      return
    }

    val mediaImage = imageProxy.image
    if (mediaImage == null) {
      isProcessing.set(false)
      imageProxy.close()
      return
    }

    lastAnalyzedAtMs = nowMs
    val startedNs = SystemClock.elapsedRealtimeNanos()
    val rotation = imageProxy.imageInfo.rotationDegrees
    val inputImage = InputImage.fromMediaImage(mediaImage, rotation)

    val uprightWidth = if (rotation == 90 || rotation == 270) imageProxy.height else imageProxy.width
    val uprightHeight = if (rotation == 90 || rotation == 270) imageProxy.width else imageProxy.height

    faceDetector.process(inputImage)
      .addOnSuccessListener { faces ->
        if (isDetached.get() || !monitoringActive) return@addOnSuccessListener
        val primary = selectPrimaryFace(faces)
        val primaryMap = primary?.let { face ->
          normalizeFaceBox(face.boundingBox, uprightWidth, uprightHeight)
        }
        val frameMetrics = computeYuvMetrics(imageProxy, primary?.boundingBox, rotation)
        val elapsedMs = ((SystemClock.elapsedRealtimeNanos() - startedNs) / 1_000_000.0)

        val payload: Map<String, Any> = buildMap {
          put("timestampMs", System.currentTimeMillis().toDouble())
          put("faceCount", faces.size)
          if (primaryMap != null) {
            put("primaryFace", primaryMap)
          }
          put("backgroundSampleCount", frameMetrics.bgCount)
          put("backgroundMeanLuma", frameMetrics.bgMeanLuma)
          put("backgroundChromaSaturation", frameMetrics.bgMeanSat)
          put("backgroundLumaVariance", frameMetrics.bgLumaVariance)
          put("frameMeanLuma", frameMetrics.frameMeanLuma)
          put("frameOverexposedRatio", frameMetrics.overexposedRatio)
          put("frameLumaStdDev", frameMetrics.frameLumaStdDev)
          put("processingDurationMs", elapsedMs)
          put("source", "DEVICE_OBSERVED")
        }
        onFaceObservation(payload)
      }
      .addOnFailureListener {
        // Keep detector failure separate from face absence; do not emit fake zero-face
      }
      .addOnCompleteListener {
        isProcessing.set(false)
        imageProxy.close()
      }
  }

  private fun selectPrimaryFace(faces: List<Face>): Face? {
    return faces.maxByOrNull { it.boundingBox.width() * it.boundingBox.height() }
  }

  private fun normalizeFaceBox(box: Rect, imgW: Int, imgH: Int): Map<String, Double> {
    val w = max(1, imgW).toDouble()
    val h = max(1, imgH).toDouble()
    // Front camera preview is mirrored horizontally
    val rawCenterX = (box.left + box.right) / (2.0 * w)
    val mirroredCenterX = min(1.0, max(0.0, 1.0 - rawCenterX))
    val centerY = min(1.0, max(0.0, (box.top + box.bottom) / (2.0 * h)))
    val widthRatio = min(1.0, max(0.0, box.width() / w))
    val heightRatio = min(1.0, max(0.0, box.height() / h))
    return mapOf(
      "centerX" to mirroredCenterX,
      "centerY" to centerY,
      "widthRatio" to widthRatio,
      "heightRatio" to heightRatio
    )
  }

  private data class FrameMetrics(
    val bgCount: Int,
    val bgMeanLuma: Double,
    val bgMeanSat: Double,
    val bgLumaVariance: Double,
    val frameMeanLuma: Double,
    val overexposedRatio: Double,
    val frameLumaStdDev: Double
  )

  private fun computeYuvMetrics(
    imageProxy: ImageProxy,
    faceBox: Rect?,
    rotation: Int
  ): FrameMetrics {
    val planes = imageProxy.planes
    if (planes.size < 3) {
      return FrameMetrics(0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0)
    }
    val yBuf = planes[0].buffer
    val uBuf = planes[1].buffer
    val vBuf = planes[2].buffer
    val yRowStride = planes[0].rowStride
    val yPixStride = planes[0].pixelStride
    val uvRowStride = planes[1].rowStride
    val uvPixStride = planes[1].pixelStride

    val w = imageProxy.width
    val h = imageProxy.height
    val step = 8

    var totalCount = 0
    var totalY = 0.0
    var totalYSq = 0.0
    var overCount = 0

    var bgCount = 0
    var bgY = 0.0
    var bgYSq = 0.0
    var bgSat = 0.0

    // Expand foreground exclusion zone around detected face (includes shoulders/torso)
    val uprightW = if (rotation == 90 || rotation == 270) h else w
    val uprightH = if (rotation == 90 || rotation == 270) w else h

    var y = 4
    while (y < h - 4) {
      var x = 4
      while (x < w - 4) {
        val yIdx = y * yRowStride + x * yPixStride
        if (yIdx in 0 until yBuf.limit()) {
          val luma = (yBuf.get(yIdx).toInt() and 0xFF).toDouble()
          totalCount++
          totalY += luma
          totalYSq += luma * luma
          if (luma > 240.0) overCount++

          val uvIdx = (y / 2) * uvRowStride + (x / 2) * uvPixStride
          val sat = if (uvIdx in 0 until min(uBuf.limit(), vBuf.limit())) {
            val u = (uBuf.get(uvIdx).toInt() and 0xFF) - 128
            val v = (vBuf.get(uvIdx).toInt() and 0xFF) - 128
            (abs(u) + abs(v)).toDouble()
          } else 0.0

          // Conservative peripheral sampling (upper-left & upper-right wall margins)
          val ux = when (rotation) {
            90 -> h - y
            180 -> w - x
            270 -> y
            else -> x
          }
          val uy = when (rotation) {
            90 -> x
            180 -> h - y
            270 -> w - x
            else -> y
          }

          val inFaceForeground = if (faceBox != null) {
            val padW = (faceBox.width() * 0.65).toInt()
            val padTop = (faceBox.height() * 0.35).toInt()
            val exLeft = faceBox.left - padW
            val exRight = faceBox.right + padW
            val exTop = faceBox.top - padTop
            // Exclude everything below face top (shoulders/torso)
            ux in exLeft..exRight && uy >= exTop
          } else {
            // Without face box, exclude center 50% conservatively
            ux > uprightW * 0.22 && ux < uprightW * 0.78 && uy > uprightH * 0.18
          }

          if (!inFaceForeground && uy < uprightH * 0.72) {
            bgCount++
            bgY += luma
            bgYSq += luma * luma
            bgSat += sat
          }
        }
        x += step
      }
      y += step
    }

    if (totalCount == 0) return FrameMetrics(0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0)
    val meanY = totalY / totalCount
    val varY = max(0.0, (totalYSq / totalCount) - meanY * meanY)
    val bgMeanY = if (bgCount > 0) bgY / bgCount else 0.0
    val bgVarY = if (bgCount > 0) max(0.0, (bgYSq / bgCount) - bgMeanY * bgMeanY) else 0.0
    val bgMeanSat = if (bgCount > 0) bgSat / bgCount else 0.0

    return FrameMetrics(
      bgCount = bgCount,
      bgMeanLuma = bgMeanY,
      bgMeanSat = bgMeanSat,
      bgLumaVariance = bgVarY,
      frameMeanLuma = meanY,
      overexposedRatio = overCount.toDouble() / totalCount.toDouble(),
      frameLumaStdDev = sqrt(varY)
    )
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    isDetached.set(true)
    monitoringActive = false
    stopCamera()
    cameraExecutor.shutdownNow()
    faceDetector.close()
  }
}
