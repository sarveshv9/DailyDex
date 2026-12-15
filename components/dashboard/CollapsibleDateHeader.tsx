import React, { memo, useCallback, useEffect, useMemo, useRef } from 'react';
import {
    FlatList,
    NativeScrollEvent,
    NativeSyntheticEvent,
    PanResponder,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
} from 'react-native';
import Animated, {
    useAnimatedStyle,
    useSharedValue,
    withSpring,
} from 'react-native-reanimated';
import * as Haptics from '../../utils/haptics';
import { Theme } from '../../styles/shared';
import { RoutineItem } from '../../utils/utils';
import {
    DAY_HEADERS,
    fmtDateKey,
    getTaskColor,
    getWeekDates,
    normalizeDay,
} from './calendarUtils';

export const WEEK_STRIP_HEIGHT = 54;
export const EXPANDED_ROWS = 4;
export const MONTH_GRID_HEIGHT = WEEK_STRIP_HEIGHT * EXPANDED_ROWS;
const RANGE_WEEKS = 260;
const EMPTY_DOTS: string[] = [];

interface DayCellData {
    date: Date;
    key: string;
    dayNum: number;
    dow: number;
    isWeekend: boolean;
    label: string;
}

const weekKeyExtractor = (_: DayCellData[], i: number) => `wk-${i}`;

interface CollapsibleDateHeaderProps {
    selectedDate: Date | null;
    today: Date;
    routineItems: RoutineItem[];
    isExpanded: boolean;
    onToggleExpanded: (expanded: boolean) => void;
    onSelectDate: (date: Date) => void;
    onVisibleMonthChange?: (anchorDate: Date) => void;
    horizontalPadding?: number;
    theme: Theme;
}

/* ───────────────────────────── WeekStripPage ──────────────────────────── */

interface WeekPageProps {
    dates: DayCellData[];
    width: number;
    horizontalPadding: number;
    selectedKey: string;
    todayKey: string;
    anchorMonthIndex: number;
    getDotsForDate: (dateKey: string, dow: number) => string[];
    theme: Theme;
    onSelectDate: (date: Date) => void;
}

