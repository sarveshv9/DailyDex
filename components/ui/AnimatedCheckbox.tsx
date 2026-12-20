import { Ionicons } from "@expo/vector-icons";
import React, { useEffect } from "react";
import {
  GestureResponderEvent,
  Insets,
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { MOTION } from "../../constants/motion";
import { useTheme } from "../../context/ThemeContext";
import { useAppHaptics } from "../../hooks/useAppHaptics";

export interface AnimatedCheckboxProps {
  checked: boolean;
  onToggle: () => void;
  color?: string;
  ringColor?: string;
  checkColor?: string;
  size?: number;
  hitSlop?: Insets | number;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  testID?: string;
  stopPropagation?: boolean;
  /** Disable built-in haptic if caller triggers its own custom haptic (e.g. celebrate). */
  haptic?: boolean;
}

/**
 * Shared animated checkbox used across Todo, FocusHeroCard, UpNextSection,
 * TodayTasksSection, and TimelineEventCard.
 */
export const AnimatedCheckbox: React.FC<AnimatedCheckboxProps> = ({
  checked,
  onToggle,
  color,
  ringColor,
  checkColor,
  size = 22,
  hitSlop = { top: 8, bottom: 8, left: 8, right: 8 },
  style,
  accessibilityLabel,
  testID,
  stopPropagation = false,
  haptic = false,
}) => {
  const { theme } = useTheme();
  const { success, soft } = useAppHaptics();
  const reducedMotion = useReducedMotion();
  const activeColor = color ?? theme.colors.primary;

  const progress = useSharedValue(checked ? 1 : 0);
  const checkScale = useSharedValue(checked ? 1 : 0.6);

  useEffect(() => {
    if (reducedMotion) {
      progress.value = checked ? 1 : 0;
      checkScale.value = checked ? 1 : 0.6;
      return;
    }

    if (checked) {
      progress.value = withSpring(1, MOTION.spring.snappy);
      checkScale.value = withSpring(1, MOTION.spring.celebrate);
    } else {
      progress.value = withTiming(0, { duration: MOTION.duration.instant });
      checkScale.value = withTiming(0.6, { duration: MOTION.duration.instant });
    }
  }, [checked, progress, checkScale, reducedMotion]);

  const fillStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
  }));

  const iconStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: checkScale.value }],
  }));

  const handlePress = (e: GestureResponderEvent) => {
    if (stopPropagation) {
      e.stopPropagation();
    }
    if (haptic) {
      if (!checked) success();
      else soft();
    }
    onToggle();
  };

  return (
    <Pressable
      testID={testID}
      onPress={handlePress}
      hitSlop={hitSlop}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={
        accessibilityLabel ?? (checked ? "Mark incomplete" : "Mark complete")
      }
      style={[styles.touchTarget, style]}
    >
      <View
        style={[
          styles.box,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderColor: checked
              ? activeColor
              : ringColor ??
                (theme.isDarkMode
                  ? theme.colors.switchTrackOff
                  : theme.colors.border),
          },
        ]}
      >
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: activeColor },
            fillStyle,
          ]}
        />
        <Animated.View style={iconStyle}>
          <Ionicons
            name="checkmark"
            size={Math.round(size * 0.6)}
            color={checkColor ?? theme.colors.onPrimary}
          />
        </Animated.View>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  touchTarget: {
    alignItems: "center",
    justifyContent: "center",
  },
  box: {
    borderWidth: 1.5,
    backgroundColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
});
