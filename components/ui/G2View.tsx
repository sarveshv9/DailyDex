import React from "react";
import {
  Animated as RNAnimated,
  Platform,
  requireNativeComponent,
  StyleSheet,
  UIManager,
  View,
  type ColorValue,
  type HostComponent,
  type ViewProps,
  type ViewStyle,
} from "react-native";
import Animated from "react-native-reanimated";

interface NativeG2SquircleViewProps extends ViewProps {
  squircleRadius?: number;
  topLeftRadius?: number;
  topRightRadius?: number;
  bottomRightRadius?: number;
  bottomLeftRadius?: number;
  squircleBackgroundColor?: ColorValue;
  squircleBorderColor?: ColorValue;
  squircleBorderWidth?: number;
  clipContent?: boolean;
}

const HAS_NATIVE_G2 =
  Platform.OS === "android" &&
  typeof UIManager.getViewManagerConfig === "function" &&
  UIManager.getViewManagerConfig("G2SquircleView") != null;

const NativeG2SquircleView: HostComponent<NativeG2SquircleViewProps> | null =
  HAS_NATIVE_G2
    ? requireNativeComponent<NativeG2SquircleViewProps>("G2SquircleView")
    : null;

function toNum(v: unknown, fallback = -1): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

/**
 * Cross-platform G2 curvature-continuous (squircle) container.
 * - iOS: uses native `borderCurve: "continuous"`.
 * - Android: uses native `G2SquircleView` (exact G2 Bezier path, clipping, and outline shadow).
 * - Web / fallback: renders standard `View`.
 */
export const G2View = React.forwardRef<React.ComponentRef<typeof View>, ViewProps>(
  function G2View({ style, ...rest }, ref) {
  if (Platform.OS === "ios") {
    return (
      <View
        ref={ref}
        {...rest}
        style={[{ borderCurve: "continuous" }, style]}
      />
    );
  }

  if (!NativeG2SquircleView) {
    return <View ref={ref} {...rest} style={style} />;
  }

  const flat = (StyleSheet.flatten(style) || {}) as ViewStyle;
  if (flat.borderCurve !== "continuous") {
    return <View ref={ref} {...rest} style={style} />;
  }

  const r = toNum(flat.borderRadius, 0);
  const tl = toNum(flat.borderTopLeftRadius ?? flat.borderTopStartRadius, -1);
  const tr = toNum(flat.borderTopRightRadius ?? flat.borderTopEndRadius, -1);
  const br = toNum(flat.borderBottomRightRadius ?? flat.borderBottomEndRadius, -1);
  const bl = toNum(flat.borderBottomLeftRadius ?? flat.borderBottomStartRadius, -1);

  const hasAnyRadius = r > 0 || tl > 0 || tr > 0 || br > 0 || bl > 0;
  if (!hasAnyRadius) {
    return <View ref={ref} {...rest} style={style} />;
  }

  const {
    backgroundColor,
    borderColor,
    borderWidth,
    borderRadius: _br,
    borderTopLeftRadius: _tl,
    borderTopRightRadius: _tr,
    borderBottomRightRadius: _br2,
    borderBottomLeftRadius: _bl,
    borderTopStartRadius: _ts,
    borderTopEndRadius: _te,
    borderBottomStartRadius: _bs,
    borderBottomEndRadius: _be,
    borderCurve: _bc,
    ...restStyle
  } = flat;

  return (
    <NativeG2SquircleView
      ref={ref as React.Ref<React.ComponentRef<typeof NativeG2SquircleView>>}
      {...rest}
      style={restStyle}
      squircleRadius={r}
      topLeftRadius={tl}
      topRightRadius={tr}
      bottomRightRadius={br}
      bottomLeftRadius={bl}
      squircleBackgroundColor={backgroundColor}
      squircleBorderColor={borderColor}
      squircleBorderWidth={toNum(borderWidth, 0)}
      clipContent={flat.overflow !== "visible"}
    />
  );
});

export const AnimatedG2View: typeof Animated.View =
  typeof Animated?.createAnimatedComponent === "function"
    ? (Animated.createAnimatedComponent(G2View) as unknown as typeof Animated.View)
    : (G2View as unknown as typeof Animated.View);

export const RNAnimatedG2View =
  typeof RNAnimated?.createAnimatedComponent === "function"
    ? RNAnimated.createAnimatedComponent(G2View)
    : (G2View as unknown as typeof RNAnimated.View);
