import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    FlatList,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import Animated, {
    Easing,
    useAnimatedStyle,
    useSharedValue,
    withDelay,
    withTiming,
} from 'react-native-reanimated';
import { Theme } from '../../styles/shared';
import { blendOpaque } from '../../utils/color';
import * as Haptics from '../../utils/haptics';
import {
    ICON_MAP,
    RoutineItem,
    getRoutineItemsForDate,
    timeToMinutes,
} from '../../utils/utils';
import {
    DAY_FULL,
    MONTH_SHORT,
    fmtDateKey,
    fmtTime12h,
    getTaskColor,
    normalizeDay,
} from './calendarUtils';

const AGENDA_DAYS_RADIUS = 60;

interface AgendaRowItem {
    kind: 'task' | 'empty';
    key: string;
    dateKey: string;
    item?: RoutineItem;
    indexInDay: number;
    totalInDay: number;
}

interface AgendaDayBodyItem {
    key: string;
    dateKey: string;
    rows: AgendaRowItem[];
}

interface AgendaSection {
    date: Date;
    dateKey: string;
    taskCount: number;
    data: AgendaDayBodyItem[];
}

interface AgendaViewProps {
    selectedDate: Date | null;
    today: Date;
    routineItems: RoutineItem[];
    scrollToken: number;
    onScrollActiveDate: (date: Date) => void;
    onPressTask?: (item: RoutineItem) => void;
    onCollapseHeader?: () => void;
    theme: Theme;
}

const DayHeaderChevron = memo<{ isCollapsed: boolean; color: string }>(({ isCollapsed, color }) => {
    const rotation = useSharedValue(isCollapsed ? -90 : 0);

    useEffect(() => {
        rotation.value = withTiming(isCollapsed ? -90 : 0, { duration: 180 });
    }, [isCollapsed, rotation]);

    const animStyle = useAnimatedStyle(() => ({
        transform: [{ rotate: `${rotation.value}deg` }],
    }));

    return (
        <Animated.View style={animStyle}>
            <Ionicons
                name="chevron-down"
                size={16}
                color={color}
                style={{ opacity: 0.65 }}
            />
        </Animated.View>
    );
});
DayHeaderChevron.displayName = 'DayHeaderChevron';

const STAGGER_STEP_MS = 38;
const MAX_STAGGER_ITEMS = 8;

