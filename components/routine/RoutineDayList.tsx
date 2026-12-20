import React, { useCallback, useMemo, useRef } from "react";
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { themeTokens } from "../../constants/themeTokens";
import { useTheme } from "../../context/ThemeContext";
import { Theme } from "../../styles/shared";
import {
  isWakeupOrSleep,
  RoutineItem,
} from "../../utils/utils";
import {
  SkeletonTimelineEventCard,
  TimelineEventCard,
} from "../dashboard/TimelineEventCard";
import { EmptyState } from "../ui/EmptyState";

export interface RoutineTimelineEntry {
  minutes: number;
  type: "routine";
  data: RoutineItem;
}

export interface RoutineDayListProps {
  pageItems: RoutineTimelineEntry[];
  isLoading: boolean;
  isCenterPage: boolean;
  dayLabel?: string;
  isToday?: boolean;
  onScroll?: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  onPullDownToClose?: () => void;
  onPressTask?: (item: RoutineItem) => void;
  onToggleComplete?: (item: RoutineItem) => void;
  onAddRitual?: () => void;
  width?: number | "100%";
  height?: number;
}

const RoutineDayListComponent: React.FC<RoutineDayListProps> = ({
  pageItems,
  isLoading,
  isCenterPage,
  dayLabel,
  isToday = false,
  onScroll,
  onPullDownToClose,
  onPressTask,
  onToggleComplete,
  onAddRitual,
  width,
  height,
}) => {
  const { theme } = useTheme();
  const styles = useMemo(() => getCachedStyles(theme), [theme]);

  const nowMinutes = useMemo(() => {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  }, []);

  const currentOrNextIndex = useMemo(() => {
    if (!isToday || pageItems.length === 0) return -1;
    const activeIdx = pageItems.findIndex((entry) => {
      const dur = entry.data.duration ?? 30;
      return nowMinutes >= entry.minutes && nowMinutes < entry.minutes + dur;
    });
    if (activeIdx !== -1) return activeIdx;
    return pageItems.findIndex(
      (entry) => entry.minutes >= nowMinutes && !entry.data.completed
    );
  }, [isToday, pageItems, nowMinutes]);

  // Compute chain positions for contiguous rituals
  const chainPositions = useMemo(() => {
    const positions: ("none" | "start" | "middle" | "end")[] = new Array(
      pageItems.length
    ).fill("none");

    for (let i = 0; i < pageItems.length; i++) {
      const item = pageItems[i].data;
      if (isWakeupOrSleep(item)) {
        positions[i] = "none";
        continue;
      }
      if (positions[i] !== "none") continue;

      const startMins = pageItems[i].minutes;
      const dur = item.duration ?? 30;
      let runEnd = startMins + dur;
      let j = i + 1;
      while (j < pageItems.length) {
        const nextItem = pageItems[j].data;
        if (isWakeupOrSleep(nextItem)) break;
        const nextStart = pageItems[j].minutes;
        if (nextStart < runEnd) {
          runEnd = Math.max(runEnd, nextStart + (nextItem.duration ?? 30));
          j++;
        } else {
          break;
        }
      }

      if (j - i >= 2) {
        positions[i] = "start";
        for (let k = i + 1; k < j - 1; k++) {
          positions[k] = "middle";
        }
        positions[j - 1] = "end";
        i = j - 1;
      }
    }

    return positions;
  }, [pageItems]);

  const containerStyle = useMemo(
    () => ({ width: width ?? ("100%" as const), flex: 1, height: height || undefined }),
    [width, height]
  );

  const scrollOffsetY = useRef(0);
  const touchStartY = useRef<number | null>(null);

  const handleInternalScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = e.nativeEvent.contentOffset.y;
      scrollOffsetY.current = y;
      if (onScroll) onScroll(e);
      if (y < -30 && onPullDownToClose) {
        onPullDownToClose();
      }
    },
    [onScroll, onPullDownToClose]
  );

  const handleTouchStart = useCallback(
    (e: any) => {
      if (isCenterPage) {
        touchStartY.current = e.nativeEvent.pageY;
      }
    },
    [isCenterPage]
  );

  const handleTouchMove = useCallback(
    (e: any) => {
      if (
        isCenterPage &&
        touchStartY.current !== null &&
        scrollOffsetY.current <= 2
      ) {
        const deltaY = e.nativeEvent.pageY - touchStartY.current;
        if (deltaY > 40 && onPullDownToClose) {
          touchStartY.current = null;
          onPullDownToClose();
        }
      }
    },
    [isCenterPage, onPullDownToClose]
  );

  const handleTouchEnd = useCallback(() => {
    touchStartY.current = null;
  }, []);

  return (
    <ScrollView
      style={containerStyle}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
      onScroll={isCenterPage ? handleInternalScroll : undefined}
      onTouchStart={isCenterPage ? handleTouchStart : undefined}
      onTouchMove={isCenterPage ? handleTouchMove : undefined}
      onTouchEnd={isCenterPage ? handleTouchEnd : undefined}
      onTouchCancel={isCenterPage ? handleTouchEnd : undefined}
      scrollEventThrottle={16}
      bounces={true}
    >
      <View style={styles.cardList}>
        {dayLabel ? (
          <View style={styles.dayLabelRow}>
            <Text style={styles.dayLabelText}>{dayLabel}</Text>
          </View>
        ) : null}
        {isLoading ? (
          Array.from({ length: 5 }).map((_, itemIdx) => (
            <SkeletonTimelineEventCard
              key={`skeleton-${itemIdx}`}
              isFirst={itemIdx === 0}
              isLast={itemIdx === 4}
            />
          ))
        ) : pageItems.length === 0 ? (
          <EmptyState
            title="No Rituals Scheduled"
            description="Tap the + below to add a ritual to your day."
            actionLabel={onAddRitual ? "Add Ritual" : undefined}
            onAction={onAddRitual}
            style={styles.emptyState}
          />
        ) : (
          pageItems.map((entry, itemIdx) => {
            const prevMins =
              itemIdx > 0 ? pageItems[itemIdx - 1].minutes : null;
            const breakMinutes =
              prevMins !== null ? entry.minutes - prevMins : 0;
            const showBreakBefore = prevMins !== null && breakMinutes > 45;
            const item = entry.data;
            const isHighlighted = itemIdx === currentOrNextIndex;

            return (
              <React.Fragment key={item.id}>
                {isHighlighted && (
                  <View style={styles.nowMarkerRow}>
                    <View style={styles.nowBadgePill}>
                      <View style={styles.nowBadgeDot} />
                      <Text style={styles.nowBadgeText}>Now</Text>
                    </View>
                    <View style={styles.nowMarkerLine} />
                  </View>
                )}
                <RoutineRow
                  item={item}
                  chainPosition={chainPositions[itemIdx]}
                  isFirst={itemIdx === 0}
                  isLast={itemIdx === pageItems.length - 1}
                  showBreakBefore={showBreakBefore}
                  breakDurationMinutes={
                    showBreakBefore ? breakMinutes : undefined
                  }
                  isCurrentOrNext={isHighlighted}
                  isCenterPage={isCenterPage}
                  onPressTask={onPressTask}
                  onToggleComplete={onToggleComplete}
                />
              </React.Fragment>
            );
          })
        )}
      </View>
      <View style={styles.bottomSpacer} />
    </ScrollView>
  );
};

