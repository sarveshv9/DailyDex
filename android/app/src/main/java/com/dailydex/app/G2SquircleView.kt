package com.dailydex.app

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Outline
import android.graphics.Paint
import android.graphics.Path
import android.os.Build
import android.view.View
import android.view.ViewOutlineProvider
import com.facebook.react.views.view.ReactViewGroup
import kotlin.math.min

/**
 * Native Android ViewGroup that renders and clips to true G2 curvature-continuous
 * (squircle) corners using exact zero-curvature-entry cubic Bezier curves.
 */
class G2SquircleView(context: Context) : ReactViewGroup(context) {

  private val squirclePath = Path()
  private val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.FILL
  }
  private val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE
  }

  private var uniformRadiusPx = 0f
  private var topLeftRadiusPx = -1f
  private var topRightRadiusPx = -1f
  private var bottomRightRadiusPx = -1f
  private var bottomLeftRadiusPx = -1f

  private var fillColor: Int = Color.TRANSPARENT
  private var strokeColor: Int = Color.TRANSPARENT
  private var strokeWidthPx: Float = 0f
  private var shouldClipChildren: Boolean = true

  private val density: Float = context.resources.displayMetrics.density

  init {
    setWillNotDraw(false)
    outlineProvider = object : ViewOutlineProvider() {
      override fun getOutline(view: View, outline: Outline) {
        if (squirclePath.isEmpty || view.width <= 0 || view.height <= 0) {
          outline.setRect(0, 0, view.width, view.height)
          return
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
          outline.setPath(squirclePath)
        } else {
          @Suppress("DEPRECATION")
          outline.setConvexPath(squirclePath)
        }
      }
    }
  }

  fun setUniformRadiusDp(dp: Float) {
    uniformRadiusPx = dp.coerceAtLeast(0f) * density
    rebuildPath()
  }

  fun setTopLeftRadiusDp(dp: Float) {
    topLeftRadiusPx = if (dp < 0f) -1f else dp * density
    rebuildPath()
  }

  fun setTopRightRadiusDp(dp: Float) {
    topRightRadiusPx = if (dp < 0f) -1f else dp * density
    rebuildPath()
  }

  fun setBottomRightRadiusDp(dp: Float) {
    bottomRightRadiusPx = if (dp < 0f) -1f else dp * density
    rebuildPath()
  }

  fun setBottomLeftRadiusDp(dp: Float) {
    bottomLeftRadiusPx = if (dp < 0f) -1f else dp * density
    rebuildPath()
  }

  fun setSquircleBackgroundColor(color: Int?) {
    fillColor = color ?: Color.TRANSPARENT
    fillPaint.color = fillColor
    invalidate()
  }

  fun setSquircleBorderColor(color: Int?) {
    strokeColor = color ?: Color.TRANSPARENT
    strokePaint.color = strokeColor
    invalidate()
  }

  fun setSquircleBorderWidthDp(dp: Float) {
    strokeWidthPx = dp.coerceAtLeast(0f) * density
    strokePaint.strokeWidth = strokeWidthPx
    rebuildPath()
  }

  fun setClipContent(clip: Boolean) {
    shouldClipChildren = clip
    invalidate()
  }

  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    rebuildPath()
  }

  private fun rebuildPath() {
    val w = width.toFloat()
    val h = height.toFloat()
    squirclePath.reset()
    if (w <= 0f || h <= 0f) return

    val tl = if (topLeftRadiusPx >= 0f) topLeftRadiusPx else uniformRadiusPx
    val tr = if (topRightRadiusPx >= 0f) topRightRadiusPx else uniformRadiusPx
    val br = if (bottomRightRadiusPx >= 0f) bottomRightRadiusPx else uniformRadiusPx
    val bl = if (bottomLeftRadiusPx >= 0f) bottomLeftRadiusPx else uniformRadiusPx

    buildG2Path(squirclePath, 0f, 0f, w, h, tl, tr, br, bl)
    invalidateOutline()
    invalidate()
  }

  override fun onDraw(canvas: Canvas) {
    if (squirclePath.isEmpty) {
      super.onDraw(canvas)
      return
    }
    if (fillColor != Color.TRANSPARENT) {
      canvas.drawPath(squirclePath, fillPaint)
    }
    super.onDraw(canvas)
  }

  override fun dispatchDraw(canvas: Canvas) {
    if (squirclePath.isEmpty) {
      super.dispatchDraw(canvas)
      return
    }
    if (shouldClipChildren) {
      val saveCount = canvas.save()
      canvas.clipPath(squirclePath)
      super.dispatchDraw(canvas)
      canvas.restoreToCount(saveCount)
    } else {
      super.dispatchDraw(canvas)
    }

    if (strokeWidthPx > 0f && strokeColor != Color.TRANSPARENT) {
      val half = strokeWidthPx / 2f
      val strokePath = Path()
      val w = width.toFloat()
      val h = height.toFloat()
      val tl = (if (topLeftRadiusPx >= 0f) topLeftRadiusPx else uniformRadiusPx) - half
      val tr = (if (topRightRadiusPx >= 0f) topRightRadiusPx else uniformRadiusPx) - half
      val br = (if (bottomRightRadiusPx >= 0f) bottomRightRadiusPx else uniformRadiusPx) - half
      val bl = (if (bottomLeftRadiusPx >= 0f) bottomLeftRadiusPx else uniformRadiusPx) - half
      buildG2Path(
        strokePath,
        half,
        half,
        w - half,
        h - half,
        tl.coerceAtLeast(0f),
        tr.coerceAtLeast(0f),
        br.coerceAtLeast(0f),
        bl.coerceAtLeast(0f),
      )
      canvas.drawPath(strokePath, strokePaint)
    }
  }

  companion object {
    // Figma/iOS ~60% corner smoothing constants for exact G2 (zero-curvature-entry) cubic Beziers
    private const val P_FACTOR = 1.52866f
    private const val C1_FACTOR = 1.05000f
    private const val C2_FACTOR = 0.58579f
    private const val MID_FACTOR = 0.29289f

    fun buildG2Path(
      path: Path,
      left: Float,
      top: Float,
      right: Float,
      bottom: Float,
      tlIn: Float,
      trIn: Float,
      brIn: Float,
      blIn: Float,
    ) {
      val w = (right - left).coerceAtLeast(0f)
      val h = (bottom - top).coerceAtLeast(0f)
      if (w == 0f || h == 0f) return

      val maxEdge = min(w, h) / 2f

      fun params(r: Float): FloatArray {
        if (r <= 0f) return floatArrayOf(0f, 0f, 0f, 0f)
        val rawP = r * P_FACTOR
        val scale = if (rawP > maxEdge) maxEdge / rawP else 1f
        return floatArrayOf(
          rawP * scale,
          r * C1_FACTOR * scale,
          r * C2_FACTOR * scale,
          r * MID_FACTOR * scale,
        )
      }

      val tl = params(tlIn)
      val tr = params(trIn)
      val br = params(brIn)
      val bl = params(blIn)

      // Start at top-left edge exit
      path.moveTo(left + tl[0], top)

      // Top edge -> Top-right corner
      path.lineTo(right - tr[0], top)
      if (tr[0] > 0f) {
        path.cubicTo(
          right - tr[1], top,
          right - tr[2], top,
          right - tr[3], top + tr[3],
        )
        path.cubicTo(
          right, top + tr[2],
          right, top + tr[1],
          right, top + tr[0],
        )
      }

      // Right edge -> Bottom-right corner
      path.lineTo(right, bottom - br[0])
      if (br[0] > 0f) {
        path.cubicTo(
          right, bottom - br[1],
          right, bottom - br[2],
          right - br[3], bottom - br[3],
        )
        path.cubicTo(
          right - br[2], bottom,
          right - br[1], bottom,
          right - br[0], bottom,
        )
      }

      // Bottom edge -> Bottom-left corner
      path.lineTo(left + bl[0], bottom)
      if (bl[0] > 0f) {
        path.cubicTo(
          left + bl[1], bottom,
          left + bl[2], bottom,
          left + bl[3], bottom - bl[3],
        )
        path.cubicTo(
          left, bottom - bl[2],
          left, bottom - bl[1],
          left, bottom - bl[0],
        )
      }

      // Left edge -> Top-left corner
      path.lineTo(left, top + tl[0])
      if (tl[0] > 0f) {
        path.cubicTo(
          left, top + tl[1],
          left, top + tl[2],
          left + tl[3], top + tl[3],
        )
        path.cubicTo(
          left + tl[2], top,
          left + tl[1], top,
          left + tl[0], top,
        )
      }

      path.close()
    }
  }
}
