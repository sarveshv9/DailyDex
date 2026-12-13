import { Ionicons } from "@expo/vector-icons";
import React, { useMemo } from "react";
import {
  Animated,
  GestureResponderHandlers,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { themeTokens } from "../../constants/themeTokens";
import { useTheme } from "../../context/ThemeContext";
import { Theme } from "../../styles/shared";
import { blendOpaque, scaleChroma } from "../../utils/color";
import { RoutineItem, timeToMinutes } from "../../utils/utils";
import { GlassSurface } from "../ui/GlassSurface";
import { PressableScale } from "../ui/PressableScale";
import { G2View } from "../ui/G2View";

function getTaskTimingBadge(task: RoutineItem): { label: string; isNow: boolean } {
  const now = new Date();
  const currentMins = now.getHours() * 60 + now.getMinutes();
  const startMins = timeToMinutes(task.time);
  const dur = task.duration || 30;

  if (currentMins >= startMins && currentMins < startMins + dur) {
    return { label: "NOW", isNow: true };
  }

  const diff = startMins - currentMins;
  if (diff > 0 && diff <= 240) {
    if (diff < 60) {
      return { label: `in ${diff}m`, isNow: false };
    }
    const hrs = Math.floor(diff / 60);
    const rem = diff % 60;
    return { label: rem > 0 ? `in ${hrs}h ${rem}m` : `in ${hrs}h`, isNow: false };
  }

  return { label: task.daysOfWeek?.length ? "Daily" : "Once", isNow: false };
}

export interface RoutinePeekBarProps {
  bottomOffset: number;
  tabBarWidth: number;
  listOpen: boolean;
  opacity: Animated.AnimatedInterpolation<number>;
  translateY: Animated.AnimatedInterpolation<number>;
  nextTask: RoutineItem | null;
  nextTaskBadgeColor: string;
  nextTaskIcon: string;
  onOpenList: () => void;
  panHandlers?: GestureResponderHandlers;
}

const RoutinePeekBarComponent: React.FC<RoutinePeekBarProps> = ({
  bottomOffset,
  tabBarWidth,
  listOpen,
  opacity,
  translateY,
  nextTask,
  nextTaskBadgeColor,
  nextTaskIcon,
  onOpenList,
  panHandlers,
}) => {
  const { theme } = useTheme();
  const styles = useMemo(() => getCachedStyles(theme), [theme]);

  const isDark = theme.isDarkMode;
  const badgeTint = blendOpaque(nextTaskBadgeColor, theme.colors.surface, isDark ? 0.2 : 0.14);
  const badgeDot = isDark ? scaleChroma(nextTaskBadgeColor, 0.9) : nextTaskBadgeColor;

  const floatingShadow =
    Platform.OS === "android"
      ? { elevation: 6 }
      : {
        shadowColor: theme.colors.shadow,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: isDark ? 0.32 : 0.1,
        shadowRadius: 14,
      };

  return (
    <Animated.View
      style={[
        styles.tabBarContainer,
        {
          bottom: bottomOffset,
          opacity,
          transform: [{ translateY }],
        },
      ]}
      pointerEvents={listOpen ? "none" : "auto"}
      {...(panHandlers ?? {})}
    >
      <PressableScale
        onPress={onOpenList}
        haptic="light"
        accessibilityRole="button"
        accessibilityLabel="Open daily routine detail panel"
        style={[floatingShadow, styles.pressableWrap, { width: tabBarWidth }]}
        contentStyle={styles.pressableContent}
      >
        <GlassSurface
          variant="elevated"
          style={[
            styles.tabBar,
            {
              width: tabBarWidth,
              borderWidth: 1,
              borderColor: isDark ? theme.colors.rimHighlight : theme.colors.border,
            },
          ]}
        >

          <View style={styles.collapsedPillContent}>
            <View
              style={[
                styles.collapsedIconCircle,
                {
                  backgroundColor: badgeTint,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <Ionicons
                name={nextTaskIcon as any}
                size={20}
                color={badgeDot}
              />
            </View>

            <View style={styles.collapsedTextWrapper}>
              <View style={styles.collapsedTimeRow}>
                <Ionicons
                  name="time-outline"
                  size={12}
                  color={theme.colors.textSecondary}
                  style={{ marginRight: 3 }}
                />
                <Text style={styles.collapsedTime}>
                  {nextTask ? nextTask.time : "Today"}
                </Text>
                {nextTask && (() => {
                  const timing = getTaskTimingBadge(nextTask);
                  return (
                    <G2View
                      style={[
                        styles.collapsedBadge,
                        {
                          backgroundColor: timing.isNow ? theme.colors.primarySoft : badgeTint,
                          borderWidth: 0,
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 4,
                        },
                      ]}
                    >
                      <View
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: 3,
                          backgroundColor: timing.isNow ? theme.colors.primary : badgeDot,
                        }}
                      />
                      {!timing.isNow && nextTask.daysOfWeek?.length ? (
                        <Ionicons
                          name="repeat"
                          size={10}
                          color={theme.colors.textSecondary}
                          style={{ marginRight: 1 }}
                        />
                      ) : null}
                      <Text
                        style={[
                          styles.collapsedBadgeText,
                          {
                            color: timing.isNow
                              ? theme.colors.primaryText
                              : theme.colors.textSecondary,
                          },
                        ]}
                      >
                        {timing.label}
                      </Text>
                    </G2View>
                  );
                })()}
              </View>
              <Text style={styles.collapsedTitle} numberOfLines={1}>
                {nextTask ? nextTask.task : "Daily Routine"}
              </Text>
            </View>

            <View style={styles.collapsedChevronCircle}>
              <Ionicons
                name="chevron-up"
                size={18}
                color={theme.colors.textSecondary}
              />
            </View>
          </View>
        </GlassSurface>
      </PressableScale>
    </Animated.View>
  );
};

export const RoutinePeekBar = React.memo(RoutinePeekBarComponent);

const stylesCache = new Map<string, ReturnType<typeof getStyles>>();
const getCachedStyles = (theme: Theme) => {
  const key = `${theme.colors.background}-${theme.colors.primary}-${theme.colors.surface}`;
  let s = stylesCache.get(key);
  if (!s) {
    s = getStyles(theme);
    stylesCache.set(key, s);
  }
  return s;
};

const getStyles = (theme: Theme) =>
  StyleSheet.create({
    tabBarContainer: {
      position: "absolute",
      left: 0,
      right: 0,
      height: 68,
      alignItems: "center",
      justifyContent: "center",
      zIndex: 50,
    },
    pressableWrap: {
      height: 68,
      borderRadius: themeTokens.borderRadius.full,
    },
    pressableContent: {
      height: 68,
      borderRadius: themeTokens.borderRadius.full,
    },
    tabBar: {
      flexDirection: "row",
      height: 68,
      borderRadius: themeTokens.borderRadius.full,
      overflow: "hidden",
      alignItems: "center",
      paddingHorizontal: themeTokens.spacing.md,
    },
    collapsedPillContent: {
      flexDirection: "row",
      alignItems: "center",
      width: "100%",
    },
    collapsedIconCircle: {
      width: 42,
      height: 42,
      borderRadius: 21,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 0,
      marginRight: themeTokens.spacing.sm + 4,
    },
    collapsedTextWrapper: {
      flex: 1,
      justifyContent: "center",
    },
    collapsedTimeRow: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 3,
    },
    collapsedTime: {
      fontSize: themeTokens.fonts.size.xs,
      fontFamily: theme.fonts.medium,
      color: theme.colors.textSecondary,
      letterSpacing: 0.2,
    },
    collapsedBadge: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 6,
      paddingVertical: 1.5,
      borderRadius: themeTokens.borderRadius.sm,
      borderCurve: "continuous",
      marginLeft: 5,
    },
    collapsedBadgeText: {
      fontSize: themeTokens.fonts.size.xs - 2,
      fontFamily: theme.fonts.bold,
      letterSpacing: 0.2,
    },
    collapsedTitle: {
      fontSize: themeTokens.fonts.size.md,
      fontFamily: theme.fonts.bold,
      color: theme.colors.text,
      letterSpacing: -0.2,
    },
    collapsedChevronCircle: {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: theme.colors.surfaceMuted,
      alignItems: "center",
      justifyContent: "center",
      marginLeft: themeTokens.spacing.sm,
      borderWidth: 0,
    },
  });
