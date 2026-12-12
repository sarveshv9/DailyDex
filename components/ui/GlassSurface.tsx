import { BlurView } from "expo-blur";
import React from "react";
import { Platform, StyleProp, StyleSheet, View, ViewProps, ViewStyle } from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { blendOpaque, hexToRgba } from "../../utils/color";

export interface GlassSurfaceProps {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  tintColor?: string;
  intensity?: number;
  variant?: "surface" | "elevated" | "accent";
  pointerEvents?: ViewProps["pointerEvents"];
}

/**
 * Platform-aware frosted surface:
 * - iOS: expo-blur BlurView paired with a subtle tinted wash so text stays WCAG-safe.
 * - Web: CSS backdropFilter blur over a translucent surface tint.
 * - Android: Tinted opaque surface fallback on ALL Android devices (avoids BlurView frame drops/artifacts).
 */
export function GlassSurface({
  children,
  style,
  tintColor,
  intensity = 56,
  variant = "elevated",
  pointerEvents,
}: GlassSurfaceProps) {
  const { theme } = useTheme();
  const baseColor =
    tintColor ??
    (variant === "surface" ? theme.colors.surface : theme.colors.surfaceElevated);

  if (Platform.OS === "ios") {
    const washOpacity = theme.isDarkMode ? 0.58 : 0.72;
    const washColor =
      variant === "accent"
        ? hexToRgba(blendOpaque(theme.colors.primary, baseColor, 0.1), washOpacity)
        : hexToRgba(baseColor, washOpacity);

    return (
      <View style={[styles.base, style]} pointerEvents={pointerEvents}>
        <BlurView
          intensity={intensity}
          tint={theme.isDarkMode ? "dark" : "light"}
          style={StyleSheet.absoluteFill}
        />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: washColor }]} pointerEvents="none" />
        {children}
      </View>
    );
  }

  if (Platform.OS === "web") {
    const webColor = hexToRgba(
      variant === "accent"
        ? blendOpaque(theme.colors.primary, baseColor, 0.08)
        : baseColor,
      theme.isDarkMode ? 0.78 : 0.84
    );
    return (
      <View
        style={[
          styles.base,
          { backgroundColor: webColor },
          { backdropFilter: "blur(20px)" } as ViewStyle,
          style,
        ]}
        pointerEvents={pointerEvents}
      >
        {children}
      </View>
    );
  }

  // Android: tinted opaque fallback
  const androidBg =
    variant === "accent"
      ? blendOpaque(theme.colors.primary, baseColor, theme.isDarkMode ? 0.12 : 0.08)
      : blendOpaque(theme.colors.primary, baseColor, theme.isDarkMode ? 0.04 : 0.03);

  return (
    <View
      style={[styles.base, { backgroundColor: androidBg }, style]}
      pointerEvents={pointerEvents}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    overflow: "hidden",
  },
});
