import React, { useEffect, useMemo, useState } from "react";
import {
  LayoutChangeEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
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
import { Theme } from "../../styles/shared";
import type { LucideIcon } from "lucide-react-native";
import { G2View, AnimatedG2View } from "../ui/G2View";

export interface CrossPlatformSegmentedControlProps {
  values: string[];
  selectedIndex: number;
  onChange: (event: { nativeEvent: { selectedSegmentIndex: number } }) => void;
  tintColor?: string;
  fontStyle?: { fontFamily?: string; color?: string; fontSize?: number };
  activeFontStyle?: { fontFamily?: string; color?: string; fontSize?: number };
  icons?: LucideIcon[];
  disabled?: boolean;
}

export const CrossPlatformSegmentedControl: React.FC<
  CrossPlatformSegmentedControlProps
> = ({
  values,
  selectedIndex,
  onChange,
  tintColor,
  fontStyle,
  activeFontStyle,
  icons,
  disabled = false,
}) => {
  const { theme } = useTheme();
  const { selection } = useAppHaptics();
  const reducedMotion = useReducedMotion();
  const styles = useMemo(() => getStyles(theme), [theme]);

  const activeColor = tintColor || theme.colors.primary;
  const slideAnim = useSharedValue(selectedIndex);
  const [containerWidth, setContainerWidth] = useState<number>(0);

  const count = Math.max(1, values.length);
  const padding = 4;
  const availableWidth = Math.max(0, containerWidth - padding * 2);
  const segmentWidth = availableWidth / count;

  useEffect(() => {
    slideAnim.value = reducedMotion
      ? withTiming(selectedIndex, { duration: MOTION.duration.instant })
      : withSpring(selectedIndex, MOTION.spring.snappy);
  }, [selectedIndex, slideAnim, reducedMotion]);

  const sliderAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: slideAnim.value * segmentWidth }],
  }));

  const handlePress = (index: number) => {
    if (disabled || index === selectedIndex) return;
    selection();
    onChange({ nativeEvent: { selectedSegmentIndex: index } });
  };

  const onLayout = (e: LayoutChangeEvent) => {
    const width = e.nativeEvent.layout.width;
    if (width > 0) {
      setContainerWidth(width);
    }
  };

  return (
    <G2View
      style={[styles.container, disabled && { opacity: 0.55 }]}
      onLayout={onLayout}
      accessibilityRole="tablist"
    >
      {/* Animated Sliding Pill */}
      {containerWidth > 0 && (
        <AnimatedG2View
          style={[
            styles.activeSlider,
            {
              width: segmentWidth,
              backgroundColor: activeColor,
              ...Platform.select({
                ios: {
                  shadowColor: activeColor,
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.3,
                  shadowRadius: 8,
                },
                android: {
                  elevation: 2,
                },
                web: {
                  boxShadow: `0 4px 14px ${activeColor}55`,
                },
              }),
            },
            sliderAnimatedStyle,
          ]}
          pointerEvents="none"
        />
      )}

      {/* Segments */}
      {values.map((value, index) => {
        const isSelected = index === selectedIndex;
        const Icon = icons?.[index];

        return (
          <Pressable
            key={`${value}-${index}`}
            style={styles.segment}
            onPress={() => handlePress(index)}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={value}
          >
            <View style={styles.contentRow}>
              {Icon && (
                <Icon
                  size={16}
                  strokeWidth={theme.icons.stroke}
                  color={
                    isSelected
                      ? activeFontStyle?.color || theme.colors.onPrimary
                      : fontStyle?.color || theme.colors.textSecondary
                  }
                />
              )}
              <Text
                style={[
                  styles.segmentText,
                  fontStyle && {
                    fontFamily: fontStyle.fontFamily,
                    color: fontStyle.color,
                    fontSize: fontStyle.fontSize,
                  },
                  isSelected && styles.segmentTextActive,
                  isSelected &&
                    activeFontStyle && {
                      fontFamily: activeFontStyle.fontFamily,
                      color: activeFontStyle.color,
                      fontSize: activeFontStyle.fontSize,
                    },
                ]}
                numberOfLines={1}
              >
                {value}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </G2View>
  );
};

const getStyles = (theme: Theme) => {
  return StyleSheet.create({
    container: {
      flexDirection: "row",
      position: "relative",
      padding: 4,
      borderRadius: theme.borderRadius.lg,
      borderCurve: "continuous",
      backgroundColor: theme.colors.surfaceMuted,
      borderWidth: 1,
      borderColor: theme.colors.border,
      overflow: "hidden",
      elevation: 0,
    },
    activeSlider: {
      position: "absolute",
      top: 4,
      bottom: 4,
      left: 4,
      borderRadius: theme.borderRadius.md,
      borderCurve: "continuous",
      zIndex: 1,
    },
    segment: {
      flex: 1,
      paddingVertical: 10,
      paddingHorizontal: 8,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: theme.borderRadius.md,
      borderCurve: "continuous",
      zIndex: 2,
    },
    contentRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },
    segmentText: {
      fontSize: 14,
      fontFamily: theme.fonts.medium,
      color: theme.colors.textSecondary,
      letterSpacing: 0.2,
      textAlign: "center",
    },
    segmentTextActive: {
      color: theme.colors.onPrimary,
      fontFamily: theme.fonts.bold,
    },
  });
};

export default CrossPlatformSegmentedControl;
