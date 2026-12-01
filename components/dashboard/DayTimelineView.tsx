import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    Animated,
    FlatList,
    NativeScrollEvent,
    NativeSyntheticEvent,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
} from 'react-native';
import { CATEGORY_COLORS, getCategoryColor } from '../../constants/categoryColors';
import AnimatedReanimated, { FadeIn } from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';
import { Theme } from '../../styles/shared';
import * as Haptics from '../../utils/haptics';
import { getRoutineItemsForDate, ICON_MAP, isWakeupOrSleep, RoutineItem, timeToMinutes } from '../../utils/utils';
import { AgendaView } from './AgendaView';
import { CollapsibleDateHeader } from './CollapsibleDateHeader';

/* ─────────────────────────────── Config ─────────────────────────────── */

/** Width reserved for the time-label column on the left and symmetric right margin */
const TIME_AXIS_WIDTH = 26;

/** Circle sizes — well-proportioned for 7-day week timeline */
const CIRCLE_SEL = 28;
const CIRCLE_OTHER = 22;

export const TASK_COLORS: Record<string, string> = CATEGORY_COLORS;

/* ─────────────────────────────── Helpers ────────────────────────────── */

const formatDateKey = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;


const getWeekStart = (date: Date): Date => {
    const d = new Date(date);
    d.setDate(d.getDate() - d.getDay());
    d.setHours(0, 0, 0, 0);
    return d;
};

const getWeekDates = (date: Date): Date[] => {
    const sunday = getWeekStart(date);
    return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(sunday);
        d.setDate(sunday.getDate() + i);
        return d;
    });
};

/** Default task duration in minutes when item.duration is absent */
const DEFAULT_DURATION = 30;

export const getTimelineMinute = (timeStr: string, startHour: number) => {
    let m = timeToMinutes(timeStr);
    if (m < startHour * 60) m += 24 * 60;
    return m - (startHour * 60);
};

/* ─────────────────────────────── Icon map ───────────────────────────── */



/* ─────────────────────────────── Props ──────────────────────────────── */

interface DayTimelineViewProps {
    selectedDate: Date | null;
    onSelectDate: (date: Date | null) => void;
    routineItems: RoutineItem[];
    listAnim?: Animated.Value;
    isTaskModalOpen?: boolean;
    onPressTask?: (item: RoutineItem) => void;
}

/* ───────────────────────────── TimeAxisItem ─────────────────────────── */

const TimeAxisItem = memo<{
    num: string;
    ampm: string;
    topY: number;
    theme: Theme;
}>(({ num, ampm, topY, theme }) => (
    <View
        style={{
            position: 'absolute',
            top: topY - 7,
            left: 0,
            width: TIME_AXIS_WIDTH,
            flexDirection: 'row',
            justifyContent: 'center',
            alignItems: 'baseline',
        }}
    >
        <Text style={{ fontSize: 9, fontFamily: theme.fonts.bold, color: theme.colors.textSecondary, opacity: 0.55 }}>
            {num}
        </Text>
        <Text style={{ fontSize: 5.5, fontFamily: theme.fonts.bold, color: theme.colors.textSecondary, opacity: 0.45, marginLeft: 0.5 }}>
            {ampm}
        </Text>
    </View>
));
TimeAxisItem.displayName = "TimeAxisItem";

/* ───────────────────────────── TimelineColumn ─────────────────────────── */

type ElementEntry =
    | { type: 'wakeup_sleep'; item: RoutineItem; top: number; bottom: number; height: number }
    | { type: 'single'; item: RoutineItem; top: number; bottom: number; height: number }
    | {
        type: 'chain';
        items: RoutineItem[];
        top: number;
        bottom: number;
        pillHeight: number;
        stepY: number;
        overlap: number;
    };

interface TimelineColumnProps {
    isSelected: boolean;
    colItems: RoutineItem[];
    circleSize: number;
    dynamicBodyHeight: number;
    cumY: number[];
    totalMinutes: number;
    startHour: number;
    theme: Theme;
    isDarkMode: boolean;
    styles: ReturnType<typeof getStyles>;
    onPressTask?: (item: RoutineItem) => void;
}

