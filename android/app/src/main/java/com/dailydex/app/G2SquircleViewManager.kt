package com.dailydex.app

import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.ViewGroupManager
import com.facebook.react.uimanager.annotations.ReactProp

class G2SquircleViewManager : ViewGroupManager<G2SquircleView>() {

  override fun getName(): String = REACT_CLASS

  override fun createViewInstance(reactContext: ThemedReactContext): G2SquircleView {
    return G2SquircleView(reactContext)
  }

  @ReactProp(name = "squircleRadius", defaultFloat = 0f)
  fun setSquircleRadius(view: G2SquircleView, radius: Float) {
    view.setUniformRadiusDp(radius)
  }

  @ReactProp(name = "topLeftRadius", defaultFloat = -1f)
  fun setTopLeftRadius(view: G2SquircleView, radius: Float) {
    view.setTopLeftRadiusDp(radius)
  }

  @ReactProp(name = "topRightRadius", defaultFloat = -1f)
  fun setTopRightRadius(view: G2SquircleView, radius: Float) {
    view.setTopRightRadiusDp(radius)
  }

  @ReactProp(name = "bottomRightRadius", defaultFloat = -1f)
  fun setBottomRightRadius(view: G2SquircleView, radius: Float) {
    view.setBottomRightRadiusDp(radius)
  }

  @ReactProp(name = "bottomLeftRadius", defaultFloat = -1f)
  fun setBottomLeftRadius(view: G2SquircleView, radius: Float) {
    view.setBottomLeftRadiusDp(radius)
  }

  @ReactProp(name = "squircleBackgroundColor", customType = "Color")
  fun setSquircleBackgroundColor(view: G2SquircleView, color: Int?) {
    view.setSquircleBackgroundColor(color)
  }

  @ReactProp(name = "squircleBorderColor", customType = "Color")
  fun setSquircleBorderColor(view: G2SquircleView, color: Int?) {
    view.setSquircleBorderColor(color)
  }

  @ReactProp(name = "squircleBorderWidth", defaultFloat = 0f)
  fun setSquircleBorderWidth(view: G2SquircleView, width: Float) {
    view.setSquircleBorderWidthDp(width)
  }

  @ReactProp(name = "clipContent", defaultBoolean = true)
  fun setClipContent(view: G2SquircleView, clip: Boolean) {
    view.setClipContent(clip)
  }

  companion object {
    const val REACT_CLASS = "G2SquircleView"
  }
}
