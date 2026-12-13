import { Ionicons } from "@expo/vector-icons";
import React, { useMemo } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { CrossPlatformSegmentedControl } from "../common/CrossPlatformSegmentedControl";
import { themeTokens } from "../../constants/themeTokens";
import { getSharedStyles, Theme } from "../../styles/shared";
import { PressableScale } from "../ui/PressableScale";
import { G2View } from "../ui/G2View";

export interface DurationOption {
  label: string;
  value: number;
  title: string;
}

export interface FocusSetupControlsProps {
  selectedMode: "Free" | "Pomodoro";
  onSelectMode: (mode: "Free" | "Pomodoro") => void;
  selectedDuration: number;
  onSelectDuration: (durationSeconds: number) => void;
  durationOptions: DurationOption[];
  onStartFreeTimer: () => void;
  onStartPomodoro: () => void;
  theme: Theme;
  isDarkMode: boolean;
}

const FocusSetupControlsComponent: React.FC<FocusSetupControlsProps> = ({
  selectedMode,
  onSelectMode,
  selectedDuration,
  onSelectDuration,
  durationOptions,
  onStartFreeTimer,
  onStartPomodoro,
  theme,
  isDarkMode,
}) => {
  const styles = useMemo(() => getStyles(theme, isDarkMode), [theme, isDarkMode]);

  return (
    <View style={styles.setupSection}>
      {/* Segmented Mode Selector */}
      <View style={styles.segmentWrapper}>
        <CrossPlatformSegmentedControl
          values={["Free Timer", "Pomodoro"]}
          selectedIndex={selectedMode === "Pomodoro" ? 1 : 0}
          onChange={(event) => {
            onSelectMode(
              event.nativeEvent.selectedSegmentIndex === 0
                ? "Free"
                : "Pomodoro"
            );
          }}
          tintColor={theme.colors.primary}
          fontStyle={{
            fontFamily: theme.fonts.medium,
            color: theme.colors.textSecondary,
          }}
          activeFontStyle={{
            fontFamily: theme.fonts.bold,
            color: theme.colors.onPrimary,
          }}
        />
      </View>

      {selectedMode === "Free" ? (
        <>
          <View style={styles.sectionHeaderRow}>
            <Ionicons
              name="time-outline"
              size={16}
              color={theme.colors.textSecondary}
            />
            <Text style={styles.sectionLabel}>How long?</Text>
          </View>

          {/* Quick Duration Pills */}
          <View style={styles.durationPillsRow}>
            {durationOptions.map((d) => {
              const isSelected = selectedDuration === d.value;
              return (
                <PressableScale
                  key={d.value}
                  onPress={() => onSelectDuration(d.value)}
                  haptic="selection"
                  accessibilityRole="button"
                  accessibilityLabel={`Select ${d.title} duration`}
                  accessibilityState={{ selected: isSelected }}
                  style={[
                    styles.durationPillWrap,
                    isSelected && styles.durationPillActiveWrap,
                  ]}
                  contentStyle={[
                    styles.durationPill,
                    isSelected && styles.durationPillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.durationPillText,
                      isSelected && styles.durationPillTextActive,
                    ]}
                  >
                    {d.title}
                  </Text>
                </PressableScale>
              );
            })}
          </View>

          {/* Standardized 56px Primary Action Button */}
          <PressableScale
            testID="focus-start-timer-btn"
            onPress={onStartFreeTimer}
            haptic="medium"
            accessibilityRole="button"
            accessibilityLabel={`Begin focus session for ${Math.round(
              selectedDuration / 60
            )} minutes`}
            style={styles.primaryActionWrap}
            contentStyle={styles.primaryActionButton}
          >
            <Ionicons name="play" size={20} color={theme.colors.onPrimary} />
            <Text style={styles.primaryActionButtonText}>
              Begin Focus Session ({Math.round(selectedDuration / 60)}m)
            </Text>
          </PressableScale>
        </>
      ) : (
        <>
          <G2View style={styles.pomodoroExplainerCard}>
            <View style={styles.pomodoroExplainerTitleRow}>
              <Ionicons
                name="sparkles-outline"
                size={17}
                color={theme.colors.primaryText}
              />
              <Text style={styles.pomodoroExplainerTitle}>
                Tranquil Pomodoro Cycle
              </Text>
            </View>
            <Text style={styles.pomodoroExplainerDesc}>
              4 rounds of 25 min deep mindful focus, separated by 5 min
              restorative pauses, completing with an extended 15 min rest.
            </Text>
          </G2View>

          {/* Standardized 56px Primary Action Button */}
          <PressableScale
            onPress={onStartPomodoro}
            haptic="medium"
            accessibilityRole="button"
            accessibilityLabel="Begin Pomodoro cycle"
            style={styles.primaryActionWrap}
            contentStyle={styles.primaryActionButton}
          >
            <Ionicons name="flame" size={20} color={theme.colors.onPrimary} />
            <Text style={styles.primaryActionButtonText}>
              Begin Pomodoro Cycle
            </Text>
          </PressableScale>
        </>
      )}
    </View>
  );
};

