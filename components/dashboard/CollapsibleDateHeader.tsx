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
    buildMonthGrid,
    fmtDateKey,
    getTaskColor,
    getWeekDates,
    normalizeDay,
} from './calendarUtils';

export const WEEK_STRIP_HEIGHT = 54;
export const MONTH_GRID_HEIGHT = 276;
const RANGE_WEEKS = 260;
const RANGE_MONTHS = 60;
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
const monthKeyExtractor = (m: MonthPageData) => `mo-${m.year}-${m.month}`;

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
    getDotsForDate,
    theme,
    onSelectDate,
}) => (
    <View style={[styles.weekPage, { width, paddingHorizontal: horizontalPadding }]}>
        {dates.map((cell) => {
            const isSelected = cell.key === selectedKey;
            const isToday = cell.key === todayKey;
            const dots = getDotsForDate(cell.key, cell.dow);

            return (
                <Pressable
                    key={cell.key}
                    onPress={() => onSelectDate(cell.date)}
                    style={styles.dayCell}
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

/* ───────────────────────────── MonthGridPage ──────────────────────────── */

interface MonthPageData {
    year: number;
    month: number;
    anchor: Date;
    weeks: (DayCellData | null)[][];
}

interface MonthGridPageProps {
    page: MonthPageData;
    width: number;
    horizontalPadding: number;
    selectedKey: string;
    todayKey: string;
    getDotsForDate: (dateKey: string, dow: number) => string[];
    theme: Theme;
    onSelectDate: (date: Date) => void;
}

const MonthGridPage = memo<MonthGridPageProps>(({
    page,
    width,
    horizontalPadding,
    selectedKey,
    todayKey,
    getDotsForDate,
    theme,
    onSelectDate,
}) => (
    <View style={[styles.monthPage, { width, paddingHorizontal: horizontalPadding }]}>
        {page.weeks.map((week, wIdx) => (
            <View key={wIdx} style={styles.monthRow}>
                {week.map((cell, cIdx) => {
                    if (!cell) {
                        return <View key={cIdx} style={styles.monthCell} />;
                    }
                    const isSelected = cell.key === selectedKey;
                    const isToday = cell.key === todayKey;
                    const dots = getDotsForDate(cell.key, cell.dow);

                    return (
                        <Pressable
                            key={cell.key}
                            onPress={() => onSelectDate(cell.date)}
                            style={styles.monthCell}
                            accessibilityRole="button"
                            accessibilityLabel={cell.label}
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
        ))}
    </View>
));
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

    // Build month pages with precomputed cell metadata & O(1) year-month->month lookup
    const { monthPages, initialMonthIdx, yearMonthToIdx } = useMemo(() => {
        const list: MonthPageData[] = [];
        const ymMap = new Map<string, number>();
        let todayIdx = 0;
        const baseYear = today.getFullYear();
        const baseMonth = today.getMonth();
        for (let i = -RANGE_MONTHS; i <= RANGE_MONTHS; i++) {
            const d = new Date(baseYear, baseMonth + i, 1);
            const y = d.getFullYear();
            const m = d.getMonth();
            const rawWeeks = buildMonthGrid(y, m);
            const weeks: (DayCellData | null)[][] = rawWeeks.map((week) =>
                week.map((cellDate, cIdx) => {
                    if (!cellDate) return null;
                    return {
                        date: cellDate,
                        key: fmtDateKey(cellDate),
                        dayNum: cellDate.getDate(),
                        dow: cellDate.getDay(),
                        isWeekend: cIdx === 0 || cIdx === 6,
                        label: cellDate.toDateString(),
                    };
                })
            );
            const pageIdx = list.length;
            ymMap.set(`${y}-${m}`, pageIdx);
            list.push({ year: y, month: m, anchor: d, weeks });
            if (i === 0) todayIdx = pageIdx;
        }
        return { monthPages: list, initialMonthIdx: todayIdx, yearMonthToIdx: ymMap };
    }, [today]);

    const visibleWeekIdxRef = useRef(initialWeekIdx);
    const visibleMonthIdxRef = useRef(initialMonthIdx);
    const weekListRef = useRef<FlatList<DayCellData[]>>(null);
    const monthListRef = useRef<FlatList<MonthPageData>>(null);
    const webWeekTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const webMonthTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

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

    // Sync week strip & month grid when selectedDate changes externally (O(1) lookups)
    useEffect(() => {
        const targetWeek = dateToWeekIdx.get(selectedKey);
        if (targetWeek !== undefined && targetWeek !== visibleWeekIdxRef.current) {
            visibleWeekIdxRef.current = targetWeek;
            weekListRef.current?.scrollToOffset({
                offset: targetWeek * SCREEN_WIDTH,
                animated: true,
            });
        }

        const targetMonth = yearMonthToIdx.get(`${activeDate.getFullYear()}-${activeDate.getMonth()}`);
        if (targetMonth !== undefined && targetMonth !== visibleMonthIdxRef.current) {
            visibleMonthIdxRef.current = targetMonth;
            monthListRef.current?.scrollToOffset({
                offset: targetMonth * SCREEN_WIDTH,
                animated: false,
            });
        }
    }, [activeDate, selectedKey, SCREEN_WIDTH, dateToWeekIdx, yearMonthToIdx]);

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
        visibleWeekIdxRef.current = idx;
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
            const page = weekPages[idx];
            if (page) {
                onVisibleMonthChange?.(page[3]?.date ?? page[0].date);
            }
        }, 140);
    }, [SCREEN_WIDTH, weekPages, onVisibleMonthChange]);

    const handleMonthMomentumEnd = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
        if (SCREEN_WIDTH <= 0) return;
        const idx = Math.max(0, Math.min(monthPages.length - 1, Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH)));
        visibleMonthIdxRef.current = idx;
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
            visibleMonthIdxRef.current = idx;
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

    const getPageItemLayout = useCallback((_: unknown, idx: number) => ({
        length: SCREEN_WIDTH,
        offset: SCREEN_WIDTH * idx,
        index: idx,
    }), [SCREEN_WIDTH]);

    // Keep MonthGridPage insulated from selectedKey churn during agenda scroll while collapsed
    const monthSelectedKey = isExpanded ? selectedKey : '';

    const renderWeekItem = useCallback(({ item }: { item: DayCellData[] }) => (
        <WeekStripPage
            dates={item}
            width={SCREEN_WIDTH}
            horizontalPadding={horizontalPadding}
            selectedKey={selectedKey}
            todayKey={todayKey}
            getDotsForDate={getDotsForDate}
            theme={theme}
            onSelectDate={handleCellPress}
        />
    ), [SCREEN_WIDTH, horizontalPadding, selectedKey, todayKey, getDotsForDate, theme, handleCellPress]);

    const renderMonthItem = useCallback(({ item }: { item: MonthPageData }) => (
        <MonthGridPage
            page={item}
            width={SCREEN_WIDTH}
            horizontalPadding={horizontalPadding}
            selectedKey={monthSelectedKey}
            todayKey={todayKey}
            getDotsForDate={getDotsForDate}
            theme={theme}
            onSelectDate={handleCellPress}
        />
    ), [SCREEN_WIDTH, horizontalPadding, monthSelectedKey, todayKey, getDotsForDate, theme, handleCellPress]);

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
                        keyExtractor={monthKeyExtractor}
                        horizontal
                        pagingEnabled={Platform.OS !== 'web'}
                        showsHorizontalScrollIndicator={false}
                        initialScrollIndex={initialMonthIdx}
                        getItemLayout={getPageItemLayout}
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
