import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { MOTION } from "../../constants/motion";
import { themeTokens } from "../../constants/themeTokens";
import { Theme, getSharedStyles } from "../../styles/shared";
import { PressableScale } from "../ui/PressableScale";
import { G2View } from "../ui/G2View";

export interface FocusHeaderProps {
  onBack: () => void;
  onOpenAudioModal: () => void;
  isPlayingAudio: boolean;
  theme: Theme;
  isDarkMode: boolean;
}

const FocusHeaderComponent: React.FC<FocusHeaderProps> = ({
  onBack,
  onOpenAudioModal,
  isPlayingAudio,
  theme,
  isDarkMode,
}) => {
  const styles = useMemo(() => getStyles(theme, isDarkMode), [theme, isDarkMode]);
  const reduceMotion = useReducedMotion();
  const noteScale = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      noteScale.value = 1;
      return;
    }
    if (isPlayingAudio) {
      // One-shot spring bounce when audio starts playing (respects single-loop budget)
      noteScale.value = withSequence(
        withTiming(1.18, {
          duration: MOTION.duration.instant,
          easing: MOTION.easing.easeOut,
        }),
        withSpring(1, MOTION.spring.tactile)
      );
    } else {
      noteScale.value = withSpring(1, MOTION.spring.tactile);
    }
  }, [isPlayingAudio, reduceMotion, noteScale]);

  const noteAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: noteScale.value }],
  }));

  return (
    <View style={styles.headerContainer}>
      {/* Standard Sheet Pull Handle */}
      <View style={styles.handle} />

      {/* Header Actions Row */}
      <View style={styles.headerRow}>
        <PressableScale
          onPress={onBack}
          hitSlop={12}
          haptic="light"
          accessibilityRole="button"
          accessibilityLabel="Close focus session"
          style={styles.headerIconButton}
          contentStyle={styles.headerIconContent}
        >
          <Ionicons name="chevron-down" size={24} color={theme.colors.primaryText} />
        </PressableScale>

        <G2View style={styles.headerTitleContainer}>
          <Ionicons name="leaf-outline" size={16} color={theme.colors.primaryText} />
          <Text style={styles.headerTitle}>Focus Sanctuary</Text>
        </G2View>

        <PressableScale
          onPress={onOpenAudioModal}
          hitSlop={12}
          haptic="light"
          accessibilityRole="button"
          accessibilityLabel={isPlayingAudio ? "Ambient sound playing" : "Select ambient sound"}
          style={[
            styles.headerIconButton,
            isPlayingAudio && styles.headerIconButtonActive,
          ]}
          contentStyle={styles.headerIconContent}
        >
          <Animated.View style={noteAnimatedStyle}>
            <Ionicons
              name={isPlayingAudio ? "musical-notes" : "musical-note-outline"}
              size={20}
              color={isPlayingAudio ? theme.colors.onPrimary : theme.colors.primaryText}
            />
          </Animated.View>
        </PressableScale>
      </View>
    </View>
  );
};

export const FocusHeader = React.memo(FocusHeaderComponent);

const getStyles = (theme: Theme, isDarkMode: boolean) => {
  const shared = getSharedStyles(theme);
  return StyleSheet.create({
    headerContainer: {
      width: "100%",
      paddingTop: Platform.OS === "ios" ? 8 : 4,
    },
    handle: {
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: isDarkMode ? "rgba(255, 255, 255, 0.2)" : "rgba(0, 0, 0, 0.15)",
      alignSelf: "center",
      marginTop: 4,
      marginBottom: 12,
    },
    headerRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: themeTokens.spacing.lg,
      paddingBottom: 8,
    },
    headerIconButton: {
      ...shared.iconCircle,
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: theme.colors.surfaceMuted,
      borderWidth: 0,
    },
    headerIconContent: {
      width: 42,
      height: 42,
      alignItems: "center",
      justifyContent: "center",
    },
    headerIconButtonActive: {
      backgroundColor: theme.colors.primary,
    },
    headerTitleContainer: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 16,
      paddingVertical: 7,
      borderRadius: 20,
      borderCurve: "continuous",
      backgroundColor: theme.colors.surfaceMuted,
    },
    headerTitle: {
      fontFamily: theme.fonts.bold,
      fontSize: themeTokens.fonts.size.sm,
      color: theme.colors.primaryText,
      letterSpacing: 0.5,
    },
  });
};
