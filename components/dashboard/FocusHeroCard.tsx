import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useMemo } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { getTaskAccent } from "../../constants/categoryColors";
import { MOTION } from "../../constants/motion";
import { Theme } from "../../styles/shared";
import { blendOpaque, hexToRgba } from "../../utils/color";
import { RoutineItem } from "../../utils/utils";
import { ActiveTimerBadge } from "../common/ActiveTimerBadge";
import { AnimatedCheckbox } from "../ui/AnimatedCheckbox";
import { G2View } from "../ui/G2View";
import { PressableScale } from "../ui/PressableScale";

type IoniconName = keyof typeof Ionicons.glyphMap;

export interface FocusHeroCardProps {
  currentTaskItem: RoutineItem | null;
  currentTaskText: string;
  currentTaskDesc: string | null;
  taskIcon: IoniconName;
  taskProgress: number;
  hasActiveTask: boolean;
  hasNextTask: boolean;
  onOpenFocus: () => void;
  onOpenTimeline: () => void;
  onToggleComplete?: (item: RoutineItem) => void;
  theme: Theme;
  isDarkMode: boolean;
}

const FocusHeroCardComponent: React.FC<FocusHeroCardProps> = ({
  currentTaskItem,
  currentTaskText,
  currentTaskDesc,
  taskIcon,
  taskProgress,
  hasActiveTask,
  hasNextTask,
  onOpenFocus,
  onOpenTimeline,
  onToggleComplete,
  theme,
  isDarkMode,
}) => {
  const styles = useMemo(() => getStyles(theme, isDarkMode), [theme, isDarkMode]);
  const reduceMotion = useReducedMotion();
  const clampedProgress = Math.max(0, Math.min(1, taskProgress));
  const progressPercent = Math.round(clampedProgress * 100);

  const animatedFraction = useSharedValue(clampedProgress);

  useEffect(() => {
    if (reduceMotion) {
      animatedFraction.value = clampedProgress;
    } else {
      animatedFraction.value = withTiming(clampedProgress, {
        duration: MOTION.duration.slow,
        easing: MOTION.easing.easeOut,
      });
    }
  }, [clampedProgress, reduceMotion, animatedFraction]);

  const progressFillStyle = useAnimatedStyle(() => ({
    width: `${animatedFraction.value * 100}%`,
  }));

  const isRestMode = !hasActiveTask;
  const hue = useMemo(
    () =>
      getTaskAccent(
        theme,
        currentTaskItem?.imageKey || currentTaskItem?.task
      ),
    [theme, currentTaskItem?.imageKey, currentTaskItem?.task]
  );
  const gradientColors: readonly [string, string, string] = useMemo(
    () =>
      theme.isSpectrumTheme
        ? [
            hue.soft,
            blendOpaque(hue.soft, theme.colors.surface, 0.5),
            theme.colors.surface,
          ]
        : theme.gradients.hero,
    [theme.isSpectrumTheme, theme.gradients.hero, hue.soft, theme.colors.surface]
  );

  const subtitleText =
    currentTaskDesc || (isRestMode ? "Take a quiet breath between blocks" : "");

  return (
    <Animated.View
      entering={
        reduceMotion
          ? undefined
          : FadeInDown.duration(MOTION.duration.slow).delay(80)
      }
      style={styles.sectionContainer}
    >
      <G2View style={styles.focusCard}>
        <LinearGradient
          colors={gradientColors}
          locations={theme.gradients.heroLocations}
          start={theme.gradients.direction.start}
          end={theme.gradients.direction.end}
          style={styles.focusCardInner}
        >
          {/* Specular top rim highlight in dark mode */}
          {isDarkMode && <View style={styles.specularRim} pointerEvents="none" />}

          {/* Top: Icon (tap to complete when task present) + Name + Description + Duration / Focus Timer */}
          <View style={styles.focusTopRow}>
            {(() => {
              const iconCircle = (
                <View
                  style={[
                    styles.focusIconSquircle,
                    isRestMode && styles.focusIconSquircleRest,
                    currentTaskItem?.completed && { opacity: 0.45 },
                  ]}
                >
                  <Ionicons
                    name={taskIcon}
                    size={28}
                    color={hue.text}
                  />
                </View>
              );

              if (currentTaskItem && onToggleComplete) {
                return (
                  <PressableScale
                    onPress={() => onToggleComplete(currentTaskItem)}
                    haptic="light"
                    hitSlop={6}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: !!currentTaskItem.completed }}
                    accessibilityLabel={
                      currentTaskItem.completed
                        ? "Mark habit incomplete"
                        : "Mark habit complete"
                    }
                    style={styles.focusIconWrap}
                  >
                    {iconCircle}
                    <View style={styles.iconCheckBadge} pointerEvents="none">
                      <AnimatedCheckbox
                        checked={!!currentTaskItem.completed}
                        onToggle={() => onToggleComplete(currentTaskItem)}
                        color={hue.fill}
                        ringColor={hue.fill}
                        checkColor={hue.onFill}
                        size={16}
                        hitSlop={0}
                      />
                    </View>
                  </PressableScale>
                );
              }

              return iconCircle;
            })()}

            <View style={styles.focusTextCol}>
              {isRestMode && !currentTaskItem ? (
                <Text style={styles.restEyebrow}>Mindful pause</Text>
              ) : null}
              <Text
                style={[
                  styles.focusTaskName,
                  currentTaskItem?.completed && styles.taskCompletedText,
                ]}
                numberOfLines={1}
                accessibilityRole="header"
              >
                {currentTaskText}
              </Text>
              {subtitleText ? (
                <View style={styles.focusDescRow}>
                  <Ionicons
                    name={isRestMode && !currentTaskItem ? "leaf-outline" : "time-outline"}
                    size={14}
                    color={theme.colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.focusDescription,
                      isRestMode && styles.focusDescriptionRest,
                    ]}
                    numberOfLines={1}
                  >
                    {subtitleText}
                  </Text>
                </View>
              ) : null}
            </View>

            <View style={styles.focusTopActions}>
              {currentTaskItem?.duration ? (
                <G2View style={styles.durationBadge}>
                  <Text style={styles.durationBadgeText}>
                    {currentTaskItem.duration}m
                  </Text>
                </G2View>
              ) : null}

              {currentTaskItem ? (
                <ActiveTimerBadge
                  taskId={currentTaskItem.id}
                  onOpenFocus={onOpenFocus}
                  primaryColor={hue.text}
                  badgeStyle={{ ...styles.activeTimerBadge, backgroundColor: hue.soft }}
                  textStyle={{ ...styles.activeTimerText, color: hue.text }}
                  ambientPulse
                  fallback={
                    <PressableScale
                      style={[styles.focusTimerIconButton, { backgroundColor: hue.soft }]}
                      onPress={onOpenFocus}
                      hitSlop={8}
                      accessibilityLabel="Start Focus Timer"
                      haptic="light"
                    >
                      <Ionicons
                        name="timer-outline"
                        size={18}
                        color={hue.text}
                      />
                    </PressableScale>
                  }
                />
              ) : null}
            </View>
          </View>

          {/* Dynamic Active Task Progress Indicator */}
          {hasActiveTask && (
            <View
              style={styles.progressSection}
              accessible={true}
              accessibilityRole="progressbar"
              accessibilityLabel={`Progress: ${progressPercent} percent`}
              accessibilityValue={{ min: 0, max: 100, now: progressPercent }}
            >
              <View style={styles.progressLabelRow}>
                <Text style={styles.progressLabelText}>Progress</Text>
                <Text style={[styles.progressPercent, { color: hue.text }]}>{progressPercent}%</Text>
              </View>
              <View style={styles.progressBarTrack}>
                <Animated.View
                  style={[
                    styles.progressBarFill,
                    { backgroundColor: hue.fill },
                    progressFillStyle,
                  ]}
                />
              </View>
            </View>
          )}

          {/* Main Action Pill Button */}
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="View daily flow"
            hitSlop={8}
            onPress={onOpenTimeline}
            haptic="medium"
            style={styles.primaryButtonWrap}
            contentStyle={styles.primaryButton}
          >
            <Text style={styles.primaryButtonText}>
              {hasActiveTask || hasNextTask
                ? "View Daily Flow"
                : "View Routine Timeline"}
            </Text>
            <Ionicons
              name="arrow-forward"
              size={18}
              color={theme.colors.onPrimary}
            />
          </PressableScale>
        </LinearGradient>
      </G2View>
    </Animated.View>
  );
};

