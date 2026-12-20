import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
    Animated,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { CATEGORY_COLORS } from '../../constants/categoryColors';
import { useTheme } from '../../context/ThemeContext';
import { Theme } from '../../styles/shared';
import * as Haptics from '../../utils/haptics';
import { RoutineItem } from '../../utils/utils';
import { AgendaView } from './AgendaView';
import { MONTH_NAMES } from './calendarUtils';
import { CollapsibleDateHeader } from './CollapsibleDateHeader';

export const TASK_COLORS: Record<string, string> = CATEGORY_COLORS;

const formatDateKey = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

interface DayTimelineViewProps {
    selectedDate: Date | null;
    onSelectDate: (date: Date | null) => void;
    routineItems: RoutineItem[];
    listAnim?: Animated.Value;
    isTaskModalOpen?: boolean;
    onPressTask?: (item: RoutineItem) => void;
}

export const DayTimelineView: React.FC<DayTimelineViewProps> = ({
    selectedDate,
    onSelectDate,
    routineItems,
    listAnim,
    isTaskModalOpen = false,
    onPressTask,
}) => {
    const { theme } = useTheme();
    const styles = useMemo(() => getCachedStyles(theme), [theme]);

    const agendaOpacity = useMemo(
        () =>
            listAnim
                ? listAnim.interpolate({
                      inputRange: [0, 0.35, 1],
                      outputRange: [1, 0, 0],
                      extrapolate: 'clamp',
                  })
                : 1,
        [listAnim]
    );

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

    const handleSelectDateFromHeader = useCallback((date: Date) => {
        setHeaderMonthAnchor(date);
        onSelectDate(date);
        setAgendaScrollToken(t => t + 1);
    }, [onSelectDate]);

    const handleScrollActiveDateFromAgenda = useCallback((date: Date) => {
        setHeaderMonthAnchor(prev => {
            if (prev && prev.getFullYear() === date.getFullYear() && prev.getMonth() === date.getMonth()) {
                return prev;
            }
            return date;
        });
        onSelectDate(date);
    }, [onSelectDate]);

    const handleCollapseHeader = useCallback(() => {
        setIsHeaderExpanded(prev => (prev ? false : prev));
    }, []);

    const today = useMemo(() => {
        const t = new Date();
        t.setHours(0, 0, 0, 0);
        return t;
    }, []);

    const selectedKey = selectedDate ? formatDateKey(selectedDate) : '';
    const todayKey = formatDateKey(today);

    const router = useRouter();
    const displayAnchor = headerMonthAnchor || selectedDate || today;
    const isTodaySelected = selectedKey === todayKey;

    const handleJumpToToday = useCallback(() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setHeaderMonthAnchor(today);
        onSelectDate(today);
        setAgendaScrollToken(t => t + 1);
    }, [today, onSelectDate]);

    return (
        <View style={styles.outer} testID="day-timeline-view">
            {/* ── Header ── */}
            <View style={styles.header}>
                <Pressable
                    onPress={() => router.back()}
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
                                {MONTH_NAMES[displayAnchor.getMonth()]}{' '}
                            </Text>
                            <Text style={styles.headerYearText}>
                                {displayAnchor.getFullYear()}
                            </Text>
                            <Ionicons
                                name={isHeaderExpanded ? 'chevron-up' : 'chevron-down'}
                                size={16}
                                color={theme.colors.primaryText}
                                style={{ marginLeft: 4 }}
                            />
                        </View>
                    )}
                </Pressable>

                {/* Right action: Today jump pill */}
                {!isTodaySelected && (
                    <Pressable
                        onPress={handleJumpToToday}
                        style={({ pressed }) => [
                            {
                                paddingHorizontal: 10,
                                paddingVertical: 6,
                                borderRadius: 14,
                                borderCurve: "continuous",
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
                horizontalPadding={16}
                theme={theme}
            />

            {/* ── Teams-Style Synced Agenda View ── */}
            <Animated.View
                style={[styles.viewModeContainer, { opacity: agendaOpacity }]}
                testID="agenda-timeline-container"
                onTouchEnd={isHeaderExpanded ? handleCollapseHeader : undefined}
                {...(Platform.OS === 'web' && isHeaderExpanded ? { onClick: handleCollapseHeader } : {})}
            >
                <AgendaView
                    selectedDate={selectedDate}
                    today={today}
                    routineItems={routineItems}
                    scrollToken={agendaScrollToken}
                    onScrollActiveDate={handleScrollActiveDateFromAgenda}
                    onPressTask={onPressTask}
                    onCollapseHeader={handleCollapseHeader}
                    theme={theme}
                />
            </Animated.View>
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
        viewModeContainer: {
            flex: 1,
        },
    });
