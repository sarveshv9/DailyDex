/**
 * TimelineEventCard
 *
 * Minimalist, Decluttered Zen Day-View Timeline Card:
 *
 *  07:00    ( ⏰ )   Wake Up
 *   AM        │      30m • Start your day with a clear mind.
 *             │
 *
 * Architecture:
 *   - Col A (50px): Crisp time label (07:00 bold on top, AM/PM below)
 *   - Col B (54px): Segmented vertical spine (stops at icon edges, dashed during breaks) + 44px icon node
 *   - Col C (flex): Breathable title + subtitle (duration • subtasks • description)
 *   - Tick box completely removed
 */

import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { MOTION } from '../../constants/motion';
import { Theme } from '../../styles/shared';
import { useTheme } from '../../context/ThemeContext';
import * as Haptics from '../../utils/haptics';
import { RoutineItem, ICON_MAP, formatDuration, isWakeupOrSleep } from '../../utils/utils';
import { themeTokens } from '../../constants/themeTokens';
import { AnimatedCheckbox } from '../ui/AnimatedCheckbox';

import { getTaskAccent } from '../../constants/categoryColors';
import { G2View } from "../ui/G2View";

export interface TimelineEventCardProps {
  item: RoutineItem;
  onPress?: () => void;
  onToggleComplete?: (item: RoutineItem) => void;
  isFirst?: boolean;
  isLast?: boolean;
  /** Whether to show a "break" gap indicator BEFORE this event */
  showBreakBefore?: boolean;
  breakDurationMinutes?: number;
  /** Overlap chain state */
  chainPosition?: 'none' | 'start' | 'middle' | 'end';
  isCurrentOrNext?: boolean;
}

const NODE_SIZE = 44;
const TIME_COL_W = 50;
const NODE_COL_W = 54;
const SPINE_WIDTH = 2;

const stylesCache = new Map<string, ReturnType<typeof getStyles>>();
const getCachedStyles = (theme: Theme, isDarkMode: boolean) => {
  const key = `${isDarkMode ? 'dark' : 'light'}-${theme.colors.primary}-${theme.colors.background}`;
  let styles = stylesCache.get(key);
  if (!styles) {
    styles = getStyles(theme);
    stylesCache.set(key, styles);
  }
  return styles;
};