const WeekStripPage = memo<WeekPageProps>(({
    dates,
    width,
    horizontalPadding,
    selectedKey,
    todayKey,
    anchorMonthIndex,
    getDotsForDate,
    theme,
    onSelectDate,
}) => (
    <View style={[styles.weekPage, { width, paddingHorizontal: horizontalPadding }]}>
        {dates.map((cell) => {
            const isSelected = cell.key === selectedKey;
            const isToday = cell.key === todayKey;
            const dots = getDotsForDate(cell.key, cell.dow);
            const cellMonthIndex = cell.date.getFullYear() * 12 + cell.date.getMonth();
            const isAlternateMonth = Math.abs(cellMonthIndex - anchorMonthIndex) % 2 === 1;

            return (
                <Pressable
                    key={cell.key}
                    onPress={() => onSelectDate(cell.date)}
                    style={[
                        styles.dayCell,
                        {
                            backgroundColor: isAlternateMonth
                                ? theme.colors.surface
                                : theme.colors.background,
                        },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={cell.label}
                    accessibilityState={{ selected: isSelected }}
                >
                    <View
                        style={[
                            styles.dayCircle,
                            isToday && !isSelected && {
                                borderWidth: 1.5,
                                borderColor: theme.colors.primary,
                            },
                            isSelected && {
                                backgroundColor: theme.colors.primary,
                            },
                        ]}
                    >
                        <Text
                            style={[
                                styles.dayNum,
                                {
                                    fontFamily: isSelected || isToday ? theme.fonts.bold : theme.fonts.medium,
                                    color: isSelected
                                        ? theme.colors.onPrimary
                                        : isToday
                                            ? theme.colors.primaryText
                                            : cell.isWeekend
                                                ? theme.colors.textSecondary
                                                : theme.colors.text,
                                },
                            ]}
                        >
                            {cell.dayNum}
                        </Text>
                    </View>
                    <View style={styles.dotsRow}>
                        {dots.map((c, i) => (
                            <View
                                key={i}
                                style={[
                                    styles.dot,
                                    { backgroundColor: isSelected ? theme.colors.primary : c },
                                ]}
                            />
                        ))}
                    </View>
                </Pressable>
            );
        })}
    </View>
));
WeekStripPage.displayName = 'WeekStripPage';

/* ───────────────────────── CollapsibleDateHeader ──────────────────────── */

export const CollapsibleDateHeader: React.FC<CollapsibleDateHeaderProps> = memo(({
    selectedDate,
    today,
    routineItems,
    isExpanded,
    onToggleExpanded,
    onSelectDate,
    onVisibleMonthChange,
    horizontalPadding = 16,
    theme,
}) => {
    const { width: SCREEN_WIDTH } = useWindowDimensions();
    const todayKey = fmtDateKey(today);
    const todayMonthIndex = today.getFullYear() * 12 + today.getMonth();
    const activeDate = selectedDate ?? today;
    const selectedKey = fmtDateKey(activeDate);

    // Build week pages with precomputed cell metadata & O(1) date->week lookup
    const { weekPages, initialWeekIdx, dateToWeekIdx } = useMemo(() => {
        const list: DayCellData[][] = [];
        const weekIdxMap = new Map<string, number>();
        let todayIdx = 0;
        for (let i = -RANGE_WEEKS; i <= RANGE_WEEKS; i++) {
            const anchor = new Date(today);
            anchor.setDate(anchor.getDate() + i * 7);
            const rawWeek = getWeekDates(anchor);
            const pageIdx = list.length;
            const cells: DayCellData[] = rawWeek.map((d, idx) => {
                const key = fmtDateKey(d);
                weekIdxMap.set(key, pageIdx);
                return {
                    date: d,
                    key,
                    dayNum: d.getDate(),
                    dow: d.getDay(),
                    isWeekend: idx === 0 || idx === 6,
                    label: d.toDateString(),
                };
            });
            list.push(cells);
            if (i === 0) todayIdx = pageIdx;
        }
        return { weekPages: list, initialWeekIdx: todayIdx, dateToWeekIdx: weekIdxMap };
    }, [today]);

    const visibleWeekIdxRef = useRef(initialWeekIdx);
    const expandedTopWeekIdxRef = useRef(initialWeekIdx);
    const weekListRef = useRef<FlatList<DayCellData[]>>(null);
    const expandedWeekListRef = useRef<FlatList<DayCellData[]>>(null);
    const webWeekTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const webExpandedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Pre-index routineItems once in O(M) and memoize dot lookups per dateKey
    const getDotsForDate = useMemo(() => {
        const byDow: RoutineItem[][] = [[], [], [], [], [], [], []];
        const byDate = new Map<string, RoutineItem[]>();

        for (let i = 0; i < routineItems.length; i++) {
            const item = routineItems[i];
            if (item.daysOfWeek) {
                for (let j = 0; j < item.daysOfWeek.length; j++) {
                    const dow = item.daysOfWeek[j];
                    if (dow >= 0 && dow <= 6) {
                        byDow[dow].push(item);
                    }
                }
            }
            if (item.date) {
                let list = byDate.get(item.date);
                if (!list) {
                    list = [];
                    byDate.set(item.date, list);
                }
                list.push(item);
            }
        }

        const dotsCache = new Map<string, string[]>();
        const isDark = theme.isDarkMode;

        return (dateKey: string, dow: number): string[] => {
            const cached = dotsCache.get(dateKey);
            if (cached !== undefined) return cached;

            const dowItems = byDow[dow];
            const dateItems = byDate.get(dateKey);

            if (dowItems.length === 0 && (!dateItems || dateItems.length === 0)) {
                dotsCache.set(dateKey, EMPTY_DOTS);
                return EMPTY_DOTS;
            }

            const groupMap = new Map<string, RoutineItem[]>();
            const addItem = (it: RoutineItem) => {
                const key = it.parentId || (it.daysOfWeek && it.daysOfWeek.length > 0 ? it.id : `${it.task.toLowerCase().trim()}_${it.time}`);
                let group = groupMap.get(key);
                if (!group) {
                    group = [];
                    groupMap.set(key, group);
                }
                group.push(it);
            };

            for (let i = 0; i < dowItems.length; i++) {
                const it = dowItems[i];
                if (it.date !== dateKey) {
                    addItem(it);
                }
            }
            if (dateItems) {
                for (let i = 0; i < dateItems.length; i++) {
                    addItem(dateItems[i]);
                }
            }

            const resolved: RoutineItem[] = [];
            groupMap.forEach((group) => {
                const oneOff = group.find(i => i.date === dateKey);
                if (oneOff) {
                    if (!oneOff.isSkipped) resolved.push(oneOff);
                } else {
                    for (let i = 0; i < group.length; i++) {
                        resolved.push(group[i]);
                    }
                }
            });

            const dots = resolved.length > 0
                ? resolved.slice(0, 3).map((it, i) => getTaskColor(it, i, isDark))
                : EMPTY_DOTS;
            dotsCache.set(dateKey, dots);
            return dots;
        };
    }, [routineItems, theme.isDarkMode]);

    // Sync collapsed week strip & expanded 4-row grid when selectedDate changes externally (O(1) lookup)
    useEffect(() => {
        const targetWeek = dateToWeekIdx.get(selectedKey);
        if (targetWeek === undefined) return;

        if (targetWeek !== visibleWeekIdxRef.current) {
            visibleWeekIdxRef.current = targetWeek;
            weekListRef.current?.scrollToOffset({
                offset: targetWeek * SCREEN_WIDTH,
                animated: true,
            });
        }

        // Keep expanded grid pre-synced even while collapsed so expanding has zero scroll/highlight flicker
        if (!isExpandedRef.current) {
            expandedTopWeekIdxRef.current = targetWeek;
            expandedWeekListRef.current?.scrollToOffset({
                offset: targetWeek * WEEK_STRIP_HEIGHT,
                animated: false,
            });
        } else if (
            targetWeek < expandedTopWeekIdxRef.current ||
            targetWeek > expandedTopWeekIdxRef.current + EXPANDED_ROWS - 1
        ) {
            expandedTopWeekIdxRef.current = targetWeek;
            expandedWeekListRef.current?.scrollToOffset({
                offset: targetWeek * WEEK_STRIP_HEIGHT,
                animated: true,
            });
        }
    }, [selectedKey, SCREEN_WIDTH, dateToWeekIdx]);

    // Animated height for 1-row <-> 4-row drawer
    const containerHeight = useSharedValue(isExpanded ? MONTH_GRID_HEIGHT : WEEK_STRIP_HEIGHT);
    const dragStartHeightRef = useRef(isExpanded ? MONTH_GRID_HEIGHT : WEEK_STRIP_HEIGHT);
    const isExpandedRef = useRef(isExpanded);
    isExpandedRef.current = isExpanded;

    useEffect(() => {
        if (isExpanded) {
            const targetIdx = visibleWeekIdxRef.current;
            expandedTopWeekIdxRef.current = targetIdx;
            expandedWeekListRef.current?.scrollToOffset({
                offset: targetIdx * WEEK_STRIP_HEIGHT,
                animated: false,
            });
        }
        containerHeight.value = withSpring(isExpanded ? MONTH_GRID_HEIGHT : WEEK_STRIP_HEIGHT, {
            damping: 22,
            stiffness: 240,
            mass: 0.85,
        });
    }, [isExpanded, containerHeight]);

    const animatedContainerStyle = useAnimatedStyle(() => ({
        height: containerHeight.value,
    }));

    const collapsedLayerStyle = useAnimatedStyle(() => ({
        opacity: containerHeight.value <= WEEK_STRIP_HEIGHT + 1 ? 1 : 0,
    }));

    const triggerToggle = useCallback((nextExpanded: boolean) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onToggleExpanded(nextExpanded);
    }, [onToggleExpanded]);

    const handlePanGrant = useCallback(() => {
        if (!isExpandedRef.current) {
            const targetIdx = visibleWeekIdxRef.current;
            expandedTopWeekIdxRef.current = targetIdx;
            expandedWeekListRef.current?.scrollToOffset({
                offset: targetIdx * WEEK_STRIP_HEIGHT,
                animated: false,
            });
        }
        dragStartHeightRef.current = isExpandedRef.current
            ? MONTH_GRID_HEIGHT
            : WEEK_STRIP_HEIGHT;
    }, []);

    const handlePanMove = useCallback((dy: number) => {
        const next = Math.min(
            MONTH_GRID_HEIGHT,
            Math.max(WEEK_STRIP_HEIGHT, dragStartHeightRef.current + dy)
        );
        containerHeight.value = next;
    }, [containerHeight]);

    const handlePanRelease = useCallback((dy: number, vy: number) => {
        const currentH = Math.min(
            MONTH_GRID_HEIGHT,
            Math.max(WEEK_STRIP_HEIGHT, dragStartHeightRef.current + dy)
        );
        const mid = (WEEK_STRIP_HEIGHT + MONTH_GRID_HEIGHT) / 2;
        const shouldExpand = vy > 0.35 || (vy > -0.35 && currentH > mid);
        containerHeight.value = withSpring(
            shouldExpand ? MONTH_GRID_HEIGHT : WEEK_STRIP_HEIGHT,
            { damping: 22, stiffness: 240, mass: 0.85 }
        );
        triggerToggle(shouldExpand);
    }, [containerHeight, triggerToggle]);

    // Wrapper captures vertical drags only when collapsed so expanded grid can scroll vertically
    const panResponder = useMemo(
        () =>
            PanResponder.create({
                onMoveShouldSetPanResponder: (_, gs) =>
                    !isExpandedRef.current && Math.abs(gs.dy) > 8 && Math.abs(gs.dy) > Math.abs(gs.dx) * 1.2,
                onMoveShouldSetPanResponderCapture: (_, gs) =>
                    !isExpandedRef.current && Math.abs(gs.dy) > 10 && Math.abs(gs.dy) > Math.abs(gs.dx) * 1.3,
                onPanResponderGrant: handlePanGrant,
                onPanResponderMove: (_, gs) => handlePanMove(gs.dy),
                onPanResponderRelease: (_, gs) => handlePanRelease(gs.dy, gs.vy),
            }),
        [handlePanGrant, handlePanMove, handlePanRelease]
    );

    // Drag handle always supports vertical drag to expand or collapse
    const handlePanResponder = useMemo(
        () =>
            PanResponder.create({
                onMoveShouldSetPanResponder: (_, gs) =>
                    Math.abs(gs.dy) > 6 && Math.abs(gs.dy) > Math.abs(gs.dx) * 1.2,
                onMoveShouldSetPanResponderCapture: (_, gs) =>
                    Math.abs(gs.dy) > 8 && Math.abs(gs.dy) > Math.abs(gs.dx) * 1.3,
                onPanResponderGrant: handlePanGrant,
                onPanResponderMove: (_, gs) => handlePanMove(gs.dy),
                onPanResponderRelease: (_, gs) => handlePanRelease(gs.dy, gs.vy),
            }),
        [handlePanGrant, handlePanMove, handlePanRelease]
    );

    const handleWeekMomentumEnd = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
        if (SCREEN_WIDTH <= 0) return;
        const idx = Math.max(0, Math.min(weekPages.length - 1, Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH)));
        visibleWeekIdxRef.current = idx;
        if (!isExpandedRef.current) {
            expandedTopWeekIdxRef.current = idx;
            expandedWeekListRef.current?.scrollToOffset({
                offset: idx * WEEK_STRIP_HEIGHT,
                animated: false,
            });
        }
        const page = weekPages[idx];
        if (page) {
            const anchor = page[3]?.date ?? page[0].date;
            onVisibleMonthChange?.(anchor);
            if (!page.some(d => d.key === selectedKey)) {
                const todayInPage = page.find(d => d.key === todayKey);
                onSelectDate(normalizeDay((todayInPage ?? page[0]).date));
            }
        }
    }, [SCREEN_WIDTH, weekPages, selectedKey, todayKey, onSelectDate, onVisibleMonthChange]);

    const handleWebWeekScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
        if (Platform.OS !== 'web' || SCREEN_WIDTH <= 0) return;
        const offsetX = e.nativeEvent.contentOffset.x;
        if (webWeekTimer.current) clearTimeout(webWeekTimer.current);
        webWeekTimer.current = setTimeout(() => {
            const idx = Math.max(0, Math.min(weekPages.length - 1, Math.round(offsetX / SCREEN_WIDTH)));
            weekListRef.current?.scrollToOffset({ offset: idx * SCREEN_WIDTH, animated: true });
            visibleWeekIdxRef.current = idx;
            if (!isExpandedRef.current) {
                expandedTopWeekIdxRef.current = idx;
                expandedWeekListRef.current?.scrollToOffset({
                    offset: idx * WEEK_STRIP_HEIGHT,
                    animated: false,
                });
            }
            const page = weekPages[idx];
            if (page) {
                onVisibleMonthChange?.(page[3]?.date ?? page[0].date);
            }
        }, 140);
    }, [SCREEN_WIDTH, weekPages, onVisibleMonthChange]);

    const handleExpandedMomentumEnd = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
        const idx = Math.max(
            0,
            Math.min(weekPages.length - 1, Math.round(e.nativeEvent.contentOffset.y / WEEK_STRIP_HEIGHT))
        );
        expandedTopWeekIdxRef.current = idx;
        const page = weekPages[idx];
        if (page) {
            onVisibleMonthChange?.(page[3]?.date ?? page[0].date);
        }
    }, [weekPages, onVisibleMonthChange]);

    const handleWebExpandedScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
        const offsetY = e.nativeEvent.contentOffset.y;
        const liveIdx = Math.max(
            0,
            Math.min(weekPages.length - 1, Math.round(offsetY / WEEK_STRIP_HEIGHT))
        );
        if (liveIdx !== expandedTopWeekIdxRef.current) {
            expandedTopWeekIdxRef.current = liveIdx;
            const livePage = weekPages[liveIdx];
            if (livePage) {
                onVisibleMonthChange?.(livePage[3]?.date ?? livePage[0].date);
            }
        }
        if (Platform.OS !== 'web') return;
        if (webExpandedTimer.current) clearTimeout(webExpandedTimer.current);
        webExpandedTimer.current = setTimeout(() => {
            const idx = Math.max(
                0,
                Math.min(weekPages.length - 1, Math.round(offsetY / WEEK_STRIP_HEIGHT))
            );
            expandedWeekListRef.current?.scrollToOffset({
                offset: idx * WEEK_STRIP_HEIGHT,
                animated: true,
            });
            expandedTopWeekIdxRef.current = idx;
            const page = weekPages[idx];
            if (page) {
                onVisibleMonthChange?.(page[3]?.date ?? page[0].date);
            }
        }, 140);
    }, [weekPages, onVisibleMonthChange]);

    const handleCellPress = useCallback((date: Date) => {
        Haptics.selectionAsync();
        onSelectDate(normalizeDay(date));
    }, [onSelectDate]);

    const getPageItemLayout = useCallback((_: unknown, idx: number) => ({
        length: SCREEN_WIDTH,
        offset: SCREEN_WIDTH * idx,
        index: idx,
    }), [SCREEN_WIDTH]);

    const getExpandedItemLayout = useCallback((_: unknown, idx: number) => ({
        length: WEEK_STRIP_HEIGHT,
        offset: WEEK_STRIP_HEIGHT * idx,
        index: idx,
    }), []);

    const renderWeekItem = useCallback(({ item }: { item: DayCellData[] }) => (
        <WeekStripPage
            dates={item}
            width={SCREEN_WIDTH}
            horizontalPadding={horizontalPadding}
            selectedKey={selectedKey}
            todayKey={todayKey}
            anchorMonthIndex={todayMonthIndex}
            getDotsForDate={getDotsForDate}
            theme={theme}
            onSelectDate={handleCellPress}
        />
    ), [SCREEN_WIDTH, horizontalPadding, selectedKey, todayKey, todayMonthIndex, getDotsForDate, theme, handleCellPress]);

    return (
        <View
            style={[styles.wrapper, { borderBottomColor: theme.colors.border }]}
            {...panResponder.panHandlers}
        >
            {/* Persistent S M T W T F S Header Row */}
            <View style={[styles.weekdayRow, { paddingHorizontal: horizontalPadding }]}>
                {DAY_HEADERS.map((label, idx) => {
                    const isWeekend = idx === 0 || idx === 6;
                    return (
                        <View key={idx} style={styles.weekdayCell}>
                            <Text
                                style={[
                                    styles.weekdayText,
                                    {
                                        fontFamily: theme.fonts.bold,
                                        color: isWeekend ? theme.colors.primary : theme.colors.textSecondary,
                                    },
                                ]}
                            >
                                {label}
                            </Text>
                        </View>
                    );
                })}
            </View>

            {/* Collapsible 1-Row Week Strip / 4-Row Continuous Week Grid Container */}
            <Animated.View style={[styles.animatedBody, animatedContainerStyle]}>
                {/* 4-Row Continuous Week Grid (always rendered underneath to prevent highlight flicker) */}
                <View
                    style={styles.pagerLayer}
                    pointerEvents={isExpanded ? 'auto' : 'none'}
                >
                    <FlatList
                        ref={expandedWeekListRef}
                        testID="expanded-week-grid"
                        data={weekPages}
                        renderItem={renderWeekItem}
                        keyExtractor={weekKeyExtractor}
                        showsVerticalScrollIndicator={false}
                        snapToInterval={Platform.OS !== 'web' ? WEEK_STRIP_HEIGHT : undefined}
                        decelerationRate="fast"
                        nestedScrollEnabled
                        initialScrollIndex={initialWeekIdx}
                        getItemLayout={getExpandedItemLayout}
                        initialNumToRender={6}
                        windowSize={5}
                        maxToRenderPerBatch={4}
                        onMomentumScrollEnd={handleExpandedMomentumEnd}
                        onScroll={handleWebExpandedScroll}
                        scrollEventThrottle={16}
                    />
                </View>

                {/* Week Strip (sits on top only when collapsed) */}
                <Animated.View
                    style={[
                        styles.collapsedLayer,
                        { backgroundColor: theme.colors.background },
                        isExpanded && styles.hiddenLayer,
                        collapsedLayerStyle,
                    ]}
                    pointerEvents={isExpanded ? 'none' : 'auto'}
                >
                    <FlatList
                        ref={weekListRef}
                        data={weekPages}
                        renderItem={renderWeekItem}
                        keyExtractor={weekKeyExtractor}
                        horizontal
                        pagingEnabled={Platform.OS !== 'web'}
                        showsHorizontalScrollIndicator={false}
                        initialScrollIndex={initialWeekIdx}
                        getItemLayout={getPageItemLayout}
                        initialNumToRender={3}
                        windowSize={3}
                        maxToRenderPerBatch={2}
                        onMomentumScrollEnd={handleWeekMomentumEnd}
                        {...(Platform.OS === 'web'
                            ? { onScroll: handleWebWeekScroll, scrollEventThrottle: 16 }
                            : {})}
                    />
                </Animated.View>
            </Animated.View>

            {/* Teams-style Drag Handle Pill */}
            <View {...handlePanResponder.panHandlers}>
                <Pressable
                    onPress={() => triggerToggle(!isExpanded)}
                    style={styles.handleHitArea}
                    testID="date-header-drag-handle"
                    accessibilityRole="button"
                    accessibilityLabel={isExpanded ? 'Collapse month calendar' : 'Expand month calendar'}
                >
                    <View
                        style={[
                            styles.handlePill,
                            { backgroundColor: theme.colors.textSecondary },
                        ]}
                    />
                </Pressable>
            </View>
        </View>
    );
});
CollapsibleDateHeader.displayName = 'CollapsibleDateHeader';