interface RoutineRowProps {
  item: RoutineItem;
  chainPosition: "none" | "start" | "middle" | "end";
  isFirst: boolean;
  isLast: boolean;
  showBreakBefore: boolean;
  breakDurationMinutes?: number;
  isCurrentOrNext?: boolean;
  isCenterPage: boolean;
  onPressTask?: (item: RoutineItem) => void;
  onToggleComplete?: (item: RoutineItem) => void;
}

const RoutineRowComponent: React.FC<RoutineRowProps> = ({
  item,
  chainPosition,
  isFirst,
  isLast,
  showBreakBefore,
  breakDurationMinutes,
  isCurrentOrNext = false,
  isCenterPage,
  onPressTask,
  onToggleComplete,
}) => {
  const handlePress = useCallback(() => {
    if (isCenterPage && onPressTask) {
      onPressTask(item);
    }
  }, [isCenterPage, onPressTask, item]);

  const handleToggle = useCallback(
    (t: RoutineItem) => {
      if (isCenterPage && onToggleComplete) {
        onToggleComplete(t);
      }
    },
    [isCenterPage, onToggleComplete]
  );

  return (
    <TimelineEventCard
      item={item}
      chainPosition={chainPosition}
      isFirst={isFirst}
      isLast={isLast}
      showBreakBefore={showBreakBefore}
      breakDurationMinutes={breakDurationMinutes}
      isCurrentOrNext={isCurrentOrNext}
      onPress={isCenterPage && onPressTask ? handlePress : undefined}
      onToggleComplete={
        isCenterPage && onToggleComplete ? handleToggle : undefined
      }
    />
  );
};

const RoutineRow = React.memo(RoutineRowComponent);

export const RoutineDayList = React.memo(RoutineDayListComponent);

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
    scrollContent: {
      paddingTop: themeTokens.spacing.sm + 2,
    },
    cardList: {
      gap: 0,
    },
    dayLabelRow: {
      paddingHorizontal: 20,
      paddingBottom: 6,
    },
    dayLabelText: {
      fontSize: themeTokens.fonts.size.xs,
      fontFamily: theme.fonts.bold,
      color: theme.colors.textSecondary,
      letterSpacing: 0.2,
    },
    nowMarkerRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 20,
      marginVertical: 4,
      gap: 8,
    },
    nowBadgePill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 8,
      paddingVertical: 2.5,
      borderRadius: 999,
      backgroundColor: theme.colors.primarySoft,
    },
    nowBadgeDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: theme.colors.primary,
    },
    nowBadgeText: {
      fontSize: 10.5,
      fontFamily: theme.fonts.bold,
      color: theme.colors.primaryText,
      letterSpacing: 0.3,
    },
    nowMarkerLine: {
      flex: 1,
      height: 1.5,
      borderRadius: 1,
      backgroundColor: theme.colors.primary,
      opacity: 0.45,
    },
    emptyState: {
      paddingVertical: themeTokens.spacing.xxl + 16,
    },
    bottomSpacer: {
      height: 100,
    },
  });
