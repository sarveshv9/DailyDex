import { Ionicons } from "@expo/vector-icons";
import React, { useEffect } from "react";
import { Pressable, StyleSheet, Text, TextStyle, ViewStyle } from "react-native";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { MOTION } from "../../constants/motion";
import { useAppHaptics } from "../../hooks/useAppHaptics";
import { useTimerRemainingSeconds } from "../../hooks/useTimerRemainingSeconds";
import { useTimerStore } from "../../stores/timerStore";

interface ActiveTimerBadgeProps {
  taskId: string;
  onOpenFocus: () => void;
  primaryColor: string;
  badgeStyle?: ViewStyle;
  textStyle?: TextStyle;
  fallback?: React.ReactNode;
  ambientPulse?: boolean;
}

export function ActiveTimerBadge({
  taskId,
  onOpenFocus,
  primaryColor,
  badgeStyle,
  textStyle,
  fallback,
  ambientPulse = false,
}: ActiveTimerBadgeProps) {
  const isCurrentTimer = useTimerStore((s) => s.taskId === taskId);
  const isTimerActive = useTimerStore((s) => s.taskId === taskId && s.isActive);
  const pauseTimer = useTimerStore((s) => s.pauseTimer);
  const resumeTimer = useTimerStore((s) => s.resumeTimer);
  const haptics = useAppHaptics();
  const reduceMotion = useReducedMotion();

  const remainingSeconds = useTimerRemainingSeconds();
  const dotOpacity = useSharedValue(1);

  useEffect(() => {
    if (ambientPulse && isTimerActive && isCurrentTimer && remainingSeconds > 0 && !reduceMotion) {
      dotOpacity.value = withRepeat(
        withTiming(0.6, {
          duration: 1800,
          easing: MOTION.easing.easeInOut,
        }),
        -1,
        true
      );
      return () => cancelAnimation(dotOpacity);
    }
    cancelAnimation(dotOpacity);
    dotOpacity.value = 1;
  }, [ambientPulse, isTimerActive, isCurrentTimer, remainingSeconds, reduceMotion, dotOpacity]);

  const pulseStyle = useAnimatedStyle(() => ({
    opacity: dotOpacity.value,
  }));

  if (!isCurrentTimer || remainingSeconds <= 0) {
    return <>{fallback ?? null}</>;
  }

  const handleToggleTimer = () => {
    haptics.light();
    if (isTimerActive) {
      pauseTimer();
    } else {
      resumeTimer();
    }
  };

  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;
  const formattedTime = `${minutes}:${seconds.toString().padStart(2, "0")}`;

  return (
    <Pressable
      onPress={onOpenFocus}
      hitSlop={6}
      style={[styles.badge, badgeStyle]}
      accessibilityLabel="View Active Focus Timer"
    >
      <Animated.View style={pulseStyle}>
        <Ionicons
          name={isTimerActive ? "pulse" : "pause"}
          size={12}
          color={primaryColor}
        />
      </Animated.View>
      <Text style={[styles.text, textStyle]}>
        {formattedTime}
      </Text>
      <Pressable
        onPress={(e) => {
          e.stopPropagation();
          handleToggleTimer();
        }}
        hitSlop={6}
      >
        <Ionicons
          name={isTimerActive ? "pause-circle" : "play-circle"}
          size={16}
          color={primaryColor}
        />
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderCurve: "continuous",
  },
  text: {
    fontSize: 12,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
});
