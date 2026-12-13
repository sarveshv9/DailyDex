import { Ionicons } from "@expo/vector-icons";
import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, useReducedMotion } from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";
import { MOTION } from "../../constants/motion";
import { themeTokens } from "../../constants/themeTokens";
import { Theme, getSharedStyles } from "../../styles/shared";
import { PressableScale } from "../ui/PressableScale";
import { AnimatedG2View } from "../ui/G2View";

export interface SetupPromptCardProps {
  onStartSetup: () => void;
  maxWidth: number;
  theme: Theme;
}

/** Minimal two-tone resting Pokéball silhouette for onboarding prompt. */
function RestingPokeballVignette({
  primaryColor,
  softColor,
  surfaceColor,
}: {
  primaryColor: string;
  softColor: string;
  surfaceColor: string;
}) {
  return (
    <Svg width={84} height={84} viewBox="0 0 84 84">
      <Circle cx={42} cy={42} r={40} fill={softColor} />
      <Path
        d="M16 42 A26 26 0 0 1 68 42 Z"
        fill={primaryColor}
        fillOpacity={0.22}
      />
      <Circle
        cx={42}
        cy={42}
        r={26}
        fill="none"
        stroke={primaryColor}
        strokeWidth={2}
      />
      <Path
        d="M16 42 L34 42 M50 42 L68 42"
        stroke={primaryColor}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Circle
        cx={42}
        cy={42}
        r={8}
        fill={surfaceColor}
        stroke={primaryColor}
        strokeWidth={2}
      />
      <Circle cx={42} cy={42} r={3.5} fill={primaryColor} />
    </Svg>
  );
}

const SetupPromptCardComponent: React.FC<SetupPromptCardProps> = ({
  onStartSetup,
  maxWidth,
  theme,
}) => {
  const styles = useMemo(() => getStyles(theme), [theme]);
  const reduceMotion = useReducedMotion();

  return (
    <View style={styles.container}>
      <AnimatedG2View
        entering={
          reduceMotion
            ? undefined
            : FadeIn.duration(MOTION.duration.slow).delay(120)
        }
        style={[styles.setupCard, { maxWidth }]}
      >
        <View style={styles.setupCardInner}>
          <View style={styles.vignetteWrap}>
            <RestingPokeballVignette
              primaryColor={theme.colors.primaryText}
              softColor={theme.colors.primarySoft}
              surfaceColor={theme.colors.surface}
            />
          </View>

          <Text style={styles.setupTitle}>Welcome to Zen</Text>
          <Text style={styles.setupSubtitle}>
            Design your daily routine and build mindful habits, one step at a
            time.
          </Text>
          <Text style={styles.whisperText}>
            Slow mornings, steady evenings, shaped to your rhythm.
          </Text>

          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Create Routine"
            hitSlop={8}
            haptic="medium"
            style={styles.primaryButtonWrap}
            contentStyle={styles.primaryButton}
            onPress={onStartSetup}
          >
            <Ionicons
              name="sparkles-outline"
              size={20}
              color={theme.colors.onPrimary}
            />
            <Text style={styles.primaryButtonText}>Create Routine</Text>
          </PressableScale>
        </View>
      </AnimatedG2View>
    </View>
  );
};

export const SetupPromptCard = React.memo(SetupPromptCardComponent);

const getStyles = (theme: Theme) => {
  const shared = getSharedStyles(theme);
  return StyleSheet.create({
    container: {
      ...shared.centeredContainer,
      paddingHorizontal: 20,
    },
    setupCard: {
      width: "100%",
      borderRadius: 24,
      borderCurve: "continuous",
      borderWidth: 1,
      borderColor: theme.isDarkMode ? theme.colors.rimHighlight : theme.colors.border,
      backgroundColor: theme.colors.surface,
      overflow: "hidden",
      elevation: 0,
    },
    setupCardInner: {
      padding: 32,
      alignItems: "center",
      gap: 12,
    },
    vignetteWrap: {
      marginBottom: 8,
      alignItems: "center",
      justifyContent: "center",
    },
    setupTitle: {
      fontSize: themeTokens.fonts.size.xxl,
      fontFamily: theme.fonts.bold,
      color: theme.colors.text,
      textAlign: "center",
      letterSpacing: -0.4,
    },
    setupSubtitle: {
      fontSize: themeTokens.fonts.size.md,
      fontFamily: theme.fonts.regular,
      color: theme.colors.textSecondary,
      textAlign: "center",
      lineHeight: 22,
      maxWidth: 320,
    },
    whisperText: {
      fontSize: themeTokens.fonts.size.xs,
      fontFamily: theme.fonts.lightItalic,
      color: theme.colors.textSecondary,
      textAlign: "center",
      lineHeight: 18,
      maxWidth: 280,
      marginBottom: 12,
      opacity: 0.85,
    },
    primaryButtonWrap: {
      width: "100%",
      borderRadius: 999,
    },
    primaryButton: {
      ...shared.primaryButton,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingVertical: 16,
      paddingHorizontal: 32,
      borderRadius: 999,
      width: "100%",
    },
    primaryButtonText: {
      ...shared.primaryButtonText,
      fontSize: themeTokens.fonts.size.md,
    },
  });
};