export const FocusSetupControls = React.memo(FocusSetupControlsComponent);

const getStyles = (theme: Theme, isDarkMode: boolean) => {
  const shared = getSharedStyles(theme);
  return StyleSheet.create({
    setupSection: {
      width: "100%",
      alignItems: "center",
      marginTop: 4,
    },
    segmentWrapper: {
      width: "100%",
      marginBottom: themeTokens.spacing.lg,
    },
    sectionHeaderRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: themeTokens.spacing.xs,
      alignSelf: "flex-start",
      marginBottom: themeTokens.spacing.sm,
    },
    sectionLabel: {
      ...shared.sectionLabel,
      color: theme.colors.textSecondary,
    },
    durationPillsRow: {
      flexDirection: "row",
      gap: themeTokens.spacing.sm,
      width: "100%",
      marginBottom: themeTokens.spacing.xl,
    },
    durationPillWrap: {
      flex: 1,
      borderRadius: themeTokens.borderRadius.lg,
      borderCurve: "continuous",
    },
    durationPillActiveWrap: {
      ...Platform.select({
        ios: {
          shadowColor: theme.colors.shadow,
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: isDarkMode ? 0.25 : 0.1,
          shadowRadius: 4,
        },
        android: { elevation: 0 },
      }),
    },
    durationPill: {
      height: 48,
      borderRadius: themeTokens.borderRadius.lg,
      borderCurve: "continuous",
      borderWidth: 0,
      backgroundColor: theme.colors.surfaceMuted,
      alignItems: "center",
      justifyContent: "center",
    },
    durationPillActive: {
      backgroundColor: theme.colors.primary,
    },
    durationPillText: {
      fontFamily: theme.fonts.bold,
      fontSize: themeTokens.fonts.size.sm,
      color: theme.colors.textSecondary,
    },
    durationPillTextActive: {
      color: theme.colors.onPrimary,
    },
    pomodoroExplainerCard: {
      backgroundColor: theme.colors.surface,
      borderWidth: 0,
      borderRadius: theme.borderRadius.lg,
      borderCurve: "continuous",
      width: "100%",
      overflow: "hidden",
      padding: themeTokens.spacing.lg,
      marginBottom: themeTokens.spacing.xl,
      elevation: 0,
    },
    pomodoroExplainerTitleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: themeTokens.spacing.xs,
      marginBottom: themeTokens.spacing.xs,
    },
    pomodoroExplainerTitle: {
      fontFamily: theme.fonts.bold,
      fontSize: themeTokens.fonts.size.sm,
      color: theme.colors.primaryText,
    },
    pomodoroExplainerDesc: {
      ...shared.bodyText,
      fontSize: themeTokens.fonts.size.xs,
      lineHeight: 18,
    },
    primaryActionWrap: {
      width: "100%",
      borderRadius: 999,
    },
    primaryActionButton: {
      ...shared.primaryButton,
      width: "100%",
      height: 52,
      borderRadius: 999,
      paddingVertical: 0,
      paddingHorizontal: 0,
      flexDirection: "row",
      gap: themeTokens.spacing.sm,
      ...Platform.select({
        ios: {
          shadowColor: theme.colors.primary,
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: isDarkMode ? 0.45 : 0.3,
          shadowRadius: 14,
        },
        android: { elevation: 0 },
      }),
    },
    primaryActionButtonText: {
      ...shared.primaryButtonText,
      fontSize: themeTokens.fonts.size.md,
    },
  });
};