export const FocusHeroCard = React.memo(FocusHeroCardComponent);

const getStyles = (theme: Theme, isDarkMode: boolean) => {
  return StyleSheet.create({
    sectionContainer: {
      paddingHorizontal: 20,
      marginBottom: 24,
    },
    focusCard: {
      borderRadius: 28,
      borderCurve: "continuous",
      backgroundColor: theme.colors.surface,
      ...Platform.select({
        ios: {
          shadowColor: theme.colors.shadow,
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: isDarkMode ? 0.45 : 0.12,
          shadowRadius: 18,
        },
        android: {
          elevation: isDarkMode ? 8 : 6,
          shadowColor: theme.colors.shadow,
        },
        web: {
          boxShadow: isDarkMode
            ? `0 8px 24px ${hexToRgba(theme.colors.shadow, 0.45)}`
            : `0 8px 24px ${hexToRgba(theme.colors.shadow, 0.12)}`,
        },
      }),
    },
    focusCardInner: {
      padding: 20,
      gap: 16,
      position: "relative",
      borderRadius: 28,
      borderCurve: "continuous",
      overflow: "hidden",
    },
    specularRim: {
      position: "absolute",
      top: 0,
      left: 20,
      right: 20,
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.colors.rimHighlight,
    },
    focusTopRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    taskCompletedText: {
      textDecorationLine: "line-through",
      opacity: 0.6,
    },
    focusIconSquircle: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: isDarkMode ? theme.colors.surfaceElevated : theme.colors.surface,
      alignItems: "center",
      justifyContent: "center",
      ...Platform.select({
        ios: {
          shadowColor: theme.colors.shadow,
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: isDarkMode ? 0.2 : 0.08,
          shadowRadius: 6,
        },
        android: { elevation: 0 },
        web: { boxShadow: `0 2px 8px ${hexToRgba(theme.colors.shadow, 0.05)}` },
      }),
    },
    focusIconSquircleRest: {
      backgroundColor: theme.colors.surfaceMuted,
    },
    focusIconWrap: {
      position: "relative",
    },
    iconCheckBadge: {
      position: "absolute",
      bottom: -2,
      right: -2,
      borderRadius: 999,
      padding: 2,
      backgroundColor: isDarkMode ? theme.colors.surfaceElevated : theme.colors.surface,
    },
    focusTextCol: {
      flex: 1,
      justifyContent: "center",
      gap: 3,
    },
    restEyebrow: {
      fontSize: 11,
      fontFamily: theme.fonts.bold,
      color: theme.colors.primaryText,
      letterSpacing: 0.2,
    },
    focusTaskName: {
      fontSize: 17,
      fontFamily: theme.fonts.bold,
      color: theme.colors.text,
      letterSpacing: -0.3,
    },
    focusDescRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
    },
    focusDescription: {
      fontSize: 13,
      fontFamily: theme.fonts.regular,
      color: theme.colors.textSecondary,
    },
    focusDescriptionRest: {
      fontFamily: theme.fonts.lightItalic,
    },
    focusTopActions: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    durationBadge: {
      paddingHorizontal: 11,
      paddingVertical: 5,
      borderRadius: 14,
      borderCurve: "continuous",
      backgroundColor: theme.colors.surfaceMuted,
      ...Platform.select({
        ios: {
          shadowColor: theme.colors.shadow,
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: isDarkMode ? 0.28 : 0.08,
          shadowRadius: 4,
        },
        android: { elevation: 2 },
        web: {
          boxShadow: `0 2px 6px ${hexToRgba(theme.colors.shadow, isDarkMode ? 0.28 : 0.08)}`,
        },
      }),
    },
    durationBadgeText: {
      fontSize: 12,
      fontFamily: theme.fonts.bold,
      color: theme.colors.text,
      fontVariant: ["tabular-nums"],
    },
    activeTimerBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 14,
      borderCurve: "continuous",
      backgroundColor: theme.colors.primarySoft,
      borderWidth: 0,
    },
    activeTimerText: {
      fontSize: 12,
      fontFamily: theme.fonts.bold,
      color: theme.colors.primaryText,
      fontVariant: ["tabular-nums"],
    },
    focusTimerIconButton: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: isDarkMode ? theme.colors.surfaceElevated : theme.colors.surface,
      alignItems: "center",
      justifyContent: "center",
      ...Platform.select({
        ios: {
          shadowColor: theme.colors.shadow,
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: isDarkMode ? 0.28 : 0.08,
          shadowRadius: 4,
        },
        android: { elevation: 2 },
        web: {
          boxShadow: `0 2px 6px ${hexToRgba(theme.colors.shadow, isDarkMode ? 0.28 : 0.08)}`,
        },
      }),
    },
    progressSection: {
      gap: 6,
    },
    progressLabelRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    progressLabelText: {
      fontSize: 12,
      fontFamily: theme.fonts.medium,
      color: theme.colors.textSecondary,
    },
    progressPercent: {
      fontSize: 12,
      fontFamily: theme.fonts.bold,
      color: theme.colors.primaryText,
      fontVariant: ["tabular-nums"],
    },
    progressBarTrack: {
      height: 6,
      borderRadius: 999,
      backgroundColor: theme.colors.track,
      overflow: "hidden",
    },
    progressBarFill: {
      height: "100%",
      backgroundColor: theme.colors.primary,
      borderRadius: 999,
    },
    primaryButtonWrap: {
      borderRadius: 999,
    },
    primaryButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      height: 50,
      borderRadius: 999,
      backgroundColor: theme.colors.primary,
      ...Platform.select({
        ios: {
          shadowColor: theme.colors.primary,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.25,
          shadowRadius: 10,
        },
        android: { elevation: 0 },
        web: { boxShadow: `0 4px 14px ${hexToRgba(theme.colors.shadow, 0.12)}` },
      }),
    },
    primaryButtonText: {
      color: theme.colors.onPrimary,
      fontSize: 15,
      fontFamily: theme.fonts.bold,
      textAlign: "center",
    },
  });
};
