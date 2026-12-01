import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { RoutineItem, getRoutineItemsForDate } from '../../utils/utils';
import {
    DAY_HEADERS,
    buildMonthGrid,
    fmtDateKey,
    getTaskColor,
    getWeekDates,
    normalizeDay,
} from './calendarUtils';

export const WEEK_STRIP_HEIGHT = 54;
export const MONTH_GRID_HEIGHT = 276;
const RANGE_WEEKS = 52;
const RANGE_MONTHS = 24;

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
    dates: Date[];
    width: number;
    horizontalPadding: number;
    selectedKey: string;
    todayKey: string;
    dotsMap: Map<string, string[]>;
    theme: Theme;
    onSelectDate: (date: Date) => void;
}

const WeekStripPage = memo<WeekPageProps>(({
    dates,
    width,
    horizontalPadding,
    selectedKey,
    todayKey,
    dotsMap,
    theme,
    onSelectDate,
}) => (
    <View style={[styles.weekPage, { width, paddingHorizontal: horizontalPadding }]}>
        {dates.map((date, idx) => {
            const key = fmtDateKey(date);
            const isSelected = key === selectedKey;
            const isToday = key === todayKey;
            const isWeekend = idx === 0 || idx === 6;
            const dots = dotsMap.get(key) ?? [];

            return (
                <Pressable
                    key={key}
                    onPress={() => onSelectDate(date)}
                    style={styles.dayCell}
                    accessibilityRole="button"
                    accessibilityLabel={date.toDateString()}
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
                                        ? '#FFFFFF'
                                        : isToday
                                            ? theme.colors.primaryText
                                            : isWeekend
                                                ? theme.colors.textSecondary
                                                : theme.colors.text,
                                },
                            ]}
                        >
                            {date.getDate()}
                        </Text>
                    </View>
                    <View style={styles.dotsRow}>
                        {dots.slice(0, 3).map((c, i) => (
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

/* ───────────────────────────── MonthGridPage ──────────────────────────── */

interface MonthPageData {
    year: number;
    month: number;
    anchor: Date;
    weeks: (Date | null)[][];
}

interface MonthGridPageProps {
    page: MonthPageData;
    width: number;
    horizontalPadding: number;
    selectedKey: string;
    todayKey: string;
    routineItems: RoutineItem[];
    theme: Theme;
    onSelectDate: (date: Date) => void;
}

const MonthGridPage = memo<MonthGridPageProps>(({
    page,
    width,
    horizontalPadding,
    selectedKey,
    todayKey,
    routineItems,
    theme,
    onSelectDate,
}) => {
    const dotsMap = useMemo(() => {
        const map = new Map<string, string[]>();
        for (const week of page.weeks) {
            for (const date of week) {
                if (!date) continue;
                const key = fmtDateKey(date);
                const items = getRoutineItemsForDate(routineItems, date);
                if (items.length > 0) {
                    map.set(
                        key,
                        items.slice(0, 3).map((it, i) => getTaskColor(it, i, theme.isDarkMode))
                    );
                }
            }
        }
        return map;
    }, [page.weeks, routineItems, theme.isDarkMode]);

    return (
        <View style={[styles.monthPage, { width, paddingHorizontal: horizontalPadding }]}>
            {page.weeks.map((week, wIdx) => (
                <View key={wIdx} style={styles.monthRow}>
                    {week.map((date, cIdx) => {
                        if (!date) {
                            return <View key={cIdx} style={styles.monthCell} />;
                        }
                        const key = fmtDateKey(date);
                        const isSelected = key === selectedKey;
                        const isToday = key === todayKey;
                        const isWeekend = cIdx === 0 || cIdx === 6;
                        const dots = dotsMap.get(key) ?? [];

                        return (
                            <Pressable
                                key={key}
                                onPress={() => onSelectDate(date)}
                                style={styles.monthCell}
                                accessibilityRole="button"
                                accessibilityLabel={date.toDateString()}
                                accessibilityState={{ selected: isSelected }}
                            >
                                <View
                                    style={[
                                        styles.monthDayCircle,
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
                                                    ? '#FFFFFF'
                                                    : isToday
                                                        ? theme.colors.primaryText
                                                        : isWeekend
                                                            ? theme.colors.textSecondary
                                                            : theme.colors.text,
                                            },
                                        ]}
                                    >
                                        {date.getDate()}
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
            ))}
        </View>
    );
});
MonthGridPage.displayName = 'MonthGridPage';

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
    const activeDate = selectedDate ?? today;
    const selectedKey = fmtDateKey(activeDate);

    // Build week pages
    const { weekPages, initialWeekIdx } = useMemo(() => {
        const list: Date[][] = [];
        let todayIdx = 0;
        for (let i = -RANGE_WEEKS; i <= RANGE_WEEKS; i++) {
            const anchor = new Date(today);
            anchor.setDate(anchor.getDate() + i * 7);
            list.push(getWeekDates(anchor));
            if (i === 0) todayIdx = list.length - 1;
        }
        return { weekPages: list, initialWeekIdx: todayIdx };
    }, [today]);

    // Build month pages
    const { monthPages, initialMonthIdx } = useMemo(() => {
        const list: MonthPageData[] = [];
        let todayIdx = 0;
        const baseYear = today.getFullYear();
        const baseMonth = today.getMonth();
        for (let i = -RANGE_MONTHS; i <= RANGE_MONTHS; i++) {
            const d = new Date(baseYear, baseMonth + i, 1);
            const y = d.getFullYear();
            const m = d.getMonth();
            list.push({ year: y, month: m, anchor: d, weeks: buildMonthGrid(y, m) });
            if (i === 0) todayIdx = list.length - 1;
        }
        return { monthPages: list, initialMonthIdx: todayIdx };
    }, [today]);

    // Precompute dots for the visible week + neighbors
    const [visibleWeekIdx, setVisibleWeekIdx] = useState(initialWeekIdx);
    const [visibleMonthIdx, setVisibleMonthIdx] = useState(initialMonthIdx);
    const visibleWeekIdxRef = useRef(initialWeekIdx);
    const visibleMonthIdxRef = useRef(initialMonthIdx);
    visibleWeekIdxRef.current = visibleWeekIdx;
    visibleMonthIdxRef.current = visibleMonthIdx;
    const weekListRef = useRef<FlatList<Date[]>>(null);
    const monthListRef = useRef<FlatList<MonthPageData>>(null);
    const webWeekTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const webMonthTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const weekDotsMap = useMemo(() => {
        const map = new Map<string, string[]>();
        const start = Math.max(0, visibleWeekIdx - 1);
        const end = Math.min(weekPages.length - 1, visibleWeekIdx + 1);
        for (let idx = start; idx <= end; idx++) {
            for (const date of weekPages[idx]) {
                const key = fmtDateKey(date);
                if (map.has(key)) continue;
                const items = getRoutineItemsForDate(routineItems, date);
                if (items.length > 0) {
                    map.set(
                        key,
                        items.slice(0, 3).map((it, i) => getTaskColor(it, i, theme.isDarkMode))
                    );
                }
            }
        }
        return map;
    }, [weekPages, visibleWeekIdx, routineItems, theme.isDarkMode]);

    // Sync week strip when selectedDate changes externally
    useEffect(() => {
        const key = fmtDateKey(activeDate);
        const targetWeek = weekPages.findIndex(w => w.some(d => fmtDateKey(d) === key));
        if (targetWeek !== -1 && targetWeek !== visibleWeekIdxRef.current) {
            visibleWeekIdxRef.current = targetWeek;
            setVisibleWeekIdx(targetWeek);
            weekListRef.current?.scrollToOffset({
                offset: targetWeek * SCREEN_WIDTH,
                animated: true,
            });
        }

        const targetMonth = monthPages.findIndex(
            m => m.year === activeDate.getFullYear() && m.month === activeDate.getMonth()
        );
        if (targetMonth !== -1 && targetMonth !== visibleMonthIdxRef.current) {
            visibleMonthIdxRef.current = targetMonth;
            setVisibleMonthIdx(targetMonth);
            monthListRef.current?.scrollToOffset({
                offset: targetMonth * SCREEN_WIDTH,
                animated: false,
            });
        }
    }, [activeDate, SCREEN_WIDTH, weekPages, monthPages]);

    // Animated height for Week <-> Month drawer
    const containerHeight = useSharedValue(isExpanded ? MONTH_GRID_HEIGHT : WEEK_STRIP_HEIGHT);
    const dragStartHeightRef = useRef(isExpanded ? MONTH_GRID_HEIGHT : WEEK_STRIP_HEIGHT);
    const isExpandedRef = useRef(isExpanded);
    isExpandedRef.current = isExpanded;

    useEffect(() => {
        containerHeight.value = withSpring(isExpanded ? MONTH_GRID_HEIGHT : WEEK_STRIP_HEIGHT, {
            damping: 22,
            stiffness: 240,
            mass: 0.85,
        });
    }, [isExpanded, containerHeight]);

    const animatedContainerStyle = useAnimatedStyle(() => ({
        height: containerHeight.value,
    }));

    const triggerToggle = useCallback((nextExpanded: boolean) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onToggleExpanded(nextExpanded);
    }, [onToggleExpanded]);

    const panResponder = useMemo(
        () =>
            PanResponder.create({
                onMoveShouldSetPanResponder: (_, gs) =>
                    Math.abs(gs.dy) > 8 && Math.abs(gs.dy) > Math.abs(gs.dx) * 1.2,
                onMoveShouldSetPanResponderCapture: (_, gs) =>
                    Math.abs(gs.dy) > 10 && Math.abs(gs.dy) > Math.abs(gs.dx) * 1.3,
                onPanResponderGrant: () => {
                    dragStartHeightRef.current = isExpandedRef.current
                        ? MONTH_GRID_HEIGHT
                        : WEEK_STRIP_HEIGHT;
                },
                onPanResponderMove: (_, gs) => {
                    const next = Math.min(
                        MONTH_GRID_HEIGHT,
                        Math.max(WEEK_STRIP_HEIGHT, dragStartHeightRef.current + gs.dy)
                    );
                    containerHeight.value = next;
                },
                onPanResponderRelease: (_, gs) => {
                    const currentH = Math.min(
                        MONTH_GRID_HEIGHT,
                        Math.max(WEEK_STRIP_HEIGHT, dragStartHeightRef.current + gs.dy)
                    );
                    const mid = (WEEK_STRIP_HEIGHT + MONTH_GRID_HEIGHT) / 2;
                    const shouldExpand =
                        gs.vy > 0.35 || (gs.vy > -0.35 && currentH > mid);
                    containerHeight.value = withSpring(
                        shouldExpand ? MONTH_GRID_HEIGHT : WEEK_STRIP_HEIGHT,
                        { damping: 22, stiffness: 240, mass: 0.85 }
                    );
                    triggerToggle(shouldExpand);
                },
            }),
        [containerHeight, triggerToggle]
    );

    const handleWeekMomentumEnd = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
        if (SCREEN_WIDTH <= 0) return;
        const idx = Math.max(0, Math.min(weekPages.length - 1, Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH)));
        setVisibleWeekIdx(idx);
        const page = weekPages[idx];
        if (page) {
            const anchor = page[3] ?? page[0];
            onVisibleMonthChange?.(anchor);
            if (!page.some(d => fmtDateKey(d) === selectedKey)) {
                const todayInPage = page.find(d => fmtDateKey(d) === todayKey);
                onSelectDate(normalizeDay(todayInPage ?? page[0]));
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
            setVisibleWeekIdx(idx);
            const page = weekPages[idx];
            if (page) {
                onVisibleMonthChange?.(page[3] ?? page[0]);
            }
        }, 140);
    }, [SCREEN_WIDTH, weekPages, onVisibleMonthChange]);

    const handleMonthMomentumEnd = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
        if (SCREEN_WIDTH <= 0) return;
        const idx = Math.max(0, Math.min(monthPages.length - 1, Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH)));
        setVisibleMonthIdx(idx);
        const page = monthPages[idx];
        if (page) {
            onVisibleMonthChange?.(page.anchor);
        }
    }, [SCREEN_WIDTH, monthPages, onVisibleMonthChange]);

    const handleWebMonthScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
        if (Platform.OS !== 'web' || SCREEN_WIDTH <= 0) return;
        const offsetX = e.nativeEvent.contentOffset.x;
        if (webMonthTimer.current) clearTimeout(webMonthTimer.current);
        webMonthTimer.current = setTimeout(() => {
            const idx = Math.max(0, Math.min(monthPages.length - 1, Math.round(offsetX / SCREEN_WIDTH)));
            monthListRef.current?.scrollToOffset({ offset: idx * SCREEN_WIDTH, animated: true });
            setVisibleMonthIdx(idx);
            const page = monthPages[idx];
            if (page) {
                onVisibleMonthChange?.(page.anchor);
            }
        }, 140);
    }, [SCREEN_WIDTH, monthPages, onVisibleMonthChange]);

    const handleCellPress = useCallback((date: Date) => {
        Haptics.selectionAsync();
        onSelectDate(normalizeDay(date));
    }, [onSelectDate]);

    const renderWeekItem = useCallback(({ item }: { item: Date[] }) => (
        <WeekStripPage
            dates={item}
            width={SCREEN_WIDTH}
            horizontalPadding={horizontalPadding}
            selectedKey={selectedKey}
            todayKey={todayKey}
            dotsMap={weekDotsMap}
            theme={theme}
            onSelectDate={handleCellPress}
        />
    ), [SCREEN_WIDTH, horizontalPadding, selectedKey, todayKey, weekDotsMap, theme, handleCellPress]);

    const renderMonthItem = useCallback(({ item }: { item: MonthPageData }) => (
        <MonthGridPage
            page={item}
            width={SCREEN_WIDTH}
            horizontalPadding={horizontalPadding}
            selectedKey={selectedKey}
            todayKey={todayKey}
            routineItems={routineItems}
            theme={theme}
            onSelectDate={handleCellPress}
        />
    ), [SCREEN_WIDTH, horizontalPadding, selectedKey, todayKey, routineItems, theme, handleCellPress]);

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

            {/* Collapsible Week Strip / Month Grid Container */}
            <Animated.View style={[styles.animatedBody, animatedContainerStyle]}>
                {/* Week Strip (shown when collapsed) */}
                <View
                    style={[styles.pagerLayer, isExpanded && styles.hiddenLayer]}
                    pointerEvents={isExpanded ? 'none' : 'auto'}
                >
                    <FlatList
                        ref={weekListRef}
                        data={weekPages}
                        renderItem={renderWeekItem}
                        keyExtractor={(_, i) => `wk-${i}`}
                        horizontal
                        pagingEnabled={Platform.OS !== 'web'}
                        showsHorizontalScrollIndicator={false}
                        initialScrollIndex={initialWeekIdx}
                        getItemLayout={(_, idx) => ({
                            length: SCREEN_WIDTH,
                            offset: SCREEN_WIDTH * idx,
                            index: idx,
                        })}
                        initialNumToRender={3}
                        windowSize={3}
                        maxToRenderPerBatch={2}
                        onMomentumScrollEnd={handleWeekMomentumEnd}
                        {...(Platform.OS === 'web'
                            ? { onScroll: handleWebWeekScroll, scrollEventThrottle: 16 }
                            : {})}
                    />
                </View>

                {/* Month Grid (shown when expanded) */}
                <View
                    style={[styles.pagerLayer, !isExpanded && styles.hiddenLayer]}
                    pointerEvents={isExpanded ? 'auto' : 'none'}
                >
                    <FlatList
                        ref={monthListRef}
                        data={monthPages}
                        renderItem={renderMonthItem}
                        keyExtractor={(m) => `mo-${m.year}-${m.month}`}
                        horizontal
                        pagingEnabled={Platform.OS !== 'web'}
                        showsHorizontalScrollIndicator={false}
                        initialScrollIndex={initialMonthIdx}
                        getItemLayout={(_, idx) => ({
                            length: SCREEN_WIDTH,
                            offset: SCREEN_WIDTH * idx,
                            index: idx,
                        })}
                        initialNumToRender={2}
                        windowSize={3}
                        maxToRenderPerBatch={2}
                        onMomentumScrollEnd={handleMonthMomentumEnd}
                        {...(Platform.OS === 'web'
                            ? { onScroll: handleWebMonthScroll, scrollEventThrottle: 16 }
                            : {})}
                    />
                </View>
            </Animated.View>

            {/* Teams-style Drag Handle Pill */}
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
    monthPage: {
        height: MONTH_GRID_HEIGHT,
        justifyContent: 'space-between',
        paddingVertical: 2,
    },
    monthRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    monthCell: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    monthDayCircle: {
        width: 30,
        height: 30,
        borderRadius: 15,
        alignItems: 'center',
        justifyContent: 'center',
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
