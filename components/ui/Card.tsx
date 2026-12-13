import React, { useMemo } from "react";
import {
  Platform,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { Theme } from "../../styles/shared";
import { G2View } from "./G2View";
import { PressableScale } from "./PressableScale";

export type CardVariant = "flat" | "solid" | "elevated" | "glass";
export type CardPadding = "none" | "sm" | "md" | "lg";

export interface CardProps {
  children: React.ReactNode;
  variant?: CardVariant;
  padding?: CardPadding;
  onPress?: () => void;
  haptic?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const Card: React.FC<CardProps> = ({
  children,
  variant = "flat",
  padding = "md",
  onPress,
  haptic = true,
  style,
}) => {
  const { theme } = useTheme();
  const styles = useMemo(() => getStyles(theme, variant, padding), [theme, variant, padding]);

  if (onPress) {
    return (
      <PressableScale
        onPress={onPress}
        haptic={haptic ? "light" : "none"}
        scaleTo={0.985}
        activeOpacity={0.92}
        accessibilityRole="button"
        contentStyle={[styles.card, style]}
      >
        {children}
      </PressableScale>
    );
  }

  return <G2View style={[styles.card, style]}>{children}</G2View>;
};

const getStyles = (theme: Theme, variant: CardVariant, padding: CardPadding) => {
  let paddingValue = theme.spacing.md;
  if (padding === "none") paddingValue = 0;
  else if (padding === "sm") paddingValue = theme.spacing.sm;
  else if (padding === "lg") paddingValue = theme.spacing.lg;

  const backgroundColor =
    variant === "solid"
      ? theme.colors.surfaceMuted
      : variant === "elevated"
        ? theme.colors.surfaceElevated
        : theme.colors.surface;

  const borderColor =
    theme.isDarkMode && (variant === "glass" || variant === "elevated")
      ? theme.colors.rimHighlight
      : theme.colors.border;

  const shadowStyle =
    variant === "elevated" || variant === "glass"
      ? Platform.select({
          ios: {
            shadowColor: theme.colors.shadow,
            shadowOffset: { width: 0, height: variant === "elevated" ? 4 : 2 },
            shadowOpacity: theme.isDarkMode ? 0.24 : 0.06,
            shadowRadius: variant === "elevated" ? 12 : 8,
          },
          android: { elevation: 0 },
          web: { boxShadow: "0px 4px 14px rgba(0, 0, 0, 0.06)" },
        })
      : Platform.select({
          ios: {
            shadowColor: theme.colors.shadow,
            shadowOffset: { width: 0, height: 1 },
            shadowOpacity: theme.isDarkMode ? 0.16 : 0.03,
            shadowRadius: 6,
          },
          android: { elevation: 0 },
          web: { boxShadow: "0px 1px 6px rgba(0, 0, 0, 0.03)" },
        });

  return StyleSheet.create({
    card: {
      backgroundColor,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor,
      borderRadius: theme.borderRadius.lg,
      borderCurve: "continuous",
      padding: paddingValue,
      ...shadowStyle,
    },
  });
};