const TimelineEventCardComponent: React.FC<TimelineEventCardProps> = ({
  item,
  onPress,
  onToggleComplete,
  isFirst,
  isLast,
  showBreakBefore,
  breakDurationMinutes,
  chainPosition = 'none',
  isCurrentOrNext = false,
}) => {
  const { theme, isDarkMode } = useTheme();
  const styles = useMemo(() => getCachedStyles(theme, isDarkMode), [theme, isDarkMode]);

  const routineData = item;
  const isWakeupSleep = isWakeupOrSleep(routineData);
  // Wakeup and sleep NEVER overlap into a chain
  const effectiveChain = isWakeupSleep ? 'none' : chainPosition;

  // Time parsing (e.g. "07:00 AM" -> "07:00" & "AM")
  const [timeVal, ampm] = routineData.time.split(' ');
  const duration = routineData.duration || 30;
  const durationText = formatDuration(duration);

  const title = routineData.task;
  const description = routineData.description?.trim();

  // Mode-aware Pokémon category swatch (or theme primary for non-default themes)
  const categorySwatch = useMemo(
    () => getTaskAccent(theme, routineData.imageKey || routineData.task),
    [theme, routineData.imageKey, routineData.task]
  );

  // Icon lookup
  const icon: keyof typeof Ionicons.glyphMap =
    ICON_MAP[routineData.imageKey ?? ''] ?? 'checkmark-circle-outline';
  const primaryColor = theme.colors.primary;
  const spineColor = theme.colors.divider;

  // Subtasks progress summary
  const subtasks = routineData.subtasks || [];
  const totalSubtasks = subtasks.length;
  const completedSubtasks = subtasks.filter((s) => s.completed).length;

  // Combined subtitle: "30m • 2/3 tasks • description"
  const subtitleParts = [durationText];
  if (totalSubtasks > 0) {
    subtitleParts.push(`${completedSubtasks}/${totalSubtasks} tasks`);
  }
  if (description) {
    subtitleParts.push(description);
  }
  const subtitleText = subtitleParts.join(' • ');

  return (
    <View style={styles.container}>
      {/* Optional rest break gap with dashed spine */}
      {showBreakBefore && (
        <View style={styles.breakRow}>
          <View style={styles.timeCol} />
          <View style={styles.nodeCol}>
            <View style={styles.breakDashedSpine}>
              <View style={[styles.breakDash, { backgroundColor: spineColor }]} />
              <View style={[styles.breakDash, { backgroundColor: spineColor }]} />
              <View style={[styles.breakDash, { backgroundColor: spineColor }]} />
            </View>
          </View>
          <View style={styles.breakTextCol}>
            <Text style={styles.breakText}>
              Rest break{breakDurationMinutes ? ` • ${formatDuration(breakDurationMinutes)}` : ''}
            </Text>
          </View>
        </View>
      )}

      {/* Main Timeline Row */}
      <View style={styles.eventRow}>
        {/* Column A: Time label */}
        <View style={styles.timeCol}>
          <Text style={styles.timeValText}>{timeVal}</Text>
          {ampm ? <Text style={styles.ampmText}>{ampm}</Text> : null}
        </View>

        {/* Column B: Node & Vertical Spine */}
        <View style={styles.nodeCol}>
          {/* Top spine segment */}
          <View
            style={[
              styles.spineSegment,
              styles.spineSegmentTop,
              {
                backgroundColor: isFirst
                  ? 'transparent'
                  : effectiveChain === 'middle' || effectiveChain === 'end'
                  ? primaryColor
                  : spineColor,
                width: effectiveChain === 'middle' || effectiveChain === 'end' ? 3 : SPINE_WIDTH,
              },
            ]}
          />

          {/* Node Circle */}
          <View style={styles.nodeHaloWrapper}>
            <View
              style={[
                styles.nodeCircle,
                isWakeupSleep || effectiveChain !== 'none'
                  ? {
                      backgroundColor: categorySwatch.fill,
                      borderColor: theme.colors.background,
                      borderWidth: isDarkMode ? 0 : 2,
                    }
                  : {
                      backgroundColor: categorySwatch.soft,
                      borderColor: isDarkMode
                        ? 'transparent'
                        : isCurrentOrNext
                        ? theme.colors.primary
                        : `${categorySwatch.fill}55`,
                      borderWidth: isDarkMode ? 0 : 1.5,
                    },
                routineData.completed && { opacity: 0.4 },
                (isWakeupSleep || effectiveChain !== 'none') && Platform.select({
                  ios: {
                    shadowColor: theme.colors.shadow,
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.15,
                    shadowRadius: 4,
                  },
                  android: { elevation: 0 },
                }),
              ]}
            >
              <Ionicons
                name={icon}
                size={21}
                color={
                  isWakeupSleep || effectiveChain !== 'none'
                    ? categorySwatch.onFill
                    : categorySwatch.text
                }
              />
            </View>
          </View>

          {/* Bottom spine segment */}
          <View
            style={[
              styles.spineSegment,
              styles.spineSegmentBottom,
              {
                backgroundColor: isLast
                  ? 'transparent'
                  : effectiveChain === 'start' || effectiveChain === 'middle'
                  ? primaryColor
                  : spineColor,
                width: effectiveChain === 'start' || effectiveChain === 'middle' ? 3 : SPINE_WIDTH,
              },
            ]}
          />
        </View>

        {/* Column C: Content + 1-Tap Completion Checkmark */}
        <Pressable
          style={({ pressed }) => [
            styles.contentPressable,
            routineData.completed && styles.contentCompleted,
            pressed && onPress && { opacity: 0.82, transform: [{ scale: 0.985 }] },
          ]}
          onPress={() => {
            if (onPress) {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onPress();
            }
          }}
          disabled={!onPress}
          testID="timeline-event-card"
        >
          <View style={styles.contentHeaderRow}>
            <View style={styles.titleGroup}>
              <Text
                style={[
                  styles.titleText,
                  routineData.completed && styles.titleTextCompleted,
                ]}
                numberOfLines={1}
                testID="event-title"
              >
                {title}
              </Text>

              {isCurrentOrNext && (
                <View style={styles.upNextPill}>
                  <Text style={styles.upNextPillText}>Up next</Text>
                </View>
              )}
            </View>

            {effectiveChain !== 'none' && (
              <G2View style={styles.overlapBadge}>
                <Ionicons name="link-outline" size={11} color={categorySwatch.text} />
                <Text style={[styles.overlapBadgeText, { color: categorySwatch.text }]}>
                  Chained
                </Text>
              </G2View>
            )}

            {onToggleComplete && (
              <AnimatedCheckbox
                testID={`toggle-complete-${routineData.id}`}
                checked={!!routineData.completed}
                onToggle={() => onToggleComplete(routineData)}
                color={categorySwatch.fill}
                ringColor={categorySwatch.fill}
                checkColor={categorySwatch.onFill}
                stopPropagation
                accessibilityLabel={
                  routineData.completed ? "Mark incomplete" : "Mark complete"
                }
              />
            )}
          </View>

          <Text style={styles.metaText} numberOfLines={1}>
            {subtitleText}
          </Text>
        </Pressable>
      </View>
    </View>
  );
};

