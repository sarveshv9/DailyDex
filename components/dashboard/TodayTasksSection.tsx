import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState, useCallback, useEffect, useRef } from "react";
import {
  Keyboard,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  LinearTransition,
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
import { hexToRgba } from "../../utils/color";
import { Task } from "../../app/(tabs)/todo";
import { AnimatedCheckbox } from "../ui/AnimatedCheckbox";
import { G2View } from "../ui/G2View";
import { PressableScale } from "../ui/PressableScale";

export interface TodayTasksSectionProps {
  tasks: Task[];
  onToggleTask: (id: string) => void;
  onAddTask: (text: string) => void;
  onOpenTasks: () => void;
  onOpenFocusForTask?: (task: Task) => void;
  theme: Theme;
  isDarkMode: boolean;
}

const TodayTasksSectionComponent: React.FC<TodayTasksSectionProps> = ({
  tasks,
  onToggleTask,
  onAddTask,
  onOpenTasks,
  onOpenFocusForTask,
  theme,
  isDarkMode,
}) => {
  const styles = useMemo(() => getStyles(theme, isDarkMode), [theme, isDarkMode]);
  const reduceMotion = useReducedMotion();
  const [newText, setNewText] = useState("");
  const [isFocused, setIsFocused] = useState(false);

  const todayTasks = useMemo(() => {
    return tasks.filter((t) => t.category === "today");
  }, [tasks]);

  const completedCount = useMemo(() => {
    return todayTasks.filter((t) => t.completed).length;
  }, [todayTasks]);

  const badgeScale = useSharedValue(1);
  const prevCompletedRef = useRef(completedCount);

  useEffect(() => {
    if (prevCompletedRef.current !== completedCount) {
      prevCompletedRef.current = completedCount;
      if (!reduceMotion) {
        badgeScale.value = withSequence(
          withTiming(1.12, {
            duration: MOTION.duration.instant,
            easing: MOTION.easing.easeOut,
          }),
          withSpring(1, MOTION.spring.tactile)
        );
      }
    }
  }, [completedCount, reduceMotion, badgeScale]);

  const badgeAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: badgeScale.value }],
  }));

  const displayedTasks = useMemo(() => {
    const pending = todayTasks.filter((t) => !t.completed);
    const completed = todayTasks.filter((t) => t.completed);
    return [...pending, ...completed].slice(0, 4);
  }, [todayTasks]);

  const remainingCount = todayTasks.length - displayedTasks.length;

  const handleSubmit = useCallback(() => {
    const trimmed = newText.trim();
    if (!trimmed) return;
    onAddTask(trimmed);
    setNewText("");
    setIsFocused(false);
    Keyboard.dismiss();
  }, [newText, onAddTask]);

  return (
    <Animated.View
      entering={
        reduceMotion
          ? undefined
          : FadeInDown.duration(MOTION.duration.slow).delay(180)
      }
      style={styles.sectionContainer}
    >
      <View style={styles.sectionHeaderRow}>
        <View style={styles.headerTitleGroup}>
          <Text style={styles.sectionLabel}>Today&apos;s intentions</Text>
          {todayTasks.length > 0 && (
            <Animated.View style={badgeAnimStyle}>
              <G2View style={styles.counterBadge}>
                <Text style={styles.counterBadgeText}>
                  {completedCount}/{todayTasks.length}
                </Text>
              </G2View>
            </Animated.View>
          )}
        </View>

        <PressableScale
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          onPress={onOpenTasks}
          haptic="soft"
          scaleTo={0.95}
          accessibilityRole="button"
          accessibilityLabel="View all tasks"
          contentStyle={styles.viewAllButton}
        >
          <Text style={styles.viewAllText}>See all →</Text>
        </PressableScale>
      </View>

      <G2View style={styles.contentContainer}>
        {displayedTasks.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyTitle}>
              No intentions set for today yet.
            </Text>
          </View>
        ) : (
          <View style={styles.tasksList}>
            {displayedTasks.map((task, index) => {
              const isLast = index === displayedTasks.length - 1 && remainingCount <= 0;
              return (
                <Animated.View
                  key={task.id}
                  entering={
                    reduceMotion
                      ? undefined
                      : FadeIn.duration(MOTION.duration.fast)
                  }
                  layout={
                    reduceMotion
                      ? undefined
                      : LinearTransition.springify().damping(20).stiffness(240)
                  }
                >
                  <View style={styles.taskRow}>
                    <AnimatedCheckbox
                      testID={`task-checkbox-${task.id}`}
                      checked={task.completed}
                      onToggle={() => onToggleTask(task.id)}
                      color={
                        theme.isSpectrumTheme
                          ? theme.colors.accents.violet.fill
                          : theme.colors.primary
                      }
                      ringColor={
                        theme.isSpectrumTheme
                          ? theme.colors.accents.violet.fill
                          : undefined
                      }
                      checkColor={
                        theme.isSpectrumTheme
                          ? theme.colors.accents.violet.onFill
                          : theme.colors.onPrimary
                      }
                      accessibilityLabel={
                        task.completed ? "Mark incomplete" : "Mark complete"
                      }
                    />

                    <Text
                      style={[
                        styles.taskText,
                        task.completed && styles.taskCompletedText,
                      ]}
                      numberOfLines={2}
                    >
                      {task.text}
                    </Text>

                    {!task.completed && onOpenFocusForTask && (
                      <PressableScale
                        testID={`task-timer-${task.id}`}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        onPress={() => onOpenFocusForTask(task)}
                        haptic="light"
                        scaleTo={0.9}
                        accessibilityRole="button"
                        accessibilityLabel={`Start focus timer for ${task.text}`}
                        contentStyle={styles.timerButton}
                      >
                        <Ionicons
                          name="timer-outline"
                          size={18}
                          color={theme.colors.primaryText}
                        />
                      </PressableScale>
                    )}
                  </View>
                  {!isLast && <View style={styles.divider} />}
                </Animated.View>
              );
            })}

            {remainingCount > 0 && (
              <PressableScale
                onPress={onOpenTasks}
                haptic="soft"
                scaleTo={0.98}
                contentStyle={styles.moreRow}
              >
                <Text style={styles.moreText}>
                  +{remainingCount} more {remainingCount === 1 ? "intention" : "intentions"} in Tasks
                </Text>
                <Ionicons
                  name="arrow-forward"
                  size={14}
                  color={theme.colors.textSecondary}
                />
              </PressableScale>
            )}
          </View>
        )}

        <View style={[styles.quickAddRow, isFocused && styles.quickAddRowFocused]}>
          {(isFocused || newText.length > 0) && (
            <Ionicons
              name="add"
              size={18}
              color={theme.colors.primaryText}
              style={{ marginRight: 6 }}
            />
          )}
          <TextInput
            testID="today-tasks-quick-add-input"
            style={[
              styles.quickAddInput,
              { textAlign: isFocused || newText.length > 0 ? "left" : "center" },
            ]}
            placeholder={
              isFocused ? "Type an intention..." : "+ Add an intention for today..."
            }
            placeholderTextColor={theme.colors.primaryText}
            value={newText}
            onChangeText={setNewText}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            onSubmitEditing={handleSubmit}
            returnKeyType="done"
            maxLength={140}
          />
          {newText.trim().length > 0 && (
            <Animated.View
              entering={
                reduceMotion ? undefined : FadeIn.duration(MOTION.duration.instant)
              }
              exiting={
                reduceMotion ? undefined : FadeOut.duration(MOTION.duration.instant)
              }
            >
              <PressableScale
                testID="today-tasks-quick-add-submit"
                onPress={handleSubmit}
                haptic="light"
                scaleTo={0.9}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                contentStyle={styles.quickAddSubmit}
              >
                <Ionicons
                  name="arrow-up"
                  size={16}
                  color={theme.colors.onPrimary}
                />
              </PressableScale>
            </Animated.View>
          )}
        </View>
      </G2View>
    </Animated.View>
  );
};

