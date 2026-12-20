import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    FlatList,
    LayoutChangeEvent,
    NativeScrollEvent,
    NativeSyntheticEvent,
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
import { G2View } from "../ui/G2View";

const INITIAL_RADIUS = 60;
const CHUNK_DAYS = 60;
const EDGE_LOAD_THRESHOLD = 15;
const MS_PER_DAY = 86_400_000;
const MAINTAIN_VISIBLE_CONTENT_POSITION = { minIndexForVisible: 0 };
const STAGGER_STEP_MS = 38;
const MAX_STAGGER_ITEMS = 8;
const ESTIMATED_ROW_HEIGHT = 58;
const ESTIMATED_EMPTY_HEIGHT = 48;
const SECTION_HEADER_HEIGHT = 58;
const SECTION_FOOTER_HEIGHT = 12;

const blendCache = new Map<string, string>();
function cachedBlendOpaque(fg: string, bg: string, alpha: number): string {
    const key = `${fg}|${bg}|${alpha}`;
    let res = blendCache.get(key);
    if (!res) {
        res = blendOpaque(fg, bg, alpha);
        if (blendCache.size > 256) blendCache.clear();
        blendCache.set(key, res);
    }
    return res;
}

const keyExtractor = (item: AgendaSection) => item.dateKey;

/** Binary search for the section index whose offset range contains `scrollY`. */
function findSectionIndexForOffset(offsets: number[], scrollY: number): number {
    let lo = 0;
    let hi = offsets.length - 1;
    let ans = 0;
    const target = scrollY + 2;
    while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (offsets[mid] <= target) {
            ans = mid;
            lo = mid + 1;
        } else {
            hi = mid - 1;
        }
    }
    return ans;
}

interface AgendaRowItem {
    kind: 'task' | 'empty';
    key: string;
    dateKey: string;
    item?: RoutineItem;
    indexInDay: number;
    totalInDay: number;
    startMinutes: number;
    timeLabel: string;
    duration: number;
    label: string;
    iconName: keyof typeof Ionicons.glyphMap;
}

interface AgendaSection {
    date: Date;
    dateKey: string;
    taskCount: number;
    rows: AgendaRowItem[];
}