export const TimelineEventCard = React.memo(TimelineEventCardComponent);

/* ---------- Styles ---------- */
const getStyles = (theme: Theme) => {
  return StyleSheet.create({
    container: {
      width: '100%',
    },

    /* Break gap row with dashed spine */
    breakRow: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 36,
      paddingVertical: 2,
    },
    breakDashedSpine: {
      height: 30,
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 2,
    },
    breakDash: {
      width: SPINE_WIDTH,
      height: 6,
      borderRadius: 1,
    },
    breakTextCol: {
      flex: 1,
      paddingLeft: 14,
      paddingRight: 20,
      justifyContent: 'center',
    },
    breakText: {
      fontSize: themeTokens.fonts.size.xs,
      fontFamily: theme.fonts.medium,
      color: theme.colors.textSecondary,
      opacity: 0.7,
      letterSpacing: 0.2,
    },

    /* Main timeline row */
    eventRow: {
      flexDirection: 'row',
      alignItems: 'stretch',
      minHeight: 72,
    },

    /* Column A – Time */
    timeCol: {
      width: TIME_COL_W,
      alignItems: 'flex-end',
      justifyContent: 'center',
      paddingRight: 8,
    },
    timeValText: {
      fontSize: themeTokens.fonts.size.sm,
      fontFamily: theme.fonts.bold,
      color: theme.colors.text,
      letterSpacing: -0.2,
      lineHeight: 16,
    },
    ampmText: {
      fontSize: themeTokens.fonts.size.xs,
      fontFamily: theme.fonts.bold,
      color: theme.colors.textSecondary,
      textTransform: 'uppercase',
      letterSpacing: 0.3,
      marginTop: 2,
    },

    /* Column B – Spine & Node */
    nodeCol: {
      width: NODE_COL_W,
      alignItems: 'center',
    },
    spineSegment: {
      width: SPINE_WIDTH,
    },
    spineSegmentTop: {
      flex: 1,
    },
    spineSegmentBottom: {
      flex: 1,
    },
    nodeHaloWrapper: {
      width: NODE_SIZE + 8,
      height: NODE_SIZE + 8,
      borderRadius: (NODE_SIZE + 8) / 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    nodeCircle: {
      width: NODE_SIZE,
      height: NODE_SIZE,
      borderRadius: NODE_SIZE / 2,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
    },

    /* Column C – Content row (Takes full remaining width) */
    contentPressable: {
      flex: 1,
      justifyContent: 'center',
      paddingLeft: 14,
      paddingRight: 20,
      paddingVertical: 12,
    },
    upNextPill: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 999,
      backgroundColor: theme.colors.primarySoft,
    },
    upNextPillText: {
      fontSize: 10.5,
      fontFamily: theme.fonts.bold,
      color: theme.colors.primary,
      letterSpacing: 0.2,
    },
    contentCompleted: {
      opacity: 0.7,
    },
    contentHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    titleGroup: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      minWidth: 0,
    },
    titleText: {
      flexShrink: 1,
      fontSize: themeTokens.fonts.size.lg,
      fontFamily: theme.fonts.bold,
      color: theme.colors.text,
      letterSpacing: -0.2,
      lineHeight: 22,
    },
    titleTextCompleted: {
      textDecorationLine: 'line-through',
      color: theme.colors.textSecondary,
    },
    overlapBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 6,
      borderCurve: "continuous",
      backgroundColor: theme.colors.surfaceMuted,
    },
    overlapBadgeText: {
      fontSize: 10.5,
      fontFamily: theme.fonts.bold,
      letterSpacing: 0.1,
    },
    checkCircle: {
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 2,
      borderColor: theme.colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'transparent',
    },
    metaText: {
      fontSize: themeTokens.fonts.size.sm,
      fontFamily: theme.fonts.regular,
      color: theme.colors.textSecondary,
      marginTop: 3,
      letterSpacing: -0.1,
    },

    /* Minimalist Skeleton Styles */
    skeletonBox: {
      backgroundColor: theme.colors.surfaceMuted,
      borderRadius: 4,
      borderCurve: "continuous",
    },
    skeletonCircle: {
      width: NODE_SIZE,
      height: NODE_SIZE,
      borderRadius: NODE_SIZE / 2,
      backgroundColor: theme.colors.surfaceMuted,
    },
  });
};

