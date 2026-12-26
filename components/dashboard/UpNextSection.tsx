import { Ionicons } from "@expo/vector-icons";
import React, { useCallback, useMemo } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import Animated, {
  FadeInDown,
  LinearTransition,
  useReducedMotion,
} from "react-native-reanimated";
import { getTaskAccent } from "../../constants/categoryColors";
import { MOTION } from "../../constants/motion";
import { Theme, getSharedStyles } from "../../styles/shared";
import { themeTokens } from "../../constants/themeTokens";
import { hexToRgba } from "../../utils/color";
import { getRoutineIcon, RoutineItem } from "../../utils/utils";
import { AnimatedCheckbox } from "../ui/AnimatedCheckbox";
import { G2View } from "../ui/G2View";
import { PressableScale } from "../ui/PressableScale";

type IoniconName = keyof typeof Ionicons.glyphMap;

const toOutline = (name: string): IoniconName => {
  if (name.endsWith("-outline") || name.endsWith("-sharp")) return name as IoniconName;
  const outlined = `${name}-outline`;
  return (outlined in Ionicons.glyphMap ? outlined : name) as IoniconName;
};

const formatTaskTime = (timeStr: string): string => {
  const parts = timeStr
    ? timeStr.match(/^(\d{1,2}):(\d{2})(?:\s*([AaPp][Mm]))?$/)
    : null;
  if (!parts) return timeStr;

  let hours = parseInt(parts[1], 10);
  const minutes = parts[2] || "00";
  const ampm = parts[3];

  if (!ampm) {
    const suffix = hours >= 12 ? "PM" : "AM";
    const h12 = hours % 12 || 12;
    return `${h12}:${minutes} ${suffix}`;
  }

  return `${hours}:${minutes} ${ampm}`;
};

export interface UpNextRowProps {
  task: RoutineItem;
  onPress: (task: RoutineItem) => void;
  onToggleComplete?: (task: RoutineItem) => void;
  theme: Theme;
  isDarkMode: boolean;
}

const UpNextRowComponent = ({
  task,
  onPress,
  onToggleComplete,
  theme,
  isDarkMode,
}: UpNextRowProps) => {
  const styles = useMemo(() => getStyles(theme, isDarkMode), [theme, isDarkMode]);
  const hue = useMemo(
    () => getTaskAccent(theme, task.imageKey || task.task),
    [theme, task.imageKey, task.task]
  );
  const handlePress = useCallback(() => onPress(task), [onPress, task]);

  return (
    <PressableScale
      scaleTo={0.985}
      haptic="light"
      style={task.completed && styles.upNextCardCompleted}
      contentStyle={styles.upNextCard}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={`${task.task} at ${formatTaskTime(task.time)}${
        task.duration ? `, ${task.duration} minutes` : ""
      }`}
    >
      {onToggleComplete ? (
        <AnimatedCheckbox
          checked={!!task.completed}
          onToggle={() => onToggleComplete(task)}
          color={hue.fill}
          ringColor={hue.fill}
          checkColor={hue.onFill}
          stopPropagation
          accessibilityLabel={task.completed ? "Mark incomplete" : "Mark complete"}
        />
      ) : null}

      <G2View
        style={[
          styles.upNextIconSquircle,
          { backgroundColor: hue.soft },
          task.completed && { opacity: 0.45 },
        ]}
      >
        <Ionicons
          name={toOutline(getRoutineIcon(task.imageKey))}
          size={22}
          color={hue.text}
        />
      </G2View>
      <View style={styles.upNextInfo}>
        <Text
          style={[
            styles.upNextTaskName,
            task.completed && styles.taskCompletedText,
          ]}
          numberOfLines={1}
        >
          {task.task}
        </Text>
        {task.duration ? (
          <View style={styles.upNextMetaRow}>
            <View style={styles.durationChip}>
              <Ionicons
                name="hourglass-outline"
                size={11}
                color={theme.colors.textSecondary}
              />
              <Text style={styles.upNextDurationText}>{task.duration}m</Text>
            </View>
          </View>
        ) : null}
      </View>

      <G2View style={[styles.timeBadge, { backgroundColor: hue.soft }]}>
        <Ionicons name="time-outline" size={12} color={hue.text} />
        <Text style={[styles.timeBadgeText, { color: hue.text }]}>{formatTaskTime(task.time)}</Text>
      </G2View>
    </PressableScale>
  );
};

export const UpNextRow = React.memo(UpNextRowComponent);

export interface UpNextSectionProps {
  tasks: RoutineItem[];
  onSelectTask: (task: RoutineItem) => void;
  onOpenRoutineTimeline: () => void;
  onToggleComplete?: (task: RoutineItem) => void;
  theme: Theme;
  isDarkMode: boolean;
}