const AgendaEventRow = memo<{
    row: AgendaRowItem;
    isToday: boolean;
    isClosing: boolean;
    shouldStaggerEnter: boolean;
    theme: Theme;
    onPressTask?: (item: RoutineItem) => void;
}>(({ row, isToday, isClosing, shouldStaggerEnter, theme, onPressTask }) => {
    const progress = useSharedValue(shouldStaggerEnter ? 0 : 1);

    useEffect(() => {
        if (isClosing) {
            const reverseIdx = Math.max(0, row.totalInDay - 1 - row.indexInDay);
            const delay = Math.min(reverseIdx, MAX_STAGGER_ITEMS) * STAGGER_STEP_MS;
            progress.value = withDelay(delay, withTiming(0, { duration: 140 }));
        } else {
            const delay = shouldStaggerEnter
                ? Math.min(row.indexInDay, MAX_STAGGER_ITEMS) * STAGGER_STEP_MS
                : 0;
            progress.value = withDelay(delay, withTiming(1, { duration: 180 }));
        }
    }, [isClosing, shouldStaggerEnter, row.indexInDay, row.totalInDay, progress]);

    const staggerStyle = useAnimatedStyle(() => ({
        opacity: progress.value,
        transform: [
            { translateY: (1 - progress.value) * -6 },
            { scale: 0.97 + progress.value * 0.03 },
        ],
    }));

    if (row.kind === 'empty' || !row.item) {
        return (
            <Animated.View
                style={[
                    staggerStyle,
                    styles.emptyRow,
                    {
                        backgroundColor: blendOpaque(theme.colors.surface, theme.colors.background, 0.55),
                        borderColor: theme.colors.border,
                    },
                ]}
            >
                <Ionicons
                    name="calendar-clear-outline"
                    size={13}
                    color={theme.colors.textSecondary}
                    style={{ opacity: 0.45 }}
                />
                <Text style={[styles.emptyText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
                    No tasks scheduled
                </Text>
            </Animated.View>
        );
    }

    const item = row.item;
    const color = getTaskColor(item, row.indexInDay, theme.isDarkMode);
    const iconName = ICON_MAP[item.imageKey ?? ''] ?? 'ellipse-outline';
    const label = item.task ?? item.imageKey?.replace(/_/g, ' ') ?? 'Task';
    const duration = item.duration ?? 30;

    // Check if task is currently happening (only for today)
    let isHappeningNow = false;
    if (isToday && item.time) {
        const now = new Date();
        const nowMin = now.getHours() * 60 + now.getMinutes();
        const startMin = timeToMinutes(item.time);
        isHappeningNow = nowMin >= startMin && nowMin < startMin + duration;
    }

    const gradientStart = blendOpaque(
        color,
        theme.colors.surface,
        isHappeningNow
            ? (theme.isDarkMode ? 0.22 : 0.14)
            : (theme.isDarkMode ? 0.14 : 0.085)
    );
    const gradientEnd = theme.colors.surface;

    return (
        <Animated.View style={staggerStyle}>
            <Pressable
                onPress={() => {
                    Haptics.selectionAsync();
                    onPressTask?.(item);
                }}
                style={({ pressed }) => [
                    styles.eventCard,
                    {
                        backgroundColor: theme.colors.surface,
                        borderColor: isHappeningNow
                            ? `${color}66`
                            : (theme.isDarkMode ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.055)'),
                        borderWidth: 1,
                    },
                    pressed && { opacity: 0.82, transform: [{ scale: 0.99 }] },
                ]}
                accessibilityRole="button"
                accessibilityLabel={`${label} at ${fmtTime12h(item.time)}`}
                testID={`agenda-task-${row.dateKey}-${item.id ?? row.indexInDay}`}
            >
                <LinearGradient
                    colors={[gradientStart, gradientEnd]}
                    start={{ x: 0.05, y: 0 }}
                    end={{ x: 0.72, y: 1 }}
                    style={styles.eventCardInner}
                >
                    {/* Task icon (very left of pill) + name */}
                    <View style={styles.contentCol}>
                        <View style={styles.titleRow}>
                            <View
                                style={[
                                    styles.iconPill,
                                    {
                                        backgroundColor: theme.isDarkMode
                                            ? 'rgba(255, 255, 255, 0.12)'
                                            : 'rgba(255, 255, 255, 0.88)',
                                        borderColor: `${color}35`,
                                        borderWidth: 1,
                                    },
                                ]}
                            >
                                <Ionicons name={iconName} size={17} color={color} />
                            </View>
                            <Text
                                style={[styles.titleText, { color: theme.colors.text, fontFamily: theme.fonts.bold }]}
                                numberOfLines={1}
                            >
                                {label}
                            </Text>
                        </View>
                        {isHappeningNow && (
                            <View style={[styles.nowPill, { backgroundColor: color }]}>
                                <Text style={styles.nowPillText}>NOW</Text>
                            </View>
                        )}
                    </View>

                    {/* Time + duration on the right */}
                    <View style={styles.timeCol}>
                        <Text style={[styles.timeText, { color: theme.colors.text, fontFamily: theme.fonts.bold }]}>
                            {fmtTime12h(item.time)}
                        </Text>
                        <Text style={[styles.durationText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
                            {duration}m
                        </Text>
                    </View>

                    <Ionicons name="chevron-forward" size={16} color={theme.colors.textSecondary} style={{ opacity: 0.5 }} />
                </LinearGradient>
            </Pressable>
        </Animated.View>
    );
});
AgendaEventRow.displayName = 'AgendaEventRow';

const ESTIMATED_ROW_HEIGHT = 58;
const ESTIMATED_EMPTY_HEIGHT = 48;

const AgendaDayBody = memo<{
    dayBody: AgendaDayBodyItem;
    isToday: boolean;
    isClosing: boolean;
    shouldStaggerEnter: boolean;
    theme: Theme;
    onPressTask?: (item: RoutineItem) => void;
}>(({ dayBody, isToday, isClosing, shouldStaggerEnter, theme, onPressTask }) => {
    const isEmpty = dayBody.rows.length === 1 && dayBody.rows[0].kind === 'empty';
    const estimatedHeight = isEmpty
        ? ESTIMATED_EMPTY_HEIGHT
        : dayBody.rows.length * ESTIMATED_ROW_HEIGHT;

    const [measuredHeight, setMeasuredHeight] = useState<number>(estimatedHeight);
    const [isAnimatingHeight, setIsAnimatingHeight] = useState<boolean>(
        shouldStaggerEnter || isClosing
    );

    const effectiveCount = Math.max(1, Math.min(dayBody.rows.length, MAX_STAGGER_ITEMS));
    const animDuration = (effectiveCount - 1) * STAGGER_STEP_MS + 180;

    const containerHeight = useSharedValue(shouldStaggerEnter ? 0 : estimatedHeight);

    useEffect(() => {
        if (isClosing) {
            setIsAnimatingHeight(true);
            containerHeight.value = withTiming(0, {
                duration: animDuration,
                easing: Easing.inOut(Easing.cubic),
            });
        } else if (shouldStaggerEnter) {
            setIsAnimatingHeight(true);
            const target = measuredHeight > 0 ? measuredHeight : estimatedHeight;
            containerHeight.value = withTiming(target, {
                duration: animDuration,
                easing: Easing.out(Easing.cubic),
            });
            const t = setTimeout(() => setIsAnimatingHeight(false), animDuration + 30);
            return () => clearTimeout(t);
        } else {
            containerHeight.value = measuredHeight > 0 ? measuredHeight : estimatedHeight;
            setIsAnimatingHeight(false);
        }
    }, [isClosing, shouldStaggerEnter, measuredHeight, estimatedHeight, animDuration, containerHeight]);

    const heightStyle = useAnimatedStyle(() => {
        if (!isAnimatingHeight && !isClosing) {
            return {};
        }
        return {
            height: containerHeight.value,
            overflow: 'hidden',
        };
    }, [isAnimatingHeight, isClosing]);

    return (
        <Animated.View style={heightStyle}>
            <View
                onLayout={(e) => {
                    const h = e.nativeEvent.layout.height;
                    if (h > 0 && Math.abs(h - measuredHeight) > 1) {
                        setMeasuredHeight(h);
                        if (!isClosing && !shouldStaggerEnter) {
                            containerHeight.value = h;
                        }
                    }
                }}
            >
                {dayBody.rows.map((row) => (
                    <AgendaEventRow
                        key={row.key}
                        row={row}
                        isToday={isToday}
                        isClosing={isClosing}
                        shouldStaggerEnter={shouldStaggerEnter}
                        theme={theme}
                        onPressTask={onPressTask}
                    />
                ))}
            </View>
        </Animated.View>
    );
});
AgendaDayBody.displayName = 'AgendaDayBody';

export const AgendaView: React.FC<AgendaViewProps> = memo(({
    selectedDate,
    today,
    routineItems,
    scrollToken,
    onScrollActiveDate,
    onPressTask,
    onCollapseHeader,
    theme,
}) => {
    const listRef = useRef<FlatList<AgendaSection>>(null);
    // Start locked and require actual user scroll before viewability events can mutate selectedDate
    const isProgrammaticScroll = useRef(true);
    const hasUserScrolled = useRef(false);
    const programmaticTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const measuredHeightsRef = useRef<Record<string, number>>({});
    const pendingAnchorKeyRef = useRef<string | null>(fmtDateKey(selectedDate ?? today));
    const isAnimatedScrollRef = useRef(false);
    const reanchorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const anchorSettleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        const t = setTimeout(() => {
            isProgrammaticScroll.current = false;
        }, 450);
        return () => clearTimeout(t);
    }, []);

    const todayKey = fmtDateKey(today);
    const [collapsedDates, setCollapsedDates] = useState<Record<string, boolean>>({});
    const [closingDates, setClosingDates] = useState<Record<string, boolean>>({});
    const [expandingDates, setExpandingDates] = useState<Record<string, boolean>>({});
    const collapseTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

    useEffect(() => {
        const timers = collapseTimersRef.current;
        return () => {
            timers.forEach(t => clearTimeout(t));
            timers.clear();
        };
    }, []);

    const toggleDayCollapsed = useCallback((dateKey: string, itemCount: number) => {
        Haptics.selectionAsync();
        const existingTimer = collapseTimersRef.current.get(dateKey);
        if (existingTimer) {
            clearTimeout(existingTimer);
            collapseTimersRef.current.delete(dateKey);
        }

        const isCurrentlyCollapsed = Boolean(collapsedDates[dateKey]) || Boolean(closingDates[dateKey]);

        if (isCurrentlyCollapsed) {
            // Expand: mount body at height 0 and animate height + staggered rows together
            setClosingDates(prev => (prev[dateKey] ? { ...prev, [dateKey]: false } : prev));
            setExpandingDates(prev => ({ ...prev, [dateKey]: true }));
            setCollapsedDates(prev => ({ ...prev, [dateKey]: false }));
        } else {
            // Collapse: animate container height -> 0 while rows stagger out bottom-to-top
            setExpandingDates(prev => (prev[dateKey] ? { ...prev, [dateKey]: false } : prev));
            setClosingDates(prev => ({ ...prev, [dateKey]: true }));
            const effectiveCount = Math.max(1, Math.min(itemCount || 1, MAX_STAGGER_ITEMS));
            const totalExitMs = (effectiveCount - 1) * STAGGER_STEP_MS + 180;
            const timer = setTimeout(() => {
                collapseTimersRef.current.delete(dateKey);
                setCollapsedDates(prev => ({ ...prev, [dateKey]: true }));
                setClosingDates(prev => ({ ...prev, [dateKey]: false }));
            }, totalExitMs);
            collapseTimersRef.current.set(dateKey, timer);
        }
    }, [collapsedDates, closingDates]);

    const sections: AgendaSection[] = useMemo(() => {
        const result: AgendaSection[] = [];
        for (let offset = -AGENDA_DAYS_RADIUS; offset <= AGENDA_DAYS_RADIUS; offset++) {
            const d = normalizeDay(today);
            d.setDate(d.getDate() + offset);
            const dateKey = fmtDateKey(d);
            const items = getRoutineItemsForDate(routineItems, d)
                .slice()
                .sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time));

            const isCollapsed = Boolean(collapsedDates[dateKey]);
            const totalInDay = Math.max(1, items.length);
            const rows: AgendaRowItem[] =
                items.length > 0
                    ? items.map((item, idx) => ({
                        kind: 'task',
                        key: `${dateKey}-${item.id ?? idx}`,
                        dateKey,
                        item,
                        indexInDay: idx,
                        totalInDay,
                    }))
                    : [
                        {
                            kind: 'empty',
                            key: `${dateKey}-empty`,
                            dateKey,
                            indexInDay: 0,
                            totalInDay: 1,
                        },
                    ];

            const data: AgendaDayBodyItem[] = isCollapsed
                ? []
                : [{ key: `${dateKey}-body`, dateKey, rows }];

            result.push({
                date: d,
                dateKey,
                taskCount: items.length,
                data,
            });
        }
        return result;
    }, [today, routineItems, collapsedDates]);

    const SECTION_HEADER_HEIGHT = 58;
    const SECTION_FOOTER_HEIGHT = 12;

    const getDayBlockHeight = useCallback((sec: AgendaSection): number => {
        const measured = measuredHeightsRef.current[sec.dateKey];
        if (measured != null && measured > 0) {
            return measured;
        }
        if (sec.data.length === 0) {
            return SECTION_HEADER_HEIGHT + SECTION_FOOTER_HEIGHT;
        }
        const body = sec.data[0];
        const isEmpty = body.rows.length === 1 && body.rows[0].kind === 'empty';
        const bodyH = isEmpty
            ? ESTIMATED_EMPTY_HEIGHT + 8
            : body.rows.length * ESTIMATED_ROW_HEIGHT;
        return SECTION_HEADER_HEIGHT + bodyH + SECTION_FOOTER_HEIGHT;
    }, []);

    const getItemLayout = useCallback(
        (_data: ArrayLike<AgendaSection> | null | undefined, index: number) => {
            let offset = 0;
            for (let i = 0; i < index && i < sections.length; i++) {
                offset += getDayBlockHeight(sections[i]);
            }
            const length = index < sections.length ? getDayBlockHeight(sections[index]) : ESTIMATED_ROW_HEIGHT;
            return { length, offset, index };
        },
        [sections, getDayBlockHeight]
    );

    const initialSectionIndex = useMemo(() => {
        const targetKey = fmtDateKey(selectedDate ?? today);
        const idx = sections.findIndex(s => s.dateKey === targetKey);
        return idx !== -1 ? idx : AGENDA_DAYS_RADIUS;
    }, [sections, selectedDate, today]);

    const scheduleReanchor = useCallback(
        (delayMs = 32) => {
            if (!pendingAnchorKeyRef.current) return;
            if (reanchorTimerRef.current) clearTimeout(reanchorTimerRef.current);
            reanchorTimerRef.current = setTimeout(() => {
                const anchorKey = pendingAnchorKeyRef.current;
                if (!anchorKey || !listRef.current) return;
                const idx = sections.findIndex(s => s.dateKey === anchorKey);
                if (idx === -1) return;

                isProgrammaticScroll.current = true;
                if (programmaticTimer.current) clearTimeout(programmaticTimer.current);
                programmaticTimer.current = setTimeout(() => {
                    isProgrammaticScroll.current = false;
                }, 450);

                try {
                    listRef.current.scrollToIndex({
                        index: idx,
                        viewPosition: 0,
                        animated: false,
                    });
                } catch {
                    // Ignore if list not yet measured
                }

                if (anchorSettleTimerRef.current) clearTimeout(anchorSettleTimerRef.current);
                anchorSettleTimerRef.current = setTimeout(() => {
                    pendingAnchorKeyRef.current = null;
                }, 600);
            }, delayMs);
        },
        [sections]
    );

    const scrollToDate = useCallback(
        (target: Date, animated: boolean) => {
            const targetKey = fmtDateKey(target);
            const sectionIndex = sections.findIndex(s => s.dateKey === targetKey);
            if (sectionIndex === -1 || !listRef.current) return;

            pendingAnchorKeyRef.current = targetKey;
            isAnimatedScrollRef.current = animated;
            if (anchorSettleTimerRef.current) clearTimeout(anchorSettleTimerRef.current);
            anchorSettleTimerRef.current = setTimeout(() => {
                pendingAnchorKeyRef.current = null;
                isAnimatedScrollRef.current = false;
            }, animated ? 900 : 600);

            isProgrammaticScroll.current = true;
            if (programmaticTimer.current) clearTimeout(programmaticTimer.current);
            programmaticTimer.current = setTimeout(() => {
                isProgrammaticScroll.current = false;
            }, 500);

            try {
                listRef.current.scrollToIndex({
                    index: sectionIndex,
                    viewPosition: 0,
                    animated,
                });
            } catch {
                // Ignore if list not yet measured
            }
        },
        [sections]
    );

    // Scroll to selected date whenever scrollToken increments (tap on date header / Today)
    const prevScrollToken = useRef(scrollToken);
    useEffect(() => {
        if (prevScrollToken.current === scrollToken) return;
        prevScrollToken.current = scrollToken;
        const target = selectedDate ?? today;
        const targetKey = fmtDateKey(target);
        setCollapsedDates(prev => (prev[targetKey] ? { ...prev, [targetKey]: false } : prev));
        scrollToDate(target, true);
    }, [scrollToken]); // eslint-disable-line react-hooks/exhaustive-deps

    // Re-anchor to selectedDate/today when routineItems loads asynchronously after mount
    const prevRoutineCount = useRef(routineItems.length);
    useEffect(() => {
        const prevCount = prevRoutineCount.current;
        prevRoutineCount.current = routineItems.length;
        if (prevCount === 0 && routineItems.length > 0 && !hasUserScrolled.current) {
            const target = selectedDate ?? today;
            const t = setTimeout(() => scrollToDate(target, false), 0);
            return () => clearTimeout(t);
        }
    }, [routineItems.length, selectedDate, today, scrollToDate]);

    useEffect(() => {
        return () => {
            if (programmaticTimer.current) clearTimeout(programmaticTimer.current);
            if (reanchorTimerRef.current) clearTimeout(reanchorTimerRef.current);
            if (anchorSettleTimerRef.current) clearTimeout(anchorSettleTimerRef.current);
        };
    }, []);

    const viewabilityConfig = useRef({
        itemVisiblePercentThreshold: 15,
        minimumViewTime: 60,
    }).current;

    const onScrollActiveDateRef = useRef(onScrollActiveDate);
    onScrollActiveDateRef.current = onScrollActiveDate;

    const handleViewableItemsChanged = useRef(
        ({ viewableItems }: { viewableItems: { item?: AgendaSection }[] }) => {
            if (!hasUserScrolled.current || isProgrammaticScroll.current || viewableItems.length === 0) return;
            const first = viewableItems.find(v => v.item);
            if (first?.item?.date) {
                onScrollActiveDateRef.current(first.item.date);
            }
        }
    ).current;

    const renderSectionHeader = useCallback(
        ({ section }: { section: AgendaSection }) => {
            const isToday = section.dateKey === todayKey;
            const isCollapsed = Boolean(collapsedDates[section.dateKey]) || Boolean(closingDates[section.dateKey]);
            const d = section.date;
            const headerGradientStart = isToday
                ? blendOpaque(theme.colors.primary, theme.colors.background, theme.isDarkMode ? 0.24 : 0.14)
                : blendOpaque(theme.colors.surface, theme.colors.background, 0.92);
            const headerGradientEnd = isToday
                ? blendOpaque(theme.colors.primary, theme.colors.background, theme.isDarkMode ? 0.09 : 0.04)
                : theme.colors.background;
            const pillBadgeBg = isToday
                ? (theme.isDarkMode ? 'rgba(255, 255, 255, 0.12)' : '#FFFFFF')
                : theme.colors.surfaceMuted;

            return (
                <Pressable
                    onPress={() => toggleDayCollapsed(section.dateKey, section.taskCount)}
                    testID={`agenda-day-header-${section.dateKey}`}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: !isCollapsed }}
                    accessibilityLabel={`${DAY_FULL[d.getDay()]} ${MONTH_SHORT[d.getMonth()]} ${d.getDate()}, ${section.taskCount} tasks`}
                    style={({ pressed }) => [
                        styles.sectionHeader,
                        {
                            borderTopColor: theme.colors.border,
                            borderBottomColor: isToday ? `${theme.colors.primary}45` : theme.colors.border,
                            borderBottomWidth: isToday ? 1.5 : 1,
                        },
                        pressed && { opacity: 0.85 },
                    ]}
                >
                    <LinearGradient
                        colors={[headerGradientStart, headerGradientEnd]}
                        start={{ x: 0.05, y: 0 }}
                        end={{ x: 0.78, y: 1 }}
                        style={styles.sectionHeaderInner}
                    >
                        <View style={styles.sectionHeaderLeft}>
                            <View
                                style={[
                                    styles.dayNumPill,
                                    isToday
                                        ? { backgroundColor: theme.colors.primary }
                                        : {
                                            backgroundColor: theme.isDarkMode
                                                ? 'rgba(255, 255, 255, 0.10)'
                                                : 'rgba(255, 255, 255, 0.9)',
                                            borderColor: theme.isDarkMode
                                                ? 'rgba(255, 255, 255, 0.10)'
                                                : 'rgba(15, 23, 42, 0.06)',
                                            borderWidth: 1,
                                        },
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.dayNumPillText,
                                        {
                                            color: isToday ? '#FFFFFF' : theme.colors.text,
                                            fontFamily: theme.fonts.bold,
                                        },
                                    ]}
                                >
                                    {d.getDate()}
                                </Text>
                            </View>
                            <View>
                                <Text
                                    style={[
                                        styles.sectionDateText,
                                        {
                                            color: isToday ? theme.colors.primaryText : theme.colors.text,
                                            fontFamily: theme.fonts.bold,
                                        },
                                    ]}
                                >
                                    {DAY_FULL[d.getDay()]}
                                </Text>
                                <Text
                                    style={[
                                        styles.sectionMonthSub,
                                        {
                                            color: theme.colors.textSecondary,
                                            fontFamily: theme.fonts.medium,
                                        },
                                    ]}
                                >
                                    {MONTH_SHORT[d.getMonth()]} {d.getFullYear()}
                                </Text>
                            </View>
                            {isToday && (
                                <View style={[styles.todayBadge, { backgroundColor: pillBadgeBg }]}>
                                    <Text
                                        style={[
                                            styles.todayBadgeText,
                                            { color: theme.colors.primaryText, fontFamily: theme.fonts.bold },
                                        ]}
                                    >
                                        TODAY
                                    </Text>
                                </View>
                            )}
                        </View>
                        <View style={styles.sectionHeaderRight}>
                            {section.taskCount > 0 && (
                                <View style={[styles.countPill, { backgroundColor: pillBadgeBg }]}>
                                    <Text
                                        style={[
                                            styles.sectionCount,
                                            { color: theme.colors.textSecondary, fontFamily: theme.fonts.bold },
                                        ]}
                                    >
                                        {section.taskCount} {section.taskCount === 1 ? 'task' : 'tasks'}
                                    </Text>
                                </View>
                            )}
                            <DayHeaderChevron
                                isCollapsed={isCollapsed}
                                color={isToday ? theme.colors.primary : theme.colors.textSecondary}
                            />
                        </View>
                    </LinearGradient>
                </Pressable>
            );
        },
        [todayKey, collapsedDates, closingDates, toggleDayCollapsed, theme]
    );

    const renderSectionFooter = useCallback(
        () => <View style={styles.sectionFooterSpacer} />,
        []
    );

    const renderDayBlock = useCallback(
        ({ item: section }: { item: AgendaSection }) => (
            <View
                onLayout={(e) => {
                    const h = e.nativeEvent.layout.height;
                    if (h > 0 && Math.abs((measuredHeightsRef.current[section.dateKey] ?? 0) - h) > 0.5) {
                        measuredHeightsRef.current[section.dateKey] = h;
                        if (pendingAnchorKeyRef.current) {
                            scheduleReanchor(isAnimatedScrollRef.current ? 450 : 32);
                        }
                    }
                }}
            >
                {renderSectionHeader({ section })}
                {section.data.length > 0 && (
                    <AgendaDayBody
                        dayBody={section.data[0]}
                        isToday={section.dateKey === todayKey}
                        isClosing={Boolean(closingDates[section.dateKey])}
                        shouldStaggerEnter={Boolean(expandingDates[section.dateKey])}
                        theme={theme}
                        onPressTask={onPressTask}
                    />
                )}
                {renderSectionFooter()}
            </View>
        ),
        [renderSectionHeader, renderSectionFooter, todayKey, closingDates, expandingDates, theme, onPressTask, scheduleReanchor]
    );

    return (
        <FlatList
            ref={listRef}
            data={sections}
            keyExtractor={(item) => item.dateKey}
            renderItem={renderDayBlock}
            getItemLayout={getItemLayout}
            initialScrollIndex={initialSectionIndex}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
            viewabilityConfig={viewabilityConfig}
            onViewableItemsChanged={handleViewableItemsChanged}
            onScrollBeginDrag={() => {
                hasUserScrolled.current = true;
                pendingAnchorKeyRef.current = null;
                isAnimatedScrollRef.current = false;
                if (reanchorTimerRef.current) clearTimeout(reanchorTimerRef.current);
                if (anchorSettleTimerRef.current) clearTimeout(anchorSettleTimerRef.current);
                onCollapseHeader?.();
            }}
            onScrollToIndexFailed={(info) => {
                setTimeout(() => {
                    listRef.current?.scrollToIndex({
                        index: Math.min(info.index, sections.length - 1),
                        viewPosition: 0,
                        animated: false,
                    });
                }, 80);
            }}
            initialNumToRender={10}
            maxToRenderPerBatch={8}
            windowSize={7}
            testID="agenda-section-list"
        />
    );
});
AgendaView.displayName = 'AgendaView';