const SkeletonTimelineEventCardComponent: React.FC<{ isFirst?: boolean; isLast?: boolean }> = ({ isFirst, isLast }) => {
  const { theme, isDarkMode } = useTheme();
  const reduceMotion = useReducedMotion();
  const styles = useMemo(() => getStyles(theme), [theme]);

  const pulseOpacity = useSharedValue(0.62);

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(pulseOpacity);
      pulseOpacity.value = 0.62;
      return;
    }

    pulseOpacity.value = 0.4;
    pulseOpacity.value = withRepeat(
      withTiming(0.82, {
        duration: 900,
        easing: MOTION.easing.easeInOut,
      }),
      -1,
      true
    );

    return () => cancelAnimation(pulseOpacity);
  }, [reduceMotion, pulseOpacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: pulseOpacity.value,
  }));

  const spineColor = isDarkMode ? 'rgba(255, 255, 255, 0.20)' : 'rgba(0, 0, 0, 0.15)';

  return (
    <Animated.View style={[styles.eventRow, animatedStyle]}>
      {/* Column A */}
      <View style={styles.timeCol}>
        <G2View style={[styles.skeletonBox, { width: 34, height: 12, marginBottom: 4 }]} />
        <G2View style={[styles.skeletonBox, { width: 20, height: 10 }]} />
      </View>

      {/* Column B */}
      <View style={styles.nodeCol}>
        <View
          style={[
            styles.spineSegment,
            { backgroundColor: isFirst ? 'transparent' : spineColor },
          ]}
        />
        <View style={styles.skeletonCircle} />
        <View
          style={[
            styles.spineSegment,
            styles.spineSegmentBottom,
            { backgroundColor: isLast ? 'transparent' : spineColor },
          ]}
        />
      </View>

      {/* Column C */}
      <View style={styles.contentPressable}>
        <G2View style={[styles.skeletonBox, { width: 140, height: 16, marginBottom: 6 }]} />
        <G2View style={[styles.skeletonBox, { width: 190, height: 12 }]} />
      </View>
    </Animated.View>
  );
};

export const SkeletonTimelineEventCard = React.memo(SkeletonTimelineEventCardComponent);