const styles = StyleSheet.create({
    wrapper: {
        borderBottomWidth: StyleSheet.hairlineWidth,
        paddingTop: 2,
    },
    weekdayRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 4,
    },
    weekdayCell: {
        flex: 1,
        alignItems: 'center',
    },
    weekdayText: {
        fontSize: 11,
        letterSpacing: 0.4,
    },
    animatedBody: {
        overflow: 'hidden',
    },
    pagerLayer: {
        ...StyleSheet.absoluteFill,
        zIndex: 1,
    },
    collapsedLayer: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: WEEK_STRIP_HEIGHT,
        zIndex: 2,
    },
    hiddenLayer: {
        opacity: 0,
    },
    weekPage: {
        flexDirection: 'row',
        alignItems: 'center',
        height: WEEK_STRIP_HEIGHT,
    },
    dayCell: {
        flex: 1,
        height: '100%',
        alignItems: 'center',
        justifyContent: 'center',
    },
    dayCircle: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    dayNum: {
        fontSize: 14,
    },
    dotsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 3,
        height: 8,
        marginTop: 3,
    },
    dot: {
        width: 4,
        height: 4,
        borderRadius: 2,
    },
    handleHitArea: {
        height: 18,
        alignItems: 'center',
        justifyContent: 'center',
    },
    handlePill: {
        width: 38,
        height: 4,
        borderRadius: 2,
        opacity: 0.45,
    },
});