const TimelineColumn = memo<TimelineColumnProps>(({
    isSelected,
    colItems,
    circleSize,
    dynamicBodyHeight,
    cumY,
    totalMinutes,
    startHour,
    theme,
    isDarkMode,
    styles,
    onPressTask,
}) => {
    const { elements, spineSegments } = useMemo(() => {
        const getCumY = (m: number) => {
            if (m <= 0) return cumY[0];
            if (m >= totalMinutes) return cumY[totalMinutes];
            return cumY[Math.floor(m)] || 0;
        };

        const rawElements: ElementEntry[] = [];
        const chainableItems: RoutineItem[] = [];

        colItems.forEach(item => {
            const start = getTimelineMinute(item.time, startHour);
            const topY = getCumY(start);

            if (isWakeupOrSleep(item)) {
                rawElements.push({
                    type: 'wakeup_sleep',
                    item,
                    top: topY,
                    bottom: topY + circleSize,
                    height: circleSize,
                });
            } else {
                chainableItems.push(item);
            }
        });

        type Cluster = { items: RoutineItem[]; startMin: number; endMin: number };
        const clusters: Cluster[] = [];

        chainableItems.forEach(item => {
            const start = getTimelineMinute(item.time, startHour);
            const dur = item.duration ?? DEFAULT_DURATION;
            const end = start + dur;

            if (clusters.length === 0) {
                clusters.push({ items: [item], startMin: start, endMin: end });
            } else {
                const last = clusters[clusters.length - 1];
                if (start < last.endMin) {
                    last.items.push(item);
                    last.endMin = Math.max(last.endMin, end);
                } else {
                    clusters.push({ items: [item], startMin: start, endMin: end });
                }
            }
        });

        clusters.forEach(cluster => {
            if (cluster.items.length === 1) {
                const item = cluster.items[0];
                const start = getTimelineMinute(item.time, startHour);
                const dur = item.duration ?? DEFAULT_DURATION;
                const topY = getCumY(start);
                const rawH = getCumY(start + dur) - topY;
                const pillHeight = Math.max(circleSize, Math.min(circleSize * 2.2, rawH));
                rawElements.push({
                    type: 'single',
                    item,
                    top: topY,
                    bottom: topY + pillHeight,
                    height: pillHeight,
                });
            } else {
                const N = cluster.items.length;
                const topY0 = getCumY(cluster.startMin);
                const endY0 = getCumY(cluster.endMin);
                const totalSlotH = Math.max(circleSize * 1.8 * N, endY0 - topY0);
                const overlap = circleSize >= 40 ? 12 : 8;
                const pillHeight = Math.max(
                    circleSize * 1.6,
                    Math.min(circleSize * 2.2, (totalSlotH + (N - 1) * overlap) / N)
                );
                const stepY = pillHeight - overlap;
                const totalChainH = (N - 1) * stepY + pillHeight;

                rawElements.push({
                    type: 'chain',
                    items: cluster.items,
                    top: topY0,
                    bottom: topY0 + totalChainH,
                    pillHeight,
                    stepY,
                    overlap,
                });
            }
        });

        rawElements.sort((a, b) => a.top - b.top);

        let currentBottom = -1;
        const elementsList = rawElements.map(el => {
            let { top, bottom } = el;
            if (top < currentBottom + 6) {
                const shift = currentBottom + 6 - top;
                top += shift;
                bottom += shift;
            }
            currentBottom = bottom;
            return { ...el, top, bottom };
        });

        const spineList: { key: string; top: number; height: number }[] = [];
        if (elementsList.length >= 2) {
            for (let k = 0; k < elementsList.length - 1; k++) {
                const segTop = elementsList[k].bottom;
                const segHeight = elementsList[k + 1].top - segTop;
                if (segHeight > 0) {
                    spineList.push({
                        key: `spine-seg-${k}`,
                        top: segTop,
                        height: segHeight,
                    });
                }
            }
        }

        return { elements: elementsList, spineSegments: spineList };
    }, [colItems, circleSize, cumY, totalMinutes, startHour]);

    const primaryColor = theme.colors.primary;
    const spineColor = isSelected ? primaryColor : theme.colors.border;

    return (
        <View
            style={[
                styles.column,
                {
                    flex: 1,
                    opacity: isSelected ? 1 : 0.45,
                    height: dynamicBodyHeight,
                    borderLeftWidth: StyleSheet.hairlineWidth,
                    borderLeftColor: `${theme.colors.text}18`,
                    backgroundColor: isSelected ? `${primaryColor}08` : 'transparent',
                },
            ]}
        >
            {/* Segmented spine lines */}
            {spineSegments.map(seg => (
                <View
                    key={seg.key}
                    style={{
                        position: 'absolute',
                        top: seg.top,
                        height: seg.height,
                        left: 0,
                        right: 0,
                        alignItems: 'center',
                        pointerEvents: 'none',
                    }}
                >
                    <View
                        style={{
                            width: isSelected ? 2 : 1.5,
                            height: '100%',
                            backgroundColor: spineColor,
                            borderRadius: 1,
                        }}
                    />
                </View>
            ))}

            {/* Visual elements */}
            {elements.map((el, elIdx) => {
                if (el.type === 'wakeup_sleep') {
                    const { item, top } = el;
                    const iconSize = Math.round(circleSize * 0.46);

                    return (
                        <View
                            key={`ws-${item.id}`}
                            style={{
                                position: 'absolute',
                                top,
                                left: 0,
                                right: 0,
                                alignItems: 'center',
                                zIndex: 10,
                            }}
                        >
                            <Pressable
                                onPress={() => {
                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                    onPressTask?.(item);
                                }}
                                style={({ pressed }) => [
                                    {
                                        width: circleSize,
                                        height: circleSize,
                                        borderRadius: circleSize / 2,
                                        backgroundColor: isSelected ? primaryColor : theme.colors.surfaceMuted,
                                        borderWidth: isSelected ? 1.5 : 1,
                                        borderColor: isSelected ? `${primaryColor}CC` : 'transparent',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                    },
                                    pressed && { opacity: 0.82, transform: [{ scale: 0.94 }] },
                                    isSelected && Platform.select({
                                        ios: {
                                            shadowColor: primaryColor,
                                            shadowOffset: { width: 0, height: 3 },
                                            shadowOpacity: 0.4,
                                            shadowRadius: 6,
                                        },
                                        android: { elevation: 0 },
                                    }),
                                ]}
                            >
                                <Ionicons
                                    name={ICON_MAP[item.imageKey ?? ''] ?? 'alarm-outline'}
                                    size={iconSize}
                                    color={isSelected ? '#FFFFFF' : primaryColor}
                                />
                            </Pressable>
                        </View>
                    );
                }

                if (el.type === 'single') {
                    const { item, top, height } = el;
                    const iconSize = Math.round(circleSize * 0.46);

                    return (
                        <View
                            key={`single-${item.id}`}
                            style={{
                                position: 'absolute',
                                top,
                                left: 0,
                                right: 0,
                                alignItems: 'center',
                                zIndex: 10,
                            }}
                        >
                            <Pressable
                                onPress={() => {
                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                    onPressTask?.(item);
                                }}
                                style={({ pressed }) => [
                                    {
                                        width: circleSize,
                                        height,
                                        borderRadius: circleSize / 2,
                                        backgroundColor: getCategoryColor(item.imageKey, isDarkMode) ?? theme.colors.border,
                                        borderWidth: 1.5,
                                        borderColor: theme.colors.background,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        overflow: 'hidden',
                                    },
                                    pressed && { opacity: 0.82, transform: [{ scale: 0.94 }] },
                                    Platform.select({
                                        ios: {
                                            shadowColor: '#000000',
                                            shadowOffset: { width: 0, height: 2 },
                                            shadowOpacity: isDarkMode ? 0.35 : 0.15,
                                            shadowRadius: 4,
                                        },
                                        android: { elevation: 0 },
                                    }),
                                ]}
                            >
                                <Ionicons
                                    name={ICON_MAP[item.imageKey ?? ''] ?? 'ellipse-outline'}
                                    size={iconSize}
                                    color="#FFFFFF"
                                />
                            </Pressable>
                        </View>
                    );
                }

                if (el.type === 'chain') {
                    const { items: chainItems, top, pillHeight, stepY } = el;
                    const iconSize = Math.round(circleSize * 0.44);

                    return (
                        <React.Fragment key={`chain-${elIdx}-${chainItems[0]?.id}`}>
                            {chainItems.map((item, cIdx) => {
                                const pillTop = top + cIdx * stepY;
                                const pillBg = getCategoryColor(item.imageKey, isDarkMode) ?? theme.colors.border;
                                const iconColor = '#FFFFFF';

                                return (
                                    <View
                                        key={`chain-item-${item.id}-${cIdx}`}
                                        style={{
                                            position: 'absolute',
                                            top: pillTop,
                                            left: 0,
                                            right: 0,
                                            alignItems: 'center',
                                            zIndex: 10 + cIdx,
                                        }}
                                    >
                                        <Pressable
                                            onPress={() => {
                                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                                onPressTask?.(item);
                                            }}
                                            style={({ pressed }) => [
                                                {
                                                    width: circleSize,
                                                    height: pillHeight,
                                                    borderRadius: circleSize / 2,
                                                    backgroundColor: pillBg,
                                                    borderWidth: 1.5,
                                                    borderColor: theme.colors.background,
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    overflow: 'hidden',
                                                },
                                                pressed && { opacity: 0.82, transform: [{ scale: 0.94 }] },
                                                Platform.select({
                                                    ios: {
                                                        shadowColor: '#000000',
                                                        shadowOffset: { width: 0, height: 2 },
                                                        shadowOpacity: isDarkMode ? 0.35 : 0.15,
                                                        shadowRadius: 4,
                                                    },
                                                    android: { elevation: 0 },
                                                }),
                                            ]}
                                        >
                                            <Ionicons
                                                name={ICON_MAP[item.imageKey ?? ''] ?? 'ellipse-outline'}
                                                size={iconSize}
                                                color={iconColor}
                                            />
                                        </Pressable>
                                    </View>
                                );
                            })}
                        </React.Fragment>
                    );
                }

                return null;
            })}
        </View>
    );
});
TimelineColumn.displayName = "TimelineColumn";