const styles = StyleSheet.create({
    listContent: {
        paddingBottom: 120,
    },
    sectionHeader: {
        marginBottom: 6,
        borderTopWidth: StyleSheet.hairlineWidth,
        overflow: 'hidden',
    },
    sectionHeaderInner: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 10,
    },
    sectionHeaderLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    sectionHeaderRight: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    dayNumPill: {
        width: 32,
        height: 32,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    dayNumPillText: {
        fontSize: 14,
    },
    sectionDateText: {
        fontSize: 13.5,
        letterSpacing: 0.2,
    },
    sectionMonthSub: {
        fontSize: 10.5,
        letterSpacing: 0.5,
        marginTop: 1,
    },
    todayBadge: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 6,
    },
    todayBadgeText: {
        fontSize: 10,
        letterSpacing: 0.5,
    },
    countPill: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 10,
    },
    sectionCount: {
        fontSize: 11,
    },
    sectionFooterSpacer: {
        height: 12,
    },
    emptyRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginHorizontal: 16,
        marginTop: 8,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 10,
        borderWidth: StyleSheet.hairlineWidth,
    },
    emptyText: {
        fontSize: 12.5,
        opacity: 0.65,
    },
    eventCard: {
        marginHorizontal: 16,
        marginVertical: 4,
        borderRadius: 999,
        overflow: 'hidden',
        ...Platform.select({
            ios: {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.04,
                shadowRadius: 8,
            },
            android: { elevation: 1 },
            web: { boxShadow: '0 2px 10px rgba(0, 0, 0, 0.04)' },
        }),
    },
    eventCardInner: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 6,
        paddingLeft: 6,
        paddingRight: 14,
    },
    timeCol: {
        alignItems: 'flex-end',
        marginLeft: 10,
        marginRight: 6,
    },
    timeText: {
        fontSize: 12.5,
    },
    durationText: {
        fontSize: 11,
        marginTop: 1,
    },
    contentCol: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
    },
    titleRow: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    iconPill: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
    },
    titleText: {
        flex: 1,
        fontSize: 14,
    },
    nowPill: {
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 6,
    },
    nowPillText: {
        color: '#FFFFFF',
        fontSize: 9.5,
        fontWeight: '700',
        letterSpacing: 0.4,
    },
});