export const TodayTasksSection = React.memo(TodayTasksSectionComponent);

const getStyles = (theme: Theme, isDarkMode: boolean) => {
  const shared = getSharedStyles(theme);

  return StyleSheet.create({
    sectionContainer: {
      paddingHorizontal: 20,
      marginBottom: 24,
    },
    sectionHeaderRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 10,
    },
    headerTitleGroup: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    sectionLabel: {
      ...shared.sectionLabel,
    },
    counterBadge: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 12,
      borderCurve: "continuous",
      backgroundColor: theme.isSpectrumTheme
        ? theme.colors.accents.sky.soft
        : theme.colors.primarySoft,
    },
    counterBadgeText: {
      fontSize: 12,
      fontFamily: theme.fonts.bold,
      color: theme.isSpectrumTheme
        ? theme.colors.accents.sky.text
        : theme.colors.primaryText,
      fontVariant: ["tabular-nums"],
    },
    viewAllButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 2,
    },
    viewAllText: {
      fontSize: 13,
      fontFamily: theme.fonts.bold,
      color: theme.colors.primaryText,
    },
    contentContainer: {
      gap: 0,
      backgroundColor: theme.colors.surface,
      borderRadius: 24,
      borderCurve: "continuous",
      padding: 14,
      ...Platform.select({
        ios: {
          shadowColor: theme.colors.shadow,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: isDarkMode ? 0.35 : 0.08,
          shadowRadius: 12,
        },
        android: {
          elevation: isDarkMode ? 5 : 3,
          shadowColor: theme.colors.shadow,
        },
        web: {
          boxShadow: isDarkMode
            ? `0 4px 16px ${hexToRgba(theme.colors.shadow, 0.35)}`
            : `0 4px 14px ${hexToRgba(theme.colors.shadow, 0.08)}`,
        },
      }),
    },
    tasksList: {
      paddingHorizontal: 0,
    },
    taskRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 10,
      paddingHorizontal: 8,
      gap: 14,
    },
    checkCircle: {
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 1.5,
      borderColor: theme.colors.border,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "transparent",
    },
    checkCircleCompleted: {
      backgroundColor: theme.colors.primary,
      borderColor: theme.colors.primary,
    },
    taskText: {
      flex: 1,
      fontSize: 15,
      fontFamily: theme.fonts.bold,
      color: theme.colors.text,
      lineHeight: 22,
    },
    taskCompletedText: {
      textDecorationLine: "line-through",
      color: theme.colors.textSecondary,
      opacity: 0.6,
    },
    timerButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.primarySoft,
    },
    divider: {
      height: 1,
      backgroundColor: "transparent",
    },
    moreRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 10,
      paddingLeft: 36,
    },
    moreText: {
      fontSize: themeTokens.fonts.size.xs,
      fontFamily: theme.fonts.medium,
      color: theme.colors.textSecondary,
    },
    emptyContainer: {
      paddingVertical: 12,
      paddingHorizontal: 8,
    },
    emptyTitle: {
      fontSize: 13,
      fontFamily: theme.fonts.regular,
      color: theme.colors.textSecondary,
    },
    quickAddRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      height: 48,
      borderRadius: 24,
      backgroundColor: theme.colors.surfaceMuted,
      paddingHorizontal: 16,
      marginTop: 8,
      borderWidth: 1.5,
      borderColor: "transparent",
    },
    quickAddRowFocused: {
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.surfaceElevated,
    },
    quickAddInput: {
      flex: 1,
      fontSize: 14,
      fontFamily: theme.fonts.medium,
      color: theme.colors.text,
      padding: 0,
      ...Platform.select({
        web: { outlineStyle: "none" as any },
      }),
    },
    quickAddSubmit: {
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: theme.colors.primary,
      alignItems: "center",
      justifyContent: "center",
      marginLeft: 8,
    },
  });
};
