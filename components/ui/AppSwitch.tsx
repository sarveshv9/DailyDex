import React, { useEffect, useState } from "react";
import {
  Animated,
  Pressable,
  StyleProp,
  StyleSheet,
  ViewStyle,
} from "react-native";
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
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export const AppSwitch: React.FC<AppSwitchProps> = ({
  value,
  onValueChange,
  trackColor,
  thumbColor = themeTokens.colors.white,
  disabled = false,
  style,
  accessibilityLabel,
}) => {
  const { theme } = useTheme();
  const { selection } = useAppHaptics();
  const [animatedValue] = useState(() => new Animated.Value(value ? 1 : 0));

  useEffect(() => {
    Animated.spring(animatedValue, {
      toValue: value ? 1 : 0,
      useNativeDriver: false,
      friction: 8,
      tension: 60,
    }).start();
  }, [value, animatedValue]);

  const handlePress = () => {
    if (disabled) return;
    selection();
    onValueChange(!value);
  };

  const offTrack = trackColor?.false ?? theme.colors.switchTrackOff;
  const onTrack = trackColor?.true ?? theme.colors.primary;

  const backgroundColor = animatedValue.interpolate({
    inputRange: [0, 1],
    outputRange: [offTrack, onTrack],
  });

  const translateX = animatedValue.interpolate({
    inputRange: [0, 1],
    outputRange: [2, 22],
  });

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
      <Animated.View style={[styles.trackBackground, { backgroundColor }]}>
        <Animated.View
          style={[
            styles.thumb,
            {
              backgroundColor: thumbColor,
              transform: [{ translateX }],
            },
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
