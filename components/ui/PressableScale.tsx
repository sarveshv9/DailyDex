import React from "react";
import {
  Insets,
  Pressable,
  PressableProps,
  StyleProp,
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
import { useAppHaptics } from "../../hooks/useAppHaptics";
import { AnimatedG2View } from "./G2View";

export type PressableHaptic =
  | "light"
  | "medium"
  | "heavy"
  | "soft"
  | "rigid"
  | "selection"
  | "success"
  | "warning"
  | "none";

export interface PressableScaleProps
  extends Omit<PressableProps, "style" | "children"> {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  scaleTo?: number;
  activeOpacity?: number;
  haptic?: PressableHaptic;
  hitSlop?: Insets | number;
}

/**
 * Tactile press wrapper powered by Reanimated springs.
 * Automatically falls back to opacity-only feedback when OS Reduce Motion is enabled
 * and routes haptics through useAppHaptics().
 */
export const PressableScale: React.FC<PressableScaleProps> = ({
  children,
  onPress,
  onPressIn,
  onPressOut,
  disabled = false,
  scaleTo = 0.97,
  activeOpacity = 0.88,
  haptic = "none",
  style,
  contentStyle,
  hitSlop,
  ...rest
}) => {
  const reducedMotion = useReducedMotion();
  const haptics = useAppHaptics();
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  const handlePressIn: PressableProps["onPressIn"] = (event) => {
    if (!disabled) {
      if (reducedMotion) {
        opacity.value = withTiming(activeOpacity, {
          duration: MOTION.duration.instant,
        });
      } else {
        scale.value = withSpring(scaleTo, MOTION.spring.tactile);
        opacity.value = withTiming(activeOpacity, {
          duration: MOTION.duration.instant,
        });
      }
    }
    onPressIn?.(event);
  };

  const handlePressOut: PressableProps["onPressOut"] = (event) => {
    if (!disabled) {
      if (reducedMotion) {
        opacity.value = withTiming(1, { duration: MOTION.duration.fast });
      } else {
        scale.value = withSpring(1, MOTION.spring.tactile);
        opacity.value = withTiming(1, { duration: MOTION.duration.fast });
      }
    }
    onPressOut?.(event);
  };

  const handlePress: PressableProps["onPress"] = (event) => {
    if (disabled) return;
    if (haptic !== "none") {
      const fn = haptics[haptic];
      if (typeof fn === "function") {
        void fn();
      }
    }
    onPress?.(event);
  };

  return (
    <Pressable
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled}
      hitSlop={hitSlop}
      style={style}
      {...rest}
    >
      <AnimatedG2View style={[contentStyle, animatedStyle]}>
        {children}
      </AnimatedG2View>
    </Pressable>
  );
};