interface AgendaThemePalette {
    todayHeaderColors: readonly [string, string, string];
    defaultHeaderBg: string;
    todayPillBg: string;
    defaultPillBg: string;
    emptyRowBg: string;
    defaultCardBorder: string;
    defaultIconBg: string;
    defaultIconBorder: string;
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

const AnimatedDayHeaderChevron = memo<{
    isCollapsed: boolean;
    initialCollapsed: boolean;
    color: string;
}>(({ isCollapsed, initialCollapsed, color }) => {
    const rotation = useSharedValue(initialCollapsed ? -90 : 0);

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
AnimatedDayHeaderChevron.displayName = 'AnimatedDayHeaderChevron';

const DayHeaderChevron = memo<{
    isCollapsed: boolean;
    isAnimating: boolean;
    isClosing: boolean;
    color: string;
}>(({ isCollapsed, isAnimating, isClosing, color }) => {
    // Fast static path during normal scrolling: zero Reanimated shared values or worklets
    if (!isAnimating) {
        return (
            <View style={isCollapsed ? styles.chevronCollapsed : undefined}>
                <Ionicons
                    name="chevron-down"
                    size={16}
                    color={color}
                    style={{ opacity: 0.65 }}
                />
            </View>
        );
    }

    return (
        <AnimatedDayHeaderChevron
            isCollapsed={isCollapsed}
            initialCollapsed={!isClosing}
            color={color}
        />
    );
});
DayHeaderChevron.displayName = 'DayHeaderChevron';

interface EventRowContentProps {
    row: AgendaRowItem;
    isToday: boolean;
    nowMinutes: number;
    theme: Theme;
    palette: AgendaThemePalette;
    onPressTask?: (item: RoutineItem) => void;
}

const AgendaEventRowContent = memo<EventRowContentProps>(({
    row,
    isToday,
    nowMinutes,
    theme,
    palette,
    onPressTask,
}) => {
    if (row.kind === 'empty' || !row.item) {
        return (
            <G2View
                style={[
                    styles.emptyRow,
                    {
                        backgroundColor: palette.emptyRowBg,
                    },
                ]}
            >
                <Ionicons
                    name="calendar-clear-outline"
                    size={13}
                    color={theme.colors.textSecondary}
                    style={{ opacity: 0.45 }}
                />
                <Text style={[styles.emptyText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.lightItalic }]}>
                    No rituals scheduled
                </Text>
            </G2View>
        );
    }

    const item = row.item;
    const color = getTaskColor(item, row.indexInDay, theme.isDarkMode);
    const isHappeningNow =
        isToday &&
        Boolean(item.time) &&
        nowMinutes >= row.startMinutes &&
        nowMinutes < row.startMinutes + row.duration;

    const rowBg = isHappeningNow
        ? theme.colors.surfaceElevated
        : theme.colors.surface;

    return (
        <Pressable
            onPress={() => {
                Haptics.selectionAsync();
                onPressTask?.(item);
            }}
            style={({ pressed }) => [
                styles.eventCard,
                {
                    backgroundColor: rowBg,
                    borderColor: theme.isDarkMode
                        ? 'transparent'
                        : isHappeningNow
                        ? `${color}66`
                        : palette.defaultCardBorder,
                    borderWidth: theme.isDarkMode ? 0 : 1,
                },
                pressed && { opacity: 0.82, transform: [{ scale: 0.99 }] },
            ]}
            accessibilityRole="button"
            accessibilityLabel={`${row.label} at ${row.timeLabel}`}
            testID={`agenda-task-${row.dateKey}-${item.id ?? row.indexInDay}`}
        >
            <View style={styles.eventCardInner}>
                <View style={styles.contentCol}>
                    <View style={styles.titleRow}>
                        <View
                            style={[
                                styles.iconPill,
                                {
                                    backgroundColor: cachedBlendOpaque(
                                        color,
                                        theme.colors.surface,
                                        theme.isDarkMode ? 0.18 : 0.12
                                    ),
                                    borderColor: theme.isDarkMode ? 'transparent' : `${color}45`,
                                    borderWidth: theme.isDarkMode ? 0 : 1,
                                },
                            ]}
                        >
                            <Ionicons name={row.iconName} size={17} color={color} />
                        </View>
                        <Text
                            style={[styles.titleText, { color: theme.colors.text, fontFamily: theme.fonts.bold }]}
                            numberOfLines={1}
                        >
                            {row.label}
                        </Text>
                    </View>
                    {isHappeningNow && (
                        <View
                            style={[
                                styles.nowPill,
                                {
                                    backgroundColor: cachedBlendOpaque(
                                        color,
                                        theme.colors.surface,
                                        theme.isDarkMode ? 0.22 : 0.14
                                    ),
                                },
                            ]}
                        >
                            <View style={[styles.nowDot, { backgroundColor: color }]} />
                            <Text style={[styles.nowPillText, { color: theme.colors.text, fontFamily: theme.fonts.bold }]}>
                                NOW
                            </Text>
                        </View>
                    )}
                </View>

                <View style={styles.timeCol}>
                    <Text style={[styles.timeText, { color: theme.colors.text, fontFamily: theme.fonts.bold }]}>
                        {row.timeLabel}
                    </Text>
                    <Text style={[styles.durationText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
                        {row.duration}m
                    </Text>
                </View>

                <Ionicons name="chevron-forward" size={16} color={theme.colors.textSecondary} style={{ opacity: 0.5 }} />
            </View>
        </Pressable>
    );
});
AgendaEventRowContent.displayName = 'AgendaEventRowContent';

const AnimatedAgendaEventRow = memo<EventRowContentProps & {
    isClosing: boolean;
    shouldStaggerEnter: boolean;
}>(({ isClosing, shouldStaggerEnter, ...contentProps }) => {
    const { row } = contentProps;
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

    return (
        <Animated.View style={staggerStyle}>
            <AgendaEventRowContent {...contentProps} />
        </Animated.View>
    );
});
AnimatedAgendaEventRow.displayName = 'AnimatedAgendaEventRow';

const AnimatedAgendaDayBody = memo<{
    rows: AgendaRowItem[];
    isToday: boolean;
    nowMinutes: number;
    isClosing: boolean;
    shouldStaggerEnter: boolean;
    theme: Theme;
    palette: AgendaThemePalette;
    onPressTask?: (item: RoutineItem) => void;
}>(({ rows, isToday, nowMinutes, isClosing, shouldStaggerEnter, theme, palette, onPressTask }) => {
    const isEmpty = rows.length === 1 && rows[0].kind === 'empty';
    const estimatedHeight = isEmpty
        ? ESTIMATED_EMPTY_HEIGHT
        : rows.length * ESTIMATED_ROW_HEIGHT;

    const [measuredHeight, setMeasuredHeight] = useState<number>(estimatedHeight);
    const [isAnimatingHeight, setIsAnimatingHeight] = useState<boolean>(
        shouldStaggerEnter || isClosing
    );

    const effectiveCount = Math.max(1, Math.min(rows.length, MAX_STAGGER_ITEMS));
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
                {rows.map((row) => (
                    <AnimatedAgendaEventRow
                        key={row.key}
                        row={row}
                        isToday={isToday}
                        nowMinutes={nowMinutes}
                        isClosing={isClosing}
                        shouldStaggerEnter={shouldStaggerEnter}
                        theme={theme}
                        palette={palette}
                        onPressTask={onPressTask}
                    />
                ))}
            </View>
        </Animated.View>
    );
});
AnimatedAgendaDayBody.displayName = 'AnimatedAgendaDayBody';

const AgendaDayBody = memo<{
    rows: AgendaRowItem[];
    isToday: boolean;
    nowMinutes: number;
    isClosing: boolean;
    shouldStaggerEnter: boolean;
    theme: Theme;
    palette: AgendaThemePalette;
    onPressTask?: (item: RoutineItem) => void;
}>(({ rows, isToday, nowMinutes, isClosing, shouldStaggerEnter, theme, palette, onPressTask }) => {
    // Fast static path during normal scrolling: zero Reanimated hooks or onLayout state updates
    if (!isClosing && !shouldStaggerEnter) {
        return (
            <View>
                {rows.map((row) => (
                    <AgendaEventRowContent
                        key={row.key}
                        row={row}
                        isToday={isToday}
                        nowMinutes={nowMinutes}
                        theme={theme}
                        palette={palette}
                        onPressTask={onPressTask}
                    />
                ))}
            </View>
        );
    }

    return (
        <AnimatedAgendaDayBody
            rows={rows}
            isToday={isToday}
            nowMinutes={nowMinutes}
            isClosing={isClosing}
            shouldStaggerEnter={shouldStaggerEnter}
            theme={theme}
            palette={palette}
            onPressTask={onPressTask}
        />
    );
});
AgendaDayBody.displayName = 'AgendaDayBody';

const AgendaSectionHeader = memo<{
    section: AgendaSection;
    isToday: boolean;
    isCollapsed: boolean;
    isAnimating: boolean;
    isClosing: boolean;
    isSticky?: boolean;
    theme: Theme;
    palette: AgendaThemePalette;
    onToggleCollapse: (dateKey: string, taskCount: number) => void;
}>(({ section, isToday, isCollapsed, isAnimating, isClosing, isSticky = false, theme, palette, onToggleCollapse }) => {
    const d = section.date;
    const pillBadgeBg = isToday ? palette.todayPillBg : palette.defaultPillBg;

    const headerInner = (
        <>
            <View style={styles.sectionHeaderLeft}>
                <G2View
                    style={[
                        styles.dayNumPill,
                        isToday
                            ? { backgroundColor: theme.colors.primary }
                            : {
                                backgroundColor: palette.defaultIconBg,
                                borderColor: palette.defaultIconBorder,
                                borderWidth: 1,
                            },
                    ]}
                >
                    <Text
                        style={[
                            styles.dayNumPillText,
                            {
                                color: isToday ? theme.colors.onPrimary : theme.colors.text,
                                fontFamily: theme.fonts.bold,
                            },
                        ]}
                    >
                        {d.getDate()}
                    </Text>
                </G2View>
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
                    <G2View style={[styles.todayBadge, { backgroundColor: pillBadgeBg }]}>
                        <Text
                            style={[
                                styles.todayBadgeText,
                                { color: theme.colors.primaryText, fontFamily: theme.fonts.bold },
                            ]}
                        >
                            TODAY
                        </Text>
                    </G2View>
                )}
            </View>
            <View style={styles.sectionHeaderRight}>
                {section.taskCount > 0 && (
                    <G2View style={[styles.countPill, { backgroundColor: pillBadgeBg }]}>
                        <Text
                            style={[
                                styles.sectionCount,
                                { color: theme.colors.textSecondary, fontFamily: theme.fonts.bold },
                            ]}
                        >
                            {section.taskCount} {section.taskCount === 1 ? 'task' : 'tasks'}
                        </Text>
                    </G2View>
                )}
                <DayHeaderChevron
                    isCollapsed={isCollapsed}
                    isAnimating={isAnimating}
                    isClosing={isClosing}
                    color={isToday ? theme.colors.primaryText : theme.colors.textSecondary}
                />
            </View>
        </>
    );

    return (
        <Pressable
            onPress={() => onToggleCollapse(section.dateKey, section.taskCount)}
            testID={isSticky ? `agenda-sticky-header-${section.dateKey}` : `agenda-day-header-${section.dateKey}`}
            accessibilityRole="button"
            accessibilityState={{ expanded: !isCollapsed }}
            accessibilityLabel={`${DAY_FULL[d.getDay()]} ${MONTH_SHORT[d.getMonth()]} ${d.getDate()}, ${section.taskCount} tasks`}
            style={({ pressed }) => [
                styles.sectionHeader,
                pressed && { opacity: 0.85 },
            ]}
        >
            {isToday ? (
                <LinearGradient
                    colors={palette.todayHeaderColors}
                    locations={theme.gradients.heroLocations}
                    start={theme.gradients.direction.start}
                    end={theme.gradients.direction.end}
                    style={styles.sectionHeaderInner}
                >
                    {headerInner}
                </LinearGradient>
            ) : (
                <View style={[styles.sectionHeaderInner, { backgroundColor: palette.defaultHeaderBg }]}>
                    {headerInner}
                </View>
            )}
        </Pressable>
    );
});
AgendaSectionHeader.displayName = 'AgendaSectionHeader';

const AgendaDayBlock = memo<{
    section: AgendaSection;
    isToday: boolean;
    isCollapsed: boolean;
    isClosing: boolean;
    shouldStaggerEnter: boolean;
    nowMinutes: number;
    theme: Theme;
    palette: AgendaThemePalette;
    onToggleCollapse: (dateKey: string, taskCount: number) => void;
    onPressTask?: (item: RoutineItem) => void;
    onDayLayout: (dateKey: string, height: number) => void;
}>(({
    section,
    isToday,
    isCollapsed,
    isClosing,
    shouldStaggerEnter,
    nowMinutes,
    theme,
    palette,
    onToggleCollapse,
    onPressTask,
    onDayLayout,
}) => {
    const handleLayout = useCallback((e: LayoutChangeEvent) => {
        onDayLayout(section.dateKey, e.nativeEvent.layout.height);
    }, [onDayLayout, section.dateKey]);

    return (
        <View onLayout={handleLayout}>
            <AgendaSectionHeader
                section={section}
                isToday={isToday}
                isCollapsed={isCollapsed || isClosing}
                isAnimating={isClosing || shouldStaggerEnter}
                isClosing={isClosing}
                theme={theme}
                palette={palette}
                onToggleCollapse={onToggleCollapse}
            />
            {!isCollapsed && (
                <AgendaDayBody
                    rows={section.rows}
                    isToday={isToday}
                    nowMinutes={nowMinutes}
                    isClosing={isClosing}
                    shouldStaggerEnter={shouldStaggerEnter}
                    theme={theme}
                    palette={palette}
                    onPressTask={onPressTask}
                />
            )}
            <View style={styles.sectionFooterSpacer} />
        </View>
    );
});
AgendaDayBlock.displayName = 'AgendaDayBlock';

function getCurrentMinutes(): number {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
}

interface RoutineIndex {
    byDow: RoutineItem[][];
    byDate: Map<string, RoutineItem[]>;
}

/** Pre-indexes routine items by day-of-week and explicit date in O(M) for fast day-section building. */
function buildRoutineIndex(routineItems: RoutineItem[]): RoutineIndex {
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

    return { byDow, byDate };
}

/** Builds a single AgendaSection at `offset` days from `baseDay` using a pre-built RoutineIndex. */
function buildAgendaSection(baseDay: Date, offset: number, routineIndex: RoutineIndex): AgendaSection {
    const d = new Date(baseDay.getFullYear(), baseDay.getMonth(), baseDay.getDate() + offset);
    const dateKey = fmtDateKey(d);
    const dowItems = routineIndex.byDow[d.getDay()];
    const dateItems = routineIndex.byDate.get(dateKey);

    const items: RoutineItem[] = [];
    if (dowItems.length > 0 || (dateItems && dateItems.length > 0)) {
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

        groupMap.forEach((group) => {
            const oneOff = group.find(i => i.date === dateKey);
            if (oneOff) {
                if (!oneOff.isSkipped) items.push(oneOff);
            } else {
                for (let i = 0; i < group.length; i++) {
                    items.push(group[i]);
                }
            }
        });

        if (items.length > 1) {
            items.sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time));
        }
    }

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
                startMinutes: timeToMinutes(item.time),
                timeLabel: fmtTime12h(item.time),
                duration: item.duration ?? 30,
                label: item.task ?? item.imageKey?.replace(/_/g, ' ') ?? 'Task',
                iconName: ICON_MAP[item.imageKey ?? ''] ?? 'ellipse-outline',
            }))
            : [
                {
                    kind: 'empty',
                    key: `${dateKey}-empty`,
                    dateKey,
                    indexInDay: 0,
                    totalInDay: 1,
                    startMinutes: 0,
                    timeLabel: '',
                    duration: 0,
                    label: '',
                    iconName: 'ellipse-outline',
                },
            ];

    return {
        date: d,
        dateKey,
        taskCount: items.length,
        rows,
    };
}