const UpNextSectionComponent: React.FC<UpNextSectionProps> = ({
  tasks,
  onSelectTask,
  onOpenRoutineTimeline,
  onToggleComplete,
  theme,
  isDarkMode,
}) => {
  const styles = useMemo(() => getStyles(theme, isDarkMode), [theme, isDarkMode]);
  const reduceMotion = useReducedMotion();

  return (
    <Animated.View
      entering={
        reduceMotion
          ? undefined
          : FadeInDown.duration(MOTION.duration.slow).delay(160)
      }
      style={styles.sectionContainer}
    >
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionLabel}>Up next</Text>
      </View>

      {tasks.length > 0 ? (
        <View style={styles.upNextList}>
          {tasks.map((task, idx) => (
            <Animated.View
              key={task.id}
              entering={
                reduceMotion
                  ? undefined
                  : FadeInDown.duration(MOTION.duration.normal).delay(idx * 50)
              }
              layout={
                reduceMotion
                  ? undefined
                  : LinearTransition.springify().damping(20).stiffness(240)
              }
            >
              <UpNextRow
                task={task}
                onPress={onSelectTask}
                onToggleComplete={onToggleComplete}
                theme={theme}
                isDarkMode={isDarkMode}
              />
            </Animated.View>
          ))}
        </View>
      ) : (
        <G2View style={styles.emptyCardContainer}>
          <View style={styles.emptyCardInner}>
            <View style={styles.emptyIconCircle}>
              <Ionicons
                name="sparkles-outline"
                size={26}
                color={theme.colors.primaryText}
              />
            </View>
            <Text style={styles.emptyTitle}>All Caught Up For Today</Text>
            <Text style={styles.emptySubtitle}>
              You have finished all scheduled rituals for today. Take time to
              relax, breathe, and recharge.
            </Text>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="View full routine timeline"
              contentStyle={styles.emptyActionButton}
              onPress={onOpenRoutineTimeline}
              haptic="soft"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons
                name="calendar-outline"
                size={16}
                color={theme.colors.primaryText}
              />
              <Text style={styles.emptyActionText}>View Full Timeline</Text>
            </PressableScale>
          </View>
        </G2View>
      )}
    </Animated.View>
  );
};

export const UpNextSection = React.memo(UpNextSectionComponent);

const getStyles = (theme: Theme, isDarkMode: boolean) => {
  const shared = getSharedStyles(theme);
  const tileBg = theme.colors.primarySoft;

  return StyleSheet.create({
    sectionContainer: {
      paddingHorizontal: 20,
      marginBottom: 24,
    },
    sectionHeaderRow: {
      marginBottom: 10,
    },
    sectionLabel: {
      ...shared.sectionLabel,
    },
    upNextList: {
      gap: 10,
    },
    upNextCard: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.surface,
      borderRadius: 24,
      borderCurve: "continuous",
      paddingVertical: 14,
      paddingHorizontal: 16,
      gap: 12,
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
    upNextCardCompleted: {
      opacity: 0.6,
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
    taskCompletedText: {
      textDecorationLine: "line-through",
      opacity: 0.6,
    },
    upNextIconSquircle: {
      width: 44,
      height: 44,
      borderRadius: 14,
      borderCurve: "continuous",
      backgroundColor: tileBg,
      alignItems: "center",
      justifyContent: "center",
    },
    upNextInfo: {
      flex: 1,
      justifyContent: "center",
      gap: 2,
    },
    upNextTaskName: {
      fontSize: 15,
      fontFamily: theme.fonts.bold,
      color: theme.colors.text,
    },
    upNextMetaRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    durationChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 3,
    },
    upNextDurationText: {
      fontSize: 13,
      fontFamily: theme.fonts.regular,
      color: theme.colors.textSecondary,
    },
    timeBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 16,
      borderCurve: "continuous",
      backgroundColor: theme.colors.surfaceMuted,
    },
    timeBadgeText: {
      fontSize: 12,
      fontFamily: theme.fonts.bold,
      color: theme.colors.text,
      fontVariant: ["tabular-nums"],
    },
    emptyCardContainer: {
      borderRadius: 20,
      borderCurve: "continuous",
      borderWidth: 0,
      backgroundColor: theme.colors.surface,
      overflow: "hidden",
      elevation: 0,
    },
    emptyCardInner: {
      padding: 28,
      alignItems: "center",
      gap: 12,
    },
    emptyIconCircle: {
      ...shared.iconCircle,
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: tileBg,
    },
    emptyTitle: {
      fontSize: themeTokens.fonts.size.lg,
      fontFamily: theme.fonts.bold,
      color: theme.colors.text,
    },
    emptySubtitle: {
      fontSize: themeTokens.fonts.size.xs,
      fontFamily: theme.fonts.regular,
      color: theme.colors.textSecondary,
      textAlign: "center",
      lineHeight: 19,
      maxWidth: 300,
    },
    emptyActionButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 14,
      borderCurve: "continuous",
      backgroundColor: theme.colors.primarySoft,
      borderWidth: 0,
      marginTop: 4,
    },
    emptyActionText: {
      fontSize: themeTokens.fonts.size.xs,
      fontFamily: theme.fonts.bold,
      color: theme.colors.primaryText,
    },
  });
};
