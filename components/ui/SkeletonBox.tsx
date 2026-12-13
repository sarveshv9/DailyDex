import React, { useEffect } from "react";
import { DimensionValue, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { MOTION } from "../../constants/motion";
import { useTheme } from "../../context/ThemeContext";
import { AnimatedG2View } from "./G2View";

export interface SkeletonBoxProps {
  width?: DimensionValue;
  height: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Reanimated opacity shimmer box. Renders at a steady static opacity when
 * OS Reduce Motion is enabled.
 */
export function SkeletonBox({
  width = "100%",
  height,
  borderRadius = 10,
  style,
}: SkeletonBoxProps) {
  const { theme } = useTheme();
  const reduceMotion = useReducedMotion();
  const shimmerOpacity = useSharedValue(0.62);

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(shimmerOpacity);
      shimmerOpacity.value = 0.62;
      return;
    }

    shimmerOpacity.value = 0.42;
    shimmerOpacity.value = withRepeat(
      withTiming(0.85, {
        duration: 900,
        easing: MOTION.easing.easeInOut,
      }),
      -1,
      true
    );

    return () => cancelAnimation(shimmerOpacity);
  }, [reduceMotion, shimmerOpacity]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: shimmerOpacity.value,
  }));

  const isPillOrCircle =
    borderRadius >= 999 ||
    borderRadius >= height / 2 ||
    (typeof width === "number" && borderRadius >= width / 2);

  return (
    <AnimatedG2View
      style={[
        {
          width,
          height,
          borderRadius,
          ...(isPillOrCircle ? {} : { borderCurve: "continuous" as const }),
          backgroundColor: theme.colors.surfaceMuted,
        },
        animStyle,
        style,
      ]}
    />
  );
}

export function DashboardSkeleton() {
  const { theme } = useTheme();
  return (
    <View style={skeletonStyles.screen}>
      {/* Header row */}
      <View style={skeletonStyles.headerRow}>
        <View style={skeletonStyles.headerLeft}>
          <SkeletonBox width="62%" height={30} borderRadius={12} />
          <SkeletonBox width="44%" height={14} borderRadius={8} />
        </View>
        <SkeletonBox width={54} height={54} borderRadius={27} />
      </View>

      {/* Focus Hero Card skeleton */}
      <View
        style={[
          skeletonStyles.card,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.isDarkMode
              ? theme.colors.rimHighlight
              : theme.colors.border,
          },
        ]}
      >
        <View style={skeletonStyles.heroTopRow}>
          <SkeletonBox width={52} height={52} borderRadius={26} />
          <View style={skeletonStyles.heroTextCol}>
            <SkeletonBox width="70%" height={18} borderRadius={8} />
            <SkeletonBox width="45%" height={13} borderRadius={7} />
          </View>
        </View>
        <SkeletonBox width="100%" height={6} borderRadius={999} />
        <SkeletonBox width="100%" height={50} borderRadius={999} />
      </View>

      {/* Up Next skeleton */}
      <View style={skeletonStyles.section}>
        <SkeletonBox width={76} height={14} borderRadius={7} />
        <SkeletonBox width="100%" height={72} borderRadius={24} />
        <SkeletonBox width="100%" height={72} borderRadius={24} />
      </View>

      {/* Intentions skeleton */}
      <View style={skeletonStyles.section}>
        <SkeletonBox width={128} height={14} borderRadius={7} />
        <SkeletonBox width="100%" height={150} borderRadius={24} />
      </View>
    </View>
  );
}

export function TodoSkeleton() {
  return (
    <View style={skeletonStyles.todoScreen}>
      <View style={skeletonStyles.todoHeader}>
        <SkeletonBox width={110} height={34} borderRadius={12} />
        <SkeletonBox width={180} height={14} borderRadius={7} />
      </View>

      <View style={skeletonStyles.chipRow}>
        <SkeletonBox width="31%" height={36} borderRadius={18} />
        <SkeletonBox width="31%" height={36} borderRadius={18} />
        <SkeletonBox width="31%" height={36} borderRadius={18} />
      </View>

      <SkeletonBox width="100%" height={48} borderRadius={24} />

      <View style={skeletonStyles.todoList}>
        <SkeletonBox width="100%" height={64} borderRadius={18} />
        <SkeletonBox width="100%" height={64} borderRadius={18} />
        <SkeletonBox width="100%" height={64} borderRadius={18} />
        <SkeletonBox width="100%" height={64} borderRadius={18} />
      </View>
    </View>
  );
}

const skeletonStyles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 16,
    gap: 24,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerLeft: {
    flex: 1,
    gap: 8,
  },
  card: {
    borderRadius: 28,
    padding: 20,
    gap: 16,
    borderWidth: 1,
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  heroTextCol: {
    flex: 1,
    gap: 8,
  },
  section: {
    gap: 10,
  },
  todoScreen: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 16,
    gap: 16,
  },
  todoHeader: {
    gap: 8,
  },
  chipRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  todoList: {
    gap: 10,
    marginTop: 4,
  },
});
