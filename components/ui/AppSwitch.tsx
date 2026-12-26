import React, { useEffect } from "react";
import {
  Pressable,
  StyleProp,
  StyleSheet,
  ViewStyle,
} from "react-native";
import Animated, {
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { MOTION } from "../../constants/motion";
import { themeTokens } from "../../constants/themeTokens";
import { useTheme } from "../../context/ThemeContext";
import { useAppHaptics } from "../../hooks/useAppHaptics";

export interface AppSwitchProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  trackColor?: {
    false: string;
    true: string;
  };
  thumbColor?: string;
  disabled?: boolean;
  haptic?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export const AppSwitch: React.FC<AppSwitchProps> = ({
  value,
  onValueChange,
  trackColor,
  thumbColor = themeTokens.colors.white,
  disabled = false,
  haptic = true,
  style,
  accessibilityLabel,
}) => {
  const { theme } = useTheme();
  const { selection } = useAppHaptics();
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(value ? 1 : 0);

  useEffect(() => {
    const target = value ? 1 : 0;
    progress.value = reducedMotion
      ? withTiming(target, { duration: MOTION.duration.instant })
      : withSpring(target, MOTION.spring.snappy);
  }, [value, progress, reducedMotion]);

  const handlePress = () => {
    if (disabled) return;
    if (haptic) {
      selection();
    }
    onValueChange(!value);
  };

  const offTrack = trackColor?.false ?? theme.colors.switchTrackOff;
  const onTrack = trackColor?.true ?? theme.colors.primary;

  const trackAnimatedStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [offTrack, onTrack]),
  }));

  const thumbAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(progress.value, [0, 1], [2, 22]) }],
  }));

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={accessibilityLabel}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      style={[
        styles.trackContainer,
        disabled && styles.disabled,
        style,
      ]}
    >
      <Animated.View style={[styles.trackBackground, trackAnimatedStyle]}>
        <Animated.View
          style={[
            styles.thumb,
            { backgroundColor: thumbColor },
            thumbAnimatedStyle,
          ]}
        />
      </Animated.View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  trackContainer: {
    width: 48,
    height: 28,
    justifyContent: "center",
  },
  disabled: {
    opacity: 0.45,
  },
  trackBackground: {
    width: 48,
    height: 28,
    borderRadius: 14,
    justifyContent: "center",
  },
  thumb: {
    width: 24,
    height: 24,
    borderRadius: 12,
    shadowColor: themeTokens.colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.22,
    shadowRadius: 2.5,
    elevation: 3,
  },
});

export default AppSwitch;