function buildAgendaRange(
    startOffset: number,
    endOffset: number,
    baseDay: Date,
    routineIndex: RoutineIndex
): AgendaSection[] {
    const count = Math.max(0, endOffset - startOffset + 1);
    const result = new Array<AgendaSection>(count);
    for (let i = 0; i < count; i++) {
        result[i] = buildAgendaSection(baseDay, startOffset + i, routineIndex);
    }
    return result;
}

function areAgendaPropsEqual(prev: AgendaViewProps, next: AgendaViewProps): boolean {
    return (
        prev.today === next.today &&
        prev.routineItems === next.routineItems &&
        prev.scrollToken === next.scrollToken &&
        prev.onScrollActiveDate === next.onScrollActiveDate &&
        prev.onPressTask === next.onPressTask &&
        prev.onCollapseHeader === next.onCollapseHeader &&
        prev.theme === next.theme
    );
}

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
    const isProgrammaticScroll = useRef(true);
    const hasUserScrolled = useRef(false);
    const programmaticTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const measuredHeightsRef = useRef<Record<string, number>>({});
    const pendingAnchorKeyRef = useRef<string | null>(fmtDateKey(selectedDate ?? today));
    const isAnimatedScrollRef = useRef(false);
    const reanchorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const anchorSettleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const selectedDateRef = useRef(selectedDate);
    selectedDateRef.current = selectedDate;

    const [nowMinutes, setNowMinutes] = useState<number>(getCurrentMinutes);
    useEffect(() => {
        const interval = setInterval(() => {
            setNowMinutes(getCurrentMinutes());
        }, 60_000);
        return () => clearInterval(interval);
    }, []);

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
    const collapsedDatesRef = useRef(collapsedDates);
    collapsedDatesRef.current = collapsedDates;
    const closingDatesRef = useRef(closingDates);
    closingDatesRef.current = closingDates;
    const collapseTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
    const expandTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

    useEffect(() => {
        const cTimers = collapseTimersRef.current;
        const eTimers = expandTimersRef.current;
        return () => {
            cTimers.forEach(t => clearTimeout(t));
            cTimers.clear();
            eTimers.forEach(t => clearTimeout(t));
            eTimers.clear();
        };
    }, []);

    const onCollapseHeaderRef = useRef(onCollapseHeader);
    onCollapseHeaderRef.current = onCollapseHeader;

    const handlePressTask = useCallback((item: RoutineItem) => {
        onCollapseHeaderRef.current?.();
        onPressTask?.(item);
    }, [onPressTask]);

    const toggleDayCollapsed = useCallback((dateKey: string, itemCount: number) => {
        Haptics.selectionAsync();
        onCollapseHeaderRef.current?.();
        const existingCollapseTimer = collapseTimersRef.current.get(dateKey);
        if (existingCollapseTimer) {
            clearTimeout(existingCollapseTimer);
            collapseTimersRef.current.delete(dateKey);
        }
        const existingExpandTimer = expandTimersRef.current.get(dateKey);
        if (existingExpandTimer) {
            clearTimeout(existingExpandTimer);
            expandTimersRef.current.delete(dateKey);
        }

        const isCurrentlyCollapsed =
            Boolean(collapsedDatesRef.current[dateKey]) || Boolean(closingDatesRef.current[dateKey]);

        const effectiveCount = Math.max(1, Math.min(itemCount || 1, MAX_STAGGER_ITEMS));
        const totalAnimMs = (effectiveCount - 1) * STAGGER_STEP_MS + 180;

        if (isCurrentlyCollapsed) {
            setClosingDates(prev => (prev[dateKey] ? { ...prev, [dateKey]: false } : prev));
            setExpandingDates(prev => ({ ...prev, [dateKey]: true }));
            setCollapsedDates(prev => ({ ...prev, [dateKey]: false }));
            const timer = setTimeout(() => {
                expandTimersRef.current.delete(dateKey);
                setExpandingDates(prev => (prev[dateKey] ? { ...prev, [dateKey]: false } : prev));
            }, totalAnimMs + 50);
            expandTimersRef.current.set(dateKey, timer);
        } else {
            setExpandingDates(prev => (prev[dateKey] ? { ...prev, [dateKey]: false } : prev));
            setClosingDates(prev => ({ ...prev, [dateKey]: true }));
            const timer = setTimeout(() => {
                collapseTimersRef.current.delete(dateKey);
                setCollapsedDates(prev => ({ ...prev, [dateKey]: true }));
                setClosingDates(prev => ({ ...prev, [dateKey]: false }));
            }, totalAnimMs);
            collapseTimersRef.current.set(dateKey, timer);
        }
    }, []);

    const baseDay = useMemo(() => normalizeDay(today), [today]);
    const routineIndex = useMemo(() => buildRoutineIndex(routineItems), [routineItems]);
    const baseDayRef = useRef(baseDay);
    baseDayRef.current = baseDay;
    const routineIndexRef = useRef(routineIndex);
    routineIndexRef.current = routineIndex;

    const rangeRef = useRef<{ minOffset: number; maxOffset: number }>({
        minOffset: -INITIAL_RADIUS,
        maxOffset: INITIAL_RADIUS,
    });
    const isExtendingRef = useRef(false);
    const pendingScrollTargetRef = useRef<{ key: string; animated: boolean } | null>(null);

    const [sections, setSections] = useState<AgendaSection[]>(() => {
        const anchor = normalizeDay(selectedDateRef.current ?? today);
        const initialOffset = Math.round((anchor.getTime() - baseDay.getTime()) / MS_PER_DAY);
        const minOffset = initialOffset - INITIAL_RADIUS;
        const maxOffset = initialOffset + INITIAL_RADIUS;
        rangeRef.current = { minOffset, maxOffset };
        return buildAgendaRange(minOffset, maxOffset, baseDay, routineIndex);
    });

    const sectionsRef = useRef(sections);
    sectionsRef.current = sections;

    // Rebuild only the currently loaded window when routineItems or today changes after mount
    const prevBuildDepsRef = useRef({ baseDay, routineIndex });
    useEffect(() => {
        if (
            prevBuildDepsRef.current.baseDay === baseDay &&
            prevBuildDepsRef.current.routineIndex === routineIndex
        ) {
            return;
        }
        prevBuildDepsRef.current = { baseDay, routineIndex };
        const { minOffset, maxOffset } = rangeRef.current;
        setSections(buildAgendaRange(minOffset, maxOffset, baseDay, routineIndex));
    }, [baseDay, routineIndex]);

    const dateIndexMap = useMemo(() => {
        const indexMap = new Map<string, number>();
        for (let i = 0; i < sections.length; i++) {
            indexMap.set(sections[i].dateKey, i);
        }
        return indexMap;
    }, [sections]);

    const extendPast = useCallback(() => {
        if (isExtendingRef.current) return;
        isExtendingRef.current = true;
        const { minOffset, maxOffset } = rangeRef.current;
        const start = minOffset - CHUNK_DAYS;
        const end = minOffset - 1;
        rangeRef.current = { minOffset: start, maxOffset };
        const pastSections = buildAgendaRange(start, end, baseDayRef.current, routineIndexRef.current);
        setSections(prev => [...pastSections, ...prev]);
    }, []);

    const extendFuture = useCallback(() => {
        if (isExtendingRef.current) return;
        isExtendingRef.current = true;
        const { minOffset, maxOffset } = rangeRef.current;
        const start = maxOffset + 1;
        const end = maxOffset + CHUNK_DAYS;
        rangeRef.current = { minOffset, maxOffset: end };
        const futureSections = buildAgendaRange(start, end, baseDayRef.current, routineIndexRef.current);
        setSections(prev => [...prev, ...futureSections]);
    }, []);

    const extendPastRef = useRef(extendPast);
    extendPastRef.current = extendPast;
    const extendFutureRef = useRef(extendFuture);
    extendFutureRef.current = extendFuture;

    // Precompute prefix-sum offsets so getItemLayout is O(1)
    const sectionLayouts = useMemo(() => {
        const lengths = new Array<number>(sections.length);
        const offsets = new Array<number>(sections.length);
        let runningOffset = 0;

        for (let i = 0; i < sections.length; i++) {
            const sec = sections[i];
            offsets[i] = runningOffset;

            let len: number;
            const measured = measuredHeightsRef.current[sec.dateKey];
            if (measured != null && measured > 0) {
                len = measured;
            } else if (collapsedDates[sec.dateKey]) {
                len = SECTION_HEADER_HEIGHT + SECTION_FOOTER_HEIGHT;
            } else {
                const isEmpty = sec.rows.length === 1 && sec.rows[0].kind === 'empty';
                const bodyH = isEmpty
                    ? ESTIMATED_EMPTY_HEIGHT + 8
                    : sec.rows.length * ESTIMATED_ROW_HEIGHT;
                len = SECTION_HEADER_HEIGHT + bodyH + SECTION_FOOTER_HEIGHT;
            }
            lengths[i] = len;
            runningOffset += len;
        }
        return { lengths, offsets };
    }, [sections, collapsedDates]);

    const getItemLayout = useCallback(
        (_data: ArrayLike<AgendaSection> | null | undefined, index: number) => ({
            length: sectionLayouts.lengths[index] ?? ESTIMATED_ROW_HEIGHT,
            offset: sectionLayouts.offsets[index] ?? 0,
            index,
        }),
        [sectionLayouts]
    );

    const initialSectionIndexRef = useRef<number | null>(null);
    if (initialSectionIndexRef.current === null) {
        const targetKey = fmtDateKey(selectedDateRef.current ?? today);
        initialSectionIndexRef.current = dateIndexMap.get(targetKey) ?? INITIAL_RADIUS;
    }
    const initialSectionIndex = initialSectionIndexRef.current;

    const palette: AgendaThemePalette = useMemo(() => ({
        todayHeaderColors: theme.gradients.header,
        defaultHeaderBg: theme.colors.surface,
        todayPillBg: theme.isDarkMode ? 'rgba(255, 255, 255, 0.12)' : theme.colors.surfaceMuted,
        defaultPillBg: theme.colors.surfaceMuted,
        emptyRowBg: theme.colors.surfaceMuted,
        defaultCardBorder: theme.colors.border,
        defaultIconBg: theme.colors.surfaceMuted,
        defaultIconBorder: theme.colors.border,
    }), [theme]);

    const scheduleReanchor = useCallback(
        (delayMs = 32) => {
            if (!pendingAnchorKeyRef.current) return;
            if (reanchorTimerRef.current) clearTimeout(reanchorTimerRef.current);
            reanchorTimerRef.current = setTimeout(() => {
                const anchorKey = pendingAnchorKeyRef.current;
                if (!anchorKey || !listRef.current) return;
                const idx = dateIndexMap.get(anchorKey);
                if (idx === undefined) return;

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
        [dateIndexMap]
    );

    const scrollToDate = useCallback(
        (target: Date, animated: boolean) => {
            const targetKey = fmtDateKey(target);
            const sectionIndex = dateIndexMap.get(targetKey);
            if (sectionIndex === undefined) {
                const targetOffset = Math.round(
                    (normalizeDay(target).getTime() - baseDay.getTime()) / MS_PER_DAY
                );
                const minOffset = targetOffset - INITIAL_RADIUS;
                const maxOffset = targetOffset + INITIAL_RADIUS;
                rangeRef.current = { minOffset, maxOffset };
                pendingScrollTargetRef.current = { key: targetKey, animated: false };
                pendingAnchorKeyRef.current = targetKey;
                isAnimatedScrollRef.current = false;
                setSections(buildAgendaRange(minOffset, maxOffset, baseDay, routineIndex));
                return;
            }
            if (!listRef.current) return;

            lastEmittedDateKeyRef.current = targetKey;
            setStickyState({ index: sectionIndex, pushUp: 0 });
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
        [dateIndexMap, baseDay, routineIndex]
    );

    useEffect(() => {
        isExtendingRef.current = false;
        const pending = pendingScrollTargetRef.current;
        if (!pending) return;
        const idx = dateIndexMap.get(pending.key);
        if (idx === undefined || !listRef.current) return;
        pendingScrollTargetRef.current = null;

        lastEmittedDateKeyRef.current = pending.key;
        setStickyState({ index: idx, pushUp: 0 });
        pendingAnchorKeyRef.current = pending.key;
        isAnimatedScrollRef.current = pending.animated;
        if (anchorSettleTimerRef.current) clearTimeout(anchorSettleTimerRef.current);
        anchorSettleTimerRef.current = setTimeout(() => {
            pendingAnchorKeyRef.current = null;
            isAnimatedScrollRef.current = false;
        }, pending.animated ? 900 : 600);

        isProgrammaticScroll.current = true;
        if (programmaticTimer.current) clearTimeout(programmaticTimer.current);
        programmaticTimer.current = setTimeout(() => {
            isProgrammaticScroll.current = false;
        }, 500);

        try {
            listRef.current.scrollToIndex({
                index: idx,
                viewPosition: 0,
                animated: pending.animated,
            });
        } catch {
            // Ignore if list not yet measured
        }
    }, [sections, dateIndexMap]);

    const prevScrollToken = useRef(scrollToken);
    useEffect(() => {
        if (prevScrollToken.current === scrollToken) return;
        prevScrollToken.current = scrollToken;
        const target = selectedDateRef.current ?? today;
        const targetKey = fmtDateKey(target);
        setCollapsedDates(prev => (prev[targetKey] ? { ...prev, [targetKey]: false } : prev));
        scrollToDate(target, true);
    }, [scrollToken, today, scrollToDate]);

    const prevRoutineCount = useRef(routineItems.length);
    useEffect(() => {
        const prevCount = prevRoutineCount.current;
        prevRoutineCount.current = routineItems.length;
        if (prevCount === 0 && routineItems.length > 0 && !hasUserScrolled.current) {
            const target = selectedDateRef.current ?? today;
            const t = setTimeout(() => scrollToDate(target, false), 0);
            return () => clearTimeout(t);
        }
    }, [routineItems.length, today, scrollToDate]);

    useEffect(() => {
        return () => {
            if (programmaticTimer.current) clearTimeout(programmaticTimer.current);
            if (reanchorTimerRef.current) clearTimeout(reanchorTimerRef.current);
            if (anchorSettleTimerRef.current) clearTimeout(anchorSettleTimerRef.current);
        };
    }, []);

    const [stickyState, setStickyState] = useState<{ index: number; pushUp: number } | null>(null);
    const lastEmittedDateKeyRef = useRef<string>(fmtDateKey(selectedDateRef.current ?? today));
    const sectionOffsetsRef = useRef<number[]>(sectionLayouts.offsets);
    sectionOffsetsRef.current = sectionLayouts.offsets;

    const handleScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
        const scrollY = e.nativeEvent.contentOffset.y;
        const offsets = sectionOffsetsRef.current;
        const list = sectionsRef.current;
        if (offsets.length === 0 || list.length === 0) return;

        if (scrollY < (offsets[0] ?? 0) - 1) {
            setStickyState(prev => (prev === null ? prev : null));
            return;
        }

        const idx = findSectionIndexForOffset(offsets, scrollY);
        const sec = list[idx];
        if (!sec) return;

        const nextOffset = offsets[idx + 1];
        const pushUp =
            nextOffset != null && nextOffset - scrollY < SECTION_HEADER_HEIGHT
                ? Math.min(0, nextOffset - scrollY - SECTION_HEADER_HEIGHT)
                : 0;

        setStickyState(prev => {
            if (prev && prev.index === idx && Math.abs(prev.pushUp - pushUp) < 1) {
                return prev;
            }
            return { index: idx, pushUp };
        });

        if (!isProgrammaticScroll.current) {
            onCollapseHeaderRef.current?.();
            if (sec.dateKey !== lastEmittedDateKeyRef.current) {
                lastEmittedDateKeyRef.current = sec.dateKey;
                onScrollActiveDateRef.current(sec.date);
            }
        }
    }, []);

    const viewabilityConfig = useRef({
        itemVisiblePercentThreshold: 15,
        minimumViewTime: 60,
    }).current;

    const onScrollActiveDateRef = useRef(onScrollActiveDate);
    onScrollActiveDateRef.current = onScrollActiveDate;

    const handleViewableItemsChanged = useRef(
        ({ viewableItems }: { viewableItems: { item?: AgendaSection; index?: number | null }[] }) => {
            if (!hasUserScrolled.current || isProgrammaticScroll.current || viewableItems.length === 0) return;

            let firstIndex = Infinity;
            let lastIndex = -1;
            for (let i = 0; i < viewableItems.length; i++) {
                const idx = viewableItems[i].index;
                if (idx != null) {
                    if (idx < firstIndex) firstIndex = idx;
                    if (idx > lastIndex) lastIndex = idx;
                }
            }

            const activeItem = viewableItems[0]?.item;
            if (activeItem?.date && activeItem.dateKey !== lastEmittedDateKeyRef.current) {
                lastEmittedDateKeyRef.current = activeItem.dateKey;
                onScrollActiveDateRef.current(activeItem.date);
            }

            if (firstIndex <= EDGE_LOAD_THRESHOLD) {
                extendPastRef.current();
            } else if (lastIndex >= sectionsRef.current.length - EDGE_LOAD_THRESHOLD) {
                extendFutureRef.current();
            }
        }
    ).current;

    const handleDayLayout = useCallback((dateKey: string, h: number) => {
        if (h > 0 && Math.abs((measuredHeightsRef.current[dateKey] ?? 0) - h) > 0.5) {
            measuredHeightsRef.current[dateKey] = h;
            if (pendingAnchorKeyRef.current) {
                scheduleReanchor(isAnimatedScrollRef.current ? 450 : 32);
            }
        }
    }, [scheduleReanchor]);

    const renderDayBlock = useCallback(
        ({ item: section }: { item: AgendaSection }) => {
            const isToday = section.dateKey === todayKey;
            return (
                <AgendaDayBlock
                    section={section}
                    isToday={isToday}
                    isCollapsed={Boolean(collapsedDates[section.dateKey])}
                    isClosing={Boolean(closingDates[section.dateKey])}
                    shouldStaggerEnter={Boolean(expandingDates[section.dateKey])}
                    nowMinutes={isToday ? nowMinutes : -1}
                    theme={theme}
                    palette={palette}
                    onToggleCollapse={toggleDayCollapsed}
                    onPressTask={handlePressTask}
                    onDayLayout={handleDayLayout}
                />
            );
        },
        [
            todayKey,
            collapsedDates,
            closingDates,
            expandingDates,
            nowMinutes,
            theme,
            palette,
            toggleDayCollapsed,
            handlePressTask,
            handleDayLayout,
        ]
    );

    const handleScrollBeginDrag = useCallback(() => {
        hasUserScrolled.current = true;
        isProgrammaticScroll.current = false;
        if (programmaticTimer.current) clearTimeout(programmaticTimer.current);
        pendingAnchorKeyRef.current = null;
        isAnimatedScrollRef.current = false;
        if (reanchorTimerRef.current) clearTimeout(reanchorTimerRef.current);
        if (anchorSettleTimerRef.current) clearTimeout(anchorSettleTimerRef.current);
        onCollapseHeaderRef.current?.();
    }, []);

    const handleScrollToIndexFailed = useCallback((info: { index: number }) => {
        setTimeout(() => {
            listRef.current?.scrollToIndex({
                index: Math.min(info.index, sectionsRef.current.length - 1),
                viewPosition: 0,
                animated: false,
            });
        }, 80);
    }, []);

    const stickySection = stickyState ? sections[stickyState.index] : undefined;
    const isStickyToday = stickySection ? stickySection.dateKey === todayKey : false;

    return (
        <View style={styles.container}>
            <FlatList
                ref={listRef}
                data={sections}
                keyExtractor={keyExtractor}
                renderItem={renderDayBlock}
                getItemLayout={getItemLayout}
                initialScrollIndex={initialSectionIndex}
                maintainVisibleContentPosition={MAINTAIN_VISIBLE_CONTENT_POSITION}
                onEndReached={extendFuture}
                onEndReachedThreshold={0.5}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.listContent}
                viewabilityConfig={viewabilityConfig}
                onViewableItemsChanged={handleViewableItemsChanged}
                onScroll={handleScroll}
                scrollEventThrottle={16}
                onScrollBeginDrag={handleScrollBeginDrag}
                onScrollToIndexFailed={handleScrollToIndexFailed}
                initialNumToRender={5}
                maxToRenderPerBatch={3}
                updateCellsBatchingPeriod={30}
                windowSize={5}
                removeClippedSubviews={Platform.OS === 'android'}
                testID="agenda-section-list"
            />
            {stickySection && (
                <View
                    style={[
                        styles.stickyHeaderContainer,
                        stickyState && stickyState.pushUp !== 0
                            ? { transform: [{ translateY: stickyState.pushUp }] }
                            : undefined,
                    ]}
                    pointerEvents="box-none"
                >
                    <AgendaSectionHeader
                        section={stickySection}
                        isToday={isStickyToday}
                        isCollapsed={Boolean(collapsedDates[stickySection.dateKey])}
                        isAnimating={Boolean(closingDates[stickySection.dateKey] || expandingDates[stickySection.dateKey])}
                        isClosing={Boolean(closingDates[stickySection.dateKey])}
                        isSticky
                        theme={theme}
                        palette={palette}
                        onToggleCollapse={toggleDayCollapsed}
                    />
                </View>
            )}
        </View>
    );
}, areAgendaPropsEqual);
AgendaView.displayName = 'AgendaView';

const styles = StyleSheet.create({
    container: {
        flex: 1,
        overflow: 'hidden',
    },
    stickyHeaderContainer: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 10,
    },
    listContent: {
        paddingBottom: 120,
    },
    sectionHeader: {
        marginBottom: 6,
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
        borderCurve: "continuous",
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
        borderCurve: "continuous",
    },
    todayBadgeText: {
        fontSize: 10,
        letterSpacing: 0.5,
    },
    countPill: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 10,
        borderCurve: "continuous",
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
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 12,
        borderCurve: "continuous",
    },
    emptyText: {
        fontSize: 12.5,
        opacity: 0.65,
    },
    chevronCollapsed: {
        transform: [{ rotate: '-90deg' }],
    },
    eventCard: {
        marginHorizontal: 16,
        marginVertical: 4,
        borderRadius: 999,
        overflow: 'hidden',
        ...Platform.select({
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
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 7,
        paddingVertical: 2.5,
        borderRadius: 999,
    },
    nowDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
    },
    nowPillText: {
        fontSize: 9.5,
        letterSpacing: 0.4,
    },
});