/* ───────────────────────────── TimelinePage ─────────────────────────── */

const TimelinePage = memo<{
    pageDates: Date[];
    allRoutines: RoutineItem[];
    selectedKey: string;
    todayKey: string;
    circleSel: number;
    circleOther: number;
    screenWidth: number;
    theme: Theme;
    isDarkMode: boolean;
    styles: ReturnType<typeof getStyles>;
    startHour: number;
    totalMinutes: number;
    timeLabels: { hour: number; num: string; ampm: string }[];
    nowTimelineMinute: number;
    onPressTask?: (item: RoutineItem) => void;
    listAnim?: Animated.Value;
}>(({
    pageDates, allRoutines, selectedKey, todayKey,
    circleSel, circleOther, screenWidth, theme, isDarkMode, styles,
    startHour, totalMinutes, timeLabels, nowTimelineMinute, onPressTask, listAnim
}) => {
    const verticalScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
    const hasAutoScrolledNow = useRef(false);

    const timelineOpacity = useMemo(() => {
        if (!listAnim) return new Animated.Value(1);
        return listAnim.interpolate({
            inputRange: [0, 0.4, 0.85, 1],
            outputRange: [1, 0.7, 0, 0],
            extrapolate: 'clamp',
        });
    }, [listAnim]);

    const { cumY, dynamicBodyHeight, timeAxisPositions } = useMemo(() => {
        // Occupied-minute map (union across all visible days)
        const isOccupied = new Array(totalMinutes).fill(false);

        // Per-column max tasks per hour — only expand when a SINGLE column
        // genuinely has ≥2 tasks in the same hour
        const TOTAL_HOURS = totalMinutes / 60;
        const maxTasksPerHour = new Array(TOTAL_HOURS).fill(0);

        pageDates.forEach(date => {
            const items = getRoutineItemsForDate(allRoutines, date);

            // Per-column hour counter (reset for every column)
            const colTasksPerHour = new Array(TOTAL_HOURS).fill(0);

            items.forEach(item => {
                const itemStart = getTimelineMinute(item.time, startHour);
                const duration = item.duration ?? DEFAULT_DURATION;
                const itemEnd = itemStart + duration;

                for (let m = itemStart; m < itemEnd; m++) {
                    if (m >= 0 && m < totalMinutes) isOccupied[m] = true;
                }

                // Which hour slots does this task touch?
                const startHourIdx = Math.floor(itemStart / 60);
                const endHourIdx = Math.floor((itemEnd - 1) / 60);
                for (let h = startHourIdx; h <= endHourIdx; h++) {
                    if (h >= 0 && h < TOTAL_HOURS) colTasksPerHour[h]++;
                }
            });

            // Take the max across all columns
            for (let h = 0; h < TOTAL_HOURS; h++) {
                maxTasksPerHour[h] = Math.max(maxTasksPerHour[h], colTasksPerHour[h]);
            }
        });

        // ── First pass: build cumulative Y with expanded/compact rates ──
        const TOP_TIMELINE_PAD = 16;
        const cY = new Array(totalMinutes + 1).fill(0);
        let currentY = TOP_TIMELINE_PAD;
        const expandedMult = 0.9;
        const compactMult = 0.35;

        for (let i = 0; i < totalMinutes; i++) {
            cY[i] = currentY;

            const hourIdx = Math.floor(i / 60);
            const busyHour = (maxTasksPerHour[hourIdx] ?? 0) >= 2;

            if (isOccupied[i]) {
                currentY += expandedMult;
            } else if (busyHour) {
                currentY += expandedMult;
            } else {
                currentY += compactMult;
            }
        }
        cY[totalMinutes] = currentY;

        // ── Second pass: two-layer minimum-height guarantee ──
        const selCircle = circleSel;
        const minPillPx = selCircle + 4; // each pill needs at least this many px

        // Helper to inflate a minute range [rangeStart..rangeEnd] in cY
        const inflateRange = (rangeStart: number, rangeEnd: number, requiredSpan: number) => {
            const s = Math.max(0, Math.min(totalMinutes, Math.floor(rangeStart)));
            const e = Math.max(0, Math.min(totalMinutes, Math.floor(rangeEnd)));
            const yStart = cY[s];
            const yEnd = cY[e];
            const currentSpan = yEnd - yStart;
            if (currentSpan >= requiredSpan || currentSpan <= 0) return;

            const scale = requiredSpan / currentSpan;
            const delta = requiredSpan - currentSpan;
            for (let m = s; m <= e; m++) {
                cY[m] = yStart + (cY[m] - yStart) * scale;
            }
            for (let m = e + 1; m <= totalMinutes; m++) {
                cY[m] += delta;
            }
        };

        // Layer 1: Per-task — ensure EVERY task's cumY span is at least
        // minPillPx so that even short tasks get a full-sized pill and
        // sequential pills within the same hour never visually overlap.
        // Process tasks in chronological order so shifts propagate correctly.
        const allTasks: { startMin: number; endMin: number }[] = [];
        pageDates.forEach(date => {
            getRoutineItemsForDate(allRoutines, date)
                .forEach(item => {
                    const start = getTimelineMinute(item.time, startHour);
                    const dur = item.duration ?? DEFAULT_DURATION;
                    allTasks.push({ startMin: start, endMin: start + dur });
                });
        });

        // Deduplicate tasks that have the same time range (e.g. same repeating task on different days)
        const seen = new Set<string>();
        const uniqueTasks = allTasks.filter(t => {
            const key = `${t.startMin}-${t.endMin}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        });
        uniqueTasks.sort((a, b) => a.startMin - b.startMin);

        for (const task of uniqueTasks) {
            inflateRange(task.startMin, task.endMin, minPillPx);
        }

        // Layer 2: Cluster-level — ensure overlapping tasks that merge
        // into a single chain have enough room for N stacked pills.
        pageDates.forEach(date => {
            const items = getRoutineItemsForDate(allRoutines, date)
                .sort((a, b) => getTimelineMinute(a.time, startHour) - getTimelineMinute(b.time, startHour));

            type Cluster = { count: number; startMin: number; endMin: number };
            const colClusters: Cluster[] = [];
            items.forEach(item => {
                const start = getTimelineMinute(item.time, startHour);
                const dur = item.duration ?? DEFAULT_DURATION;
                const end = start + dur;
                if (colClusters.length === 0) {
                    colClusters.push({ count: 1, startMin: start, endMin: end });
                } else {
                    const last = colClusters[colClusters.length - 1];
                    if (start <= last.endMin) {
                        last.count++;
                        last.endMin = Math.max(last.endMin, end);
                    } else {
                        colClusters.push({ count: 1, startMin: start, endMin: end });
                    }
                }
            });

            colClusters
                .filter(c => c.count >= 2)
                .sort((a, b) => a.startMin - b.startMin)
                .forEach(c => inflateRange(c.startMin, c.endMin, c.count * minPillPx));
        });

        const positions = timeLabels.map(tl => {
            const m = (tl.hour - startHour) * 60;
            const topY = cY[Math.max(0, Math.min(totalMinutes, m))] || 0;
            return { ...tl, topY };
        });

        return { cumY: cY, dynamicBodyHeight: cY[totalMinutes] + TOP_TIMELINE_PAD, timeAxisPositions: positions };
    }, [pageDates, allRoutines, circleSel, startHour, totalMinutes, timeLabels]);

    const hasTodayInPage = pageDates.some(d => formatDateKey(d) === todayKey);
    const clampedNowMin = Math.max(0, Math.min(totalMinutes, Math.floor(nowTimelineMinute)));
    const showNowLine = hasTodayInPage && nowTimelineMinute >= 0 && nowTimelineMinute <= totalMinutes;
    const nowLineY = showNowLine ? (cumY[clampedNowMin] ?? 0) : 0;

    return (
        <View style={{ width: screenWidth, flex: 1 }}>
            {/* Vertically scrollable timeline body (hidden when task modal is up so it doesn't peek through rounded corners) */}
            <Animated.View style={{ flex: 1, opacity: timelineOpacity }}>
                <ScrollView
                    ref={verticalScrollRef}
                    style={{ flex: 1 }}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{ paddingBottom: 110, paddingTop: 6 }}
                    onLayout={() => {
                        if (hasAutoScrolledNow.current) return;
                        hasAutoScrolledNow.current = true;
                        const default8AmMin = Math.max(0, Math.min(totalMinutes, (8 - startHour) * 60));
                        const targetY = showNowLine ? nowLineY : (cumY[default8AmMin] ?? 0);
                        if (targetY > 120) {
                            verticalScrollRef.current?.scrollTo({
                                y: Math.max(0, targetY - 120),
                                animated: false,
                            });
                        }
                    }}
                >
                    {/* Body row — time axis + columns */}
                    <View style={styles.bodyRow}>
                        {/* ── Left time axis ── */}
                        <View style={[styles.timeAxis, { height: dynamicBodyHeight }]}>
                            {timeAxisPositions.map(tl => (
                                <TimeAxisItem
                                    key={tl.hour}
                                    num={tl.num}
                                    ampm={tl.ampm}
                                    topY={tl.topY}
                                    theme={theme}
                                />
                            ))}
                        </View>

                        {/* ── Horizontal time reference lines ── */}
                        {timeAxisPositions.map(tl => (
                            <View
                                key={`hline-${tl.hour}`}
                                style={{
                                    position: 'absolute',
                                    top: tl.topY,
                                    left: TIME_AXIS_WIDTH,
                                    right: TIME_AXIS_WIDTH,
                                    height: StyleSheet.hairlineWidth,
                                    backgroundColor: `${theme.colors.text}08`,
                                }}
                            />
                        ))}

                        {/* ── Live current-time indicator line ── */}
                        {showNowLine && (
                            <View
                                pointerEvents="none"
                                testID="current-time-line"
                                style={{
                                    position: 'absolute',
                                    top: nowLineY,
                                    left: TIME_AXIS_WIDTH - 3,
                                    right: TIME_AXIS_WIDTH,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    zIndex: 25,
                                }}
                            >
                                <View
                                    style={{
                                        width: 7,
                                        height: 7,
                                        borderRadius: 3.5,
                                        backgroundColor: theme.colors.primary,
                                    }}
                                />
                                <View
                                    style={{
                                        flex: 1,
                                        height: 1.5,
                                        backgroundColor: theme.colors.primary,
                                        opacity: 0.85,
                                    }}
                                />
                            </View>
                        )}

                        {/* ── 7 day columns (Week timeline) ── */}
                        {pageDates.map(date => {
                            const key = formatDateKey(date);
                            const isSelected = Boolean(selectedKey && key === selectedKey);
                            const colItems = getRoutineItemsForDate(allRoutines, date)
                                .sort((a, b) => getTimelineMinute(a.time, startHour) - getTimelineMinute(b.time, startHour));
                            const circleSize = isSelected ? circleSel : circleOther;

                            return (
                                <TimelineColumn
                                    key={key}
                                    isSelected={isSelected}
                                    colItems={colItems}
                                    circleSize={circleSize}
                                    dynamicBodyHeight={dynamicBodyHeight}
                                    cumY={cumY}
                                    totalMinutes={totalMinutes}
                                    startHour={startHour}
                                    theme={theme}
                                    isDarkMode={isDarkMode}
                                    styles={styles}
                                    onPressTask={onPressTask}
                                />
                            );
                        })}
                        {/* Right spacer for symmetry */}
                        <View style={{ width: TIME_AXIS_WIDTH }} />
                    </View>
                </ScrollView>
            </Animated.View>
        </View>
    );
}, (prev, next) => {
    if (prev.allRoutines !== next.allRoutines ||
        prev.theme !== next.theme ||
        prev.listAnim !== next.listAnim ||
        prev.screenWidth !== next.screenWidth ||
        prev.startHour !== next.startHour ||
        prev.totalMinutes !== next.totalMinutes ||
        prev.circleSel !== next.circleSel ||
        prev.circleOther !== next.circleOther ||
        Math.floor(prev.nowTimelineMinute) !== Math.floor(next.nowTimelineMinute)) {
        return false;
    }
    const prevKeyInPage = prev.pageDates.some(d => formatDateKey(d) === prev.selectedKey);
    const nextKeyInPage = next.pageDates.some(d => formatDateKey(d) === next.selectedKey);
    if (!prevKeyInPage && !nextKeyInPage) {
        return true;
    }
    if (prev.selectedKey === next.selectedKey) {
        return true;
    }
    return false;
});
TimelinePage.displayName = "TimelinePage";

/* ─────────────────────────────── Component ──────────────────────────── */

export const DayTimelineView: React.FC<DayTimelineViewProps> = ({
    selectedDate,
    onSelectDate,
    routineItems,
    listAnim,
    isTaskModalOpen = false,
    onPressTask,
}) => {
    const { theme, isDarkMode } = useTheme();
    const { width: SCREEN_WIDTH } = useWindowDimensions();
    const styles = useMemo(() => getCachedStyles(theme), [theme]);

    const [viewMode, setViewMode] = useState<'agenda' | 'timeline'>('agenda');
    const [isHeaderExpanded, setIsHeaderExpanded] = useState(false);
    const [agendaScrollToken, setAgendaScrollToken] = useState(0);
    const [headerMonthAnchor, setHeaderMonthAnchor] = useState<Date | null>(null);
    const [prevModalOpen, setPrevModalOpen] = useState(isTaskModalOpen);
    if (isTaskModalOpen !== prevModalOpen) {
        setPrevModalOpen(isTaskModalOpen);
        if (isTaskModalOpen && isHeaderExpanded) {
            setIsHeaderExpanded(false);
        }
    }

    // Live clock for current-time indicator line (updates every 60s)
    const [nowClock, setNowClock] = useState(() => new Date());
    useEffect(() => {
        const timer = setInterval(() => setNowClock(new Date()), 60_000);
        return () => clearInterval(timer);
    }, []);

    const circleSel = CIRCLE_SEL;
    const circleOther = CIRCLE_OTHER;

    const handleSelectDateFromHeader = useCallback((date: Date) => {
        Haptics.selectionAsync();
        setHeaderMonthAnchor(date);
        onSelectDate(date);
        setAgendaScrollToken(t => t + 1);
    }, [onSelectDate]);

    const handleScrollActiveDateFromAgenda = useCallback((date: Date) => {
        setHeaderMonthAnchor(date);
        onSelectDate(date);
    }, [onSelectDate]);

    /* ── Dynamic Bounds based on Wake Up / Sleep tasks ── */
    const { startHour, totalMinutes, timeLabels } = useMemo(() => {
        let minH = 6;
        let maxH = 26;

        const wakeUps = routineItems.filter(i => i.task?.toLowerCase().trim() === 'wake up' || i.imageKey === 'wakeup');
        const sleeps = routineItems.filter(i => i.task?.toLowerCase().trim() === 'sleep' || i.imageKey === 'sleep');

        if (wakeUps.length > 0) {
            minH = Math.min(...wakeUps.map(i => Math.floor(timeToMinutes(i.time) / 60)));
        }

        if (sleeps.length > 0) {
            maxH = Math.max(...sleeps.map(i => {
                let m = timeToMinutes(i.time);
                if (m < minH * 60) m += 24 * 60;
                const dur = i.duration ?? DEFAULT_DURATION;
                return Math.ceil((m + dur) / 60);
            }));
        } else if (wakeUps.length > 0) {
            maxH = minH + 16;
        }

        if (maxH <= minH) maxH = minH + 12;

        const tMins = (maxH - minH) * 60;
        const labels = [];
        for (let h = minH; h <= maxH; h++) {
            const displayH = h % 24;
            const ampm = displayH < 12 ? 'AM' : 'PM';
            let num = displayH % 12;
            if (num === 0) num = 12;
            labels.push({ hour: h, num: num.toString(), ampm });
        }

        return { startHour: minH, totalMinutes: tMins, timeLabels: labels };
    }, [routineItems]);

    /* ── Date helpers ── */
    const today = useMemo(() => {
        const t = new Date();
        t.setHours(0, 0, 0, 0);
        return t;
    }, []);

    const selectedKey = selectedDate ? formatDateKey(selectedDate) : '';
    const todayKey = formatDateKey(today);

    // Number of pages around today (52 weeks = 2 years range)
    const RANGE_PAGES = 52;

    // Compute the pages and initial index
    const { pages, initialPageIndex } = useMemo(() => {
        const p: Date[][] = [];
        let todayIdx = 0;

        for (let i = -RANGE_PAGES; i <= RANGE_PAGES; i++) {
            const anchor = new Date(today);
            anchor.setDate(anchor.getDate() + (i * 7));
            p.push(getWeekDates(anchor));
            if (i === 0) todayIdx = p.length - 1;
        }
        return { pages: p, initialPageIndex: todayIdx };
    }, [today]);

    const initialTargetIndex = useMemo(() => {
        const dateStr = selectedDate ? formatDateKey(selectedDate) : '';
        const idx = dateStr ? pages.findIndex(page => page.some(d => formatDateKey(d) === dateStr)) : -1;
        return idx !== -1 ? idx : initialPageIndex;
    }, [pages, selectedDate, initialPageIndex]);

    const visiblePageIndexRef = useRef<number>(initialTargetIndex);

    const flatListRef = useRef<FlatList>(null);
    const scrollSnapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const hasInitialScrolled = useRef(false);

    // Web: JS-based scroll snapping (CSS scroll-snap blocks virtualized scrolling)
    const handleWebScrollSnap = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
        if (Platform.OS !== 'web') return;
        const offsetX = e.nativeEvent.contentOffset.x;
        if (scrollSnapTimer.current) clearTimeout(scrollSnapTimer.current);
        scrollSnapTimer.current = setTimeout(() => {
            const pageIndex = Math.round(offsetX / SCREEN_WIDTH);
            visiblePageIndexRef.current = pageIndex;
            flatListRef.current?.scrollToOffset({
                offset: pageIndex * SCREEN_WIDTH,
                animated: true,
            });
            const page = pages[pageIndex];
            if (page && page.length > 0) {
                const selectedStr = selectedDate ? formatDateKey(selectedDate) : '';
                const isInWeek = page.some(d => formatDateKey(d) === selectedStr);
                if (!isInWeek) {
                    const todayStr = formatDateKey(today);
                    const todayInPage = page.find(d => formatDateKey(d) === todayStr);
                    if (todayInPage) {
                        onSelectDate(todayInPage);
                    } else {
                        onSelectDate(null);
                    }
                }
            }
        }, 150);
    }, [SCREEN_WIDTH, pages, selectedDate, today, onSelectDate]);

    // Handle horizontal page swiping to keep week dates aligned
    const handleMomentumScrollEnd = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
        const offsetX = e.nativeEvent.contentOffset.x;
        const pageIndex = Math.round(offsetX / SCREEN_WIDTH);
        visiblePageIndexRef.current = pageIndex;
        const page = pages[pageIndex];
        if (page && page.length > 0) {
            const selectedStr = selectedDate ? formatDateKey(selectedDate) : '';
            const isInWeek = page.some(d => formatDateKey(d) === selectedStr);
            if (!isInWeek) {
                const todayStr = formatDateKey(today);
                const todayInPage = page.find(d => formatDateKey(d) === todayStr);
                if (todayInPage) {
                    onSelectDate(todayInPage);
                } else {
                    onSelectDate(null);
                }
            }
        }
    }, [SCREEN_WIDTH, pages, selectedDate, today, onSelectDate]);

    // Sync timeline horizontal scroll when viewMode is 'timeline' or selectedDate changes
    useEffect(() => {
        if (viewMode !== 'timeline') return;
        if (!selectedDate) return;

        const dateStr = formatDateKey(selectedDate);
        const targetIndex = pages.findIndex(page => page.some(d => formatDateKey(d) === dateStr));
        const indexToScroll = targetIndex !== -1 ? targetIndex : initialPageIndex;

        if (indexToScroll === visiblePageIndexRef.current) return;
        visiblePageIndexRef.current = indexToScroll;

        if (flatListRef.current && SCREEN_WIDTH > 0) {
            flatListRef.current.scrollToOffset({
                offset: indexToScroll * SCREEN_WIDTH,
                animated: false,
            });
        }
    }, [viewMode, selectedDate, SCREEN_WIDTH, pages, initialPageIndex]);

    const nowTimelineMinute = useMemo(() => {
        const hh = String(nowClock.getHours()).padStart(2, '0');
        const mm = String(nowClock.getMinutes()).padStart(2, '0');
        return getTimelineMinute(`${hh}:${mm}`, startHour);
    }, [nowClock, startHour]);

    const renderPage = useCallback(({ item: pageDates }: { item: Date[] }) => (
        <TimelinePage
            pageDates={pageDates}
            allRoutines={routineItems}
            selectedKey={selectedKey}
            todayKey={todayKey}
            circleSel={circleSel}
            circleOther={circleOther}
            screenWidth={SCREEN_WIDTH}
            theme={theme}
            isDarkMode={isDarkMode}
            styles={styles}
            startHour={startHour}
            totalMinutes={totalMinutes}
            timeLabels={timeLabels}
            nowTimelineMinute={nowTimelineMinute}
            onPressTask={onPressTask}
            listAnim={listAnim}
        />
    ), [routineItems, selectedKey, todayKey, circleSel, circleOther, SCREEN_WIDTH, theme, isDarkMode, styles, startHour, totalMinutes, timeLabels, nowTimelineMinute, onPressTask, listAnim]);

    const router = useRouter();
    const displayAnchor = headerMonthAnchor || selectedDate || today;
    const isTodaySelected = selectedKey === todayKey;

    const handleJumpToToday = useCallback(() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setHeaderMonthAnchor(today);
        onSelectDate(today);
        setAgendaScrollToken(t => t + 1);
        if (viewMode === 'timeline' && flatListRef.current) {
            const dateStr = formatDateKey(today);
            const targetIndex = pages.findIndex(page => page.some(d => formatDateKey(d) === dateStr));
            const indexToScroll = targetIndex !== -1 ? targetIndex : initialPageIndex;
            visiblePageIndexRef.current = indexToScroll;
            flatListRef.current.scrollToOffset({
                offset: indexToScroll * SCREEN_WIDTH,
                animated: true,
            });
        }
    }, [today, onSelectDate, viewMode, pages, initialPageIndex, SCREEN_WIDTH]);

    return (
        <View style={styles.outer} testID="day-timeline-view">

            {/* ── Header ── */}
            <View style={styles.header}>
                <Pressable
                    onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        router.back();
                    }}
                    style={styles.backButton}
                    testID="back-button"
                >
                    {({ pressed }) => (
                        <View style={[styles.backIconCircle, pressed && { opacity: 0.6, transform: [{ scale: 0.93 }] }]}>
                            <Ionicons name="arrow-back" size={20} color={theme.colors.text} />
                        </View>
                    )}
                </Pressable>

                {/* Month/Year Dropdown Trigger (expands/collapses Week Strip <-> Month Grid) */}
                <Pressable
                    style={styles.headerDateBlock}
                    onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setIsHeaderExpanded(prev => !prev);
                    }}
                    testID="month-drawer-toggle"
                    accessibilityRole="button"
                    accessibilityLabel={isHeaderExpanded ? 'Collapse month calendar' : 'Expand month calendar'}
                >
                    {({ pressed }) => (
                        <View style={[styles.headerDateRow, pressed && { opacity: 0.6 }]}>
                            <Text style={styles.headerDayMonthText}>
                                {displayAnchor.toLocaleDateString('en-US', { month: 'long' })}{' '}
                            </Text>
                            <Text style={styles.headerYearText}>
                                {displayAnchor.getFullYear()}
                            </Text>
                            <Ionicons
                                name={isHeaderExpanded ? 'chevron-up' : 'chevron-down'}
                                size={16}
                                color={theme.colors.primary}
                                style={{ marginLeft: 4 }}
                            />
                        </View>
                    )}
                </Pressable>

                {/* Right actions: Today pill + Agenda/Timeline view toggle */}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    {!isTodaySelected && (
                        <Pressable
                            onPress={handleJumpToToday}
                            style={({ pressed }) => [
                                {
                                    paddingHorizontal: 10,
                                    paddingVertical: 6,
                                    borderRadius: 14,
                                    backgroundColor: theme.colors.primarySoft,
                                },
                                pressed && { opacity: 0.7 },
                            ]}
                            testID="today-jump-btn"
                            accessibilityLabel="Jump to today"
                        >
                            <Text style={{ fontSize: 12, fontFamily: theme.fonts.bold, color: theme.colors.primaryText }}>
                                Today
                            </Text>
                        </Pressable>
                    )}

                    <Pressable
                        onPress={() => {
                            if (isTaskModalOpen) return;
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            setViewMode(prev => prev === 'agenda' ? 'timeline' : 'agenda');
                        }}
                        disabled={isTaskModalOpen}
                        style={({ pressed }) => [
                            styles.viewToggleBtn,
                            isTaskModalOpen && { opacity: 0.35, borderColor: 'transparent' },
                            pressed && !isTaskModalOpen && { opacity: 0.6, transform: [{ scale: 0.94 }] },
                        ]}
                        testID="view-toggle-btn"
                        accessibilityLabel={viewMode === 'agenda' ? 'Switch to week time-grid' : 'Switch to agenda list'}
                        accessibilityState={{ disabled: isTaskModalOpen }}
                    >
                        <AnimatedReanimated.View
                            key={viewMode}
                            entering={FadeIn.duration(160)}
                        >
                            <Ionicons
                                name={viewMode === 'agenda' ? 'grid-outline' : 'list-outline'}
                                size={20}
                                color={isTaskModalOpen ? theme.colors.textSecondary : theme.colors.primary}
                            />
                        </AnimatedReanimated.View>
                    </Pressable>
                </View>
            </View>

            {/* ── Collapsible Week Strip <-> Month Grid Header ── */}
            <CollapsibleDateHeader
                selectedDate={selectedDate}
                today={today}
                routineItems={routineItems}
                isExpanded={isHeaderExpanded}
                onToggleExpanded={setIsHeaderExpanded}
                onSelectDate={handleSelectDateFromHeader}
                onVisibleMonthChange={setHeaderMonthAnchor}
                horizontalPadding={viewMode === 'timeline' ? TIME_AXIS_WIDTH : 16}
                theme={theme}
            />

            {/* ── Teams-Style Synced Agenda View ── */}
            <View
                style={[
                    styles.viewModeContainer,
                    viewMode !== 'agenda' && { display: 'none' },
                ]}
                pointerEvents={viewMode === 'agenda' ? 'auto' : 'none'}
            >
                <AgendaView
                    selectedDate={selectedDate}
                    today={today}
                    routineItems={routineItems}
                    scrollToken={agendaScrollToken}
                    onScrollActiveDate={handleScrollActiveDateFromAgenda}
                    onPressTask={onPressTask}
                    onCollapseHeader={() => {
                        if (isHeaderExpanded) setIsHeaderExpanded(false);
                    }}
                    theme={theme}
                />
            </View>

            {/* ── Week Time-Grid View (kept mounted to preserve virtualized scroll position) ── */}
            <View
                style={[
                    styles.timelineWrapper,
                    viewMode !== 'timeline' && { display: 'none' },
                ]}
                pointerEvents={viewMode === 'timeline' ? 'auto' : 'none'}
            >
                <FlatList
                    ref={flatListRef}
                    data={pages}
                    renderItem={renderPage}
                    keyExtractor={(_, index) => `page-${index}`}
                    horizontal
                    pagingEnabled={Platform.OS !== 'web'}
                    showsHorizontalScrollIndicator={false}
                    initialScrollIndex={initialTargetIndex}
                    onLayout={(e) => {
                        const layoutW = e.nativeEvent.layout.width || SCREEN_WIDTH;
                        if (layoutW > 0 && !hasInitialScrolled.current) {
                            hasInitialScrolled.current = true;
                            flatListRef.current?.scrollToOffset({
                                offset: initialTargetIndex * layoutW,
                                animated: false,
                            });
                        }
                    }}
                    getItemLayout={(_, idx) => ({
                        length: SCREEN_WIDTH,
                        offset: SCREEN_WIDTH * idx,
                        index: idx,
                    })}
                    // Performance optimizations
                    initialNumToRender={3}
                    windowSize={Platform.OS === 'web' ? 7 : 3}
                    maxToRenderPerBatch={2}
                    updateCellsBatchingPeriod={50}
                    removeClippedSubviews={Platform.OS !== 'web'}
                    onScrollToIndexFailed={info => {
                        const targetOffset = info.index * SCREEN_WIDTH;
                        setTimeout(() => {
                            flatListRef.current?.scrollToOffset({
                                offset: targetOffset,
                                animated: false,
                            });
                        }, 60);
                    }}
                    onMomentumScrollEnd={handleMomentumScrollEnd}
                    {...(Platform.OS === 'web' ? {
                        onScroll: handleWebScrollSnap,
                        scrollEventThrottle: 16,
                    } : {})}
                />
            </View>
        </View>
    );
};
DayTimelineView.displayName = "DayTimelineView";

/* ─────────────────────────────── Styles ─────────────────────────────── */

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
        outer: {
            flex: 1,
            backgroundColor: theme.colors.background,
        },

        /* ── Header ── */
        header: {
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: 20,
            height: 56,
            backgroundColor: theme.colors.background,
            zIndex: 100,
        },
        backButton: {
            marginRight: 10,
        },
        backIconCircle: {
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: `${theme.colors.text}08`,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 0,
        },
        headerDateBlock: {
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'flex-start',
            paddingLeft: 4,
        },
        headerDateRow: {
            flexDirection: 'row',
            alignItems: 'center',
        },
        headerDayMonthText: {
            fontSize: 22,
            fontFamily: theme.fonts.bold,
            color: theme.colors.text,
            letterSpacing: -0.4,
        },
        headerYearText: {
            fontSize: 22,
            fontFamily: theme.fonts.bold,
            color: theme.colors.primary,
            letterSpacing: -0.4,
        },
        viewToggleBtn: {
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: `${theme.colors.text}08`,
            alignItems: 'center',
            justifyContent: 'center',
            marginLeft: 4,
            borderWidth: 0,
        },

        /* ── Timeline layout ── */
        timelineWrapper: {
            flex: 1,
        },
        viewModeContainer: {
            flex: 1,
        },

        /* Day header row (day labels + date badges) */
        dayHeaderRow: {
            flexDirection: 'row',
            alignItems: 'center',
            paddingRight: 0,
            paddingBottom: 4,
            paddingTop: 4,
        },
        dayHeaderCell: {
            alignItems: 'center',
            gap: 3,
        },
        dayLabel: {
            fontSize: 13,
            fontFamily: theme.fonts.medium,
            color: theme.colors.textSecondary,
            letterSpacing: -0.2,
        },
        dayLabelSelected: {
            color: theme.colors.textSecondary,
        },
        dateBadgeWrapper: {
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: 38,
        },
        dateBadge: {
            width: 34,
            height: 34,
            borderRadius: 17,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'transparent',
        },
        dateBadgeSelected: {
            width: 36,
            height: 36,
            borderRadius: 18,
            backgroundColor: theme.colors.primary,
            ...Platform.select({
                ios: {
                    shadowColor: "#000",
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.15,
                    shadowRadius: 4,
                },
                android: { elevation: 0 },
            }),
        },
        dateBadgeGradient: {
            width: 36,
            height: 36,
            borderRadius: 18,
            alignItems: 'center',
            justifyContent: 'center',
        },
        dateBadgeToday: {
            borderWidth: 0,
            backgroundColor: theme.colors.primarySoft,
        },
        dateNum: {
            fontSize: 18,
            fontFamily: theme.fonts.bold,
            color: theme.colors.text,
            letterSpacing: -0.2,
        },
        dateNumToday: {
            color: theme.colors.primaryText,
        },
        dateNumSelected: {
            fontSize: 18,
            fontFamily: theme.fonts.bold,
            color: theme.colors.onPrimary,
            letterSpacing: -0.2,
        },
        taskBadgesRow: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            marginTop: 3,
        },
        taskBadgesPlaceholder: {
            marginTop: 3,
        },
        taskBadgeDot: {
            width: 13,
            height: 13,
            borderRadius: 6.5,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 1,
            borderColor: theme.colors.background,
        },

        /* Body row = time axis + columns */
        bodyRow: {
            flexDirection: 'row',
            paddingRight: 0,
            paddingBottom: CIRCLE_SEL / 2,
        },

        /* Left time axis */
        timeAxis: {
            width: TIME_AXIS_WIDTH,
            position: 'relative',
        },

        /* Day column */
        column: {
            position: 'relative',
        },
    });
