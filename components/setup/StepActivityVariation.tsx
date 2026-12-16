import React, { useEffect, useMemo, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
    useAnimatedStyle,
    useSharedValue,
    withSpring,
} from "react-native-reanimated";
import { useTheme } from "../../context/ThemeContext";
import { themeTokens } from "../../constants/themeTokens";
import * as Haptics from "../../utils/haptics";
import {
    DayIndex,
    DraftActivity,
    DraftSlot,
    minutesToTime12h,
    timeStrToMinutes,
} from "../../utils/setupDraft";
import { TimePicker } from "../ui/TimePicker";
import { AppSwitch } from "../ui/AppSwitch";
import { SetupBottomBar } from "./SetupBottomBar";
import { SetupStepHeader } from "./SetupStepHeader";
import { G2View, AnimatedG2View } from "../ui/G2View";

const DAY_LABELS: Record<DayIndex, string> = {
    0: "Sun",
    1: "Mon",
    2: "Tue",
    3: "Wed",
    4: "Thu",
    5: "Fri",
    6: "Sat",
};

const ORDER: DayIndex[] = [1, 2, 3, 4, 5, 6, 0];

interface StepActivityVariationProps {
    activity: DraftActivity;
    activityIndex: number;
    totalActivities: number;
    onUpdateActivity: (updated: DraftActivity) => void;
    onContinue: (updated: DraftActivity) => void;
    onBack: () => void;
    onSkipAll: () => void;
}

export function StepActivityVariation({
    activity,
    activityIndex,
    totalActivities,
    onUpdateActivity,
    onContinue,
    onBack,
    onSkipAll,
}: StepActivityVariationProps) {
    const { theme } = useTheme();
    const [mode, setMode] = useState<"ask" | "pick-diff" | "per-day">(
        activity.slots.length > 1 ? "pick-diff" : "ask"
    );

    const allActDays = useMemo(() => {
        const set = new Set<DayIndex>();
        for (const s of activity.slots) {
            for (const d of s.days) set.add(d);
        }
        return ORDER.filter((d) => set.has(d));
    }, [activity.slots]);

    const mainSlot = activity.slots[0];
    const [diffDays, setDiffDays] = useState<DayIndex[]>(
        allActDays.includes(6) ? [6] : allActDays.slice(-1)
    );
    const [diffStart, setDiffStart] = useState<number>(mainSlot?.start ?? 9 * 60);
    const [diffDur, setDiffDur] = useState<number>(
        Math.min(mainSlot?.duration ?? 240, 240)
    );
    const [notOnDay, setNotOnDay] = useState(false);
    const [timeTab, setTimeTab] = useState<"start" | "end">("start");
    const [toggleWidth, setToggleWidth] = useState(0);
    const slideProgress = useSharedValue(0);

    useEffect(() => {
        slideProgress.value = withSpring(timeTab === "start" ? 0 : 1, {
            damping: 22,
            stiffness: 260,
            mass: 0.7,
        });
    }, [timeTab, slideProgress]);

    const pillWidth = toggleWidth > 8 ? (toggleWidth - 8) / 2 : 0;

    const slidingPillStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: slideProgress.value * pillWidth }],
    }));

    const mainDays = mainSlot?.days ?? [];
    const mainStart = mainSlot?.start ?? 9 * 60;
    const mainEnd = (mainStart + (mainSlot?.duration ?? 60)) % 1440;
    const mainTimeRange = `${minutesToTime12h(mainStart)} → ${minutesToTime12h(mainEnd)}`;

    const applySplit = (andContinue: boolean) => {
        if (diffDays.length === 0) {
            if (andContinue) {
                const confirmed: DraftActivity = {
                    ...activity,
                    fieldStatus: { ...activity.fieldStatus, variation: "user-confirmed" },
                };
                onUpdateActivity(confirmed);
                onContinue(confirmed);
            }
            return;
        }

        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        const diffSet = new Set(diffDays);
        const nextSlots: DraftSlot[] = [];

        for (const slot of activity.slots) {
            const remaining = slot.days.filter((d) => !diffSet.has(d));
            if (remaining.length > 0) {
                nextSlots.push({ ...slot, days: remaining });
            }
        }

        if (!notOnDay) {
            nextSlots.push({
                id: `slot-var-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                days: [...diffDays],
                start: diffStart,
                duration: diffDur,
                repeat: mainSlot?.repeat ?? { everyNWeeks: 1 },
            });
        }

        const updated: DraftActivity = {
            ...activity,
            slots: nextSlots.length > 0 ? nextSlots : activity.slots,
            fieldStatus: {
                ...activity.fieldStatus,
                variation: "user-confirmed",
            },
        };
        onUpdateActivity(updated);

        if (andContinue) {
            onContinue(updated);
        } else {
            // Reset for another day
            setDiffDays([]);
            setNotOnDay(false);
        }
    };

    const getSlotForDay = (day: DayIndex): DraftSlot | undefined =>
        activity.slots.find((s) => s.days.includes(day));

    const updateSingleDay = (day: DayIndex, start: number, duration: number) => {
        const nextSlots: DraftSlot[] = [];
        for (const s of activity.slots) {
            const rem = s.days.filter((d) => d !== day);
            if (rem.length > 0) nextSlots.push({ ...s, days: rem });
        }
        nextSlots.push({
            id: `slot-d${day}-${Date.now()}`,
            days: [day],
            start,
            duration,
            repeat: mainSlot?.repeat ?? { everyNWeeks: 1 },
        });
        onUpdateActivity({
            ...activity,
            slots: nextSlots,
            fieldStatus: { ...activity.fieldStatus, variation: "user-confirmed" },
        });
    };

    const cardElevation = Platform.select({
        ios: {
            shadowColor: themeTokens.colors.shadow,
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: theme.isDarkMode ? 0.22 : 0.04,
            shadowRadius: 8,
        },
        android: { elevation: 2 },
        web: { boxShadow: "0 2px 10px rgba(0,0,0,0.04)" },
    });

    return (
        <View style={styles.container}>
            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                <SetupStepHeader
                    eyebrow={`${activity.title} · ${activityIndex + 1} of ${totalActivities}`}
                    title={
                        mode === "ask"
                            ? `Is ${activity.title} the same time on all of those days?`
                            : mode === "per-day"
                            ? `Set each day for ${activity.title}`
                            : "Which day(s) are different?"
                    }
                    icon="options-outline"
                    gradientHero={true}
                    onSkip={() => {
                        Haptics.softAsync();
                        onSkipAll();
                    }}
                    skipLabel="Skip All"
                />

                {mode === "ask" && (
                    <View style={styles.askStack}>
                        {/* Current Schedule Summary Card */}
                        <G2View
                            style={[
                                styles.summaryCard,
                                { borderColor: theme.colors.divider },
                                cardElevation,
                            ]}
                        >
                            <LinearGradient
                                colors={theme.gradients.hero}
                                locations={theme.gradients.heroLocations}
                                start={theme.gradients.direction.start}
                                end={theme.gradients.direction.end}
                                style={styles.summaryGradient}
                            >
                                <View style={styles.summaryTopRow}>
                                    <Text
                                        numberOfLines={1}
                                        style={[
                                            styles.summaryTitle,
                                            { color: theme.colors.text, fontFamily: theme.fonts.bold },
                                        ]}
                                    >
                                        {activity.title}
                                    </Text>
                                    <View
                                        style={[
                                            styles.summaryTimePill,
                                            {
                                                backgroundColor: theme.colors.surface,
                                                borderColor: theme.colors.divider,
                                            },
                                        ]}
                                    >
                                        <Ionicons
                                            name="time-outline"
                                            size={13}
                                            color={theme.colors.primaryText}
                                        />
                                        <Text
                                            numberOfLines={1}
                                            adjustsFontSizeToFit
                                            minimumFontScale={0.85}
                                            style={[
                                                styles.summaryTimeText,
                                                { color: theme.colors.text, fontFamily: theme.fonts.bold },
                                            ]}
                                        >
                                            {mainTimeRange}
                                        </Text>
                                    </View>
                                </View>

                                <View style={styles.summaryDotsRow}>
                                    {ORDER.map((day) => {
                                        const active = mainDays.includes(day);
                                        return (
                                            <G2View
                                                key={day}
                                                style={[
                                                    styles.summaryDot,
                                                    {
                                                        backgroundColor: active
                                                            ? theme.colors.primary
                                                            : theme.colors.surfaceMuted,
                                                    },
                                                ]}
                                            >
                                                <Text
                                                    style={[
                                                        styles.summaryDotText,
                                                        {
                                                            color: active
                                                                ? theme.colors.onPrimary
                                                                : theme.colors.textSecondary,
                                                            fontFamily: active
                                                                ? theme.fonts.bold
                                                                : theme.fonts.medium,
                                                        },
                                                    ]}
                                                >
                                                    {DAY_LABELS[day].slice(0, 1)}
                                                </Text>
                                            </G2View>
                                        );
                                    })}
                                </View>
                            </LinearGradient>
                        </G2View>

                        {/* Full-width Tactile Option Cards */}
                        <Pressable
                            onPress={() => {
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                const confirmed: DraftActivity = {
                                    ...activity,
                                    fieldStatus: {
                                        ...activity.fieldStatus,
                                        variation: "user-confirmed",
                                    },
                                };
                                onUpdateActivity(confirmed);
                                onContinue(confirmed);
                            }}
                            style={({ pressed }) => [
                                styles.optionCard,
                                {
                                    backgroundColor: theme.colors.primarySoft,
                                    borderColor: theme.colors.primary,
                                },
                                pressed && { transform: [{ translateY: 2 }] },
                            ]}
                        >
                            <G2View style={[styles.optionIconSquircle, { backgroundColor: theme.colors.primary }]}>
                                <Ionicons name="checkmark" size={22} color={theme.colors.onPrimary} />
                            </G2View>
                            <View style={styles.optionTextWrap}>
                                <Text
                                    style={[
                                        styles.optionTitle,
                                        { color: theme.colors.text, fontFamily: theme.fonts.bold },
                                    ]}
                                >
                                    Same time every day
                                </Text>
                                <Text
                                    numberOfLines={1}
                                    style={[
                                        styles.optionDesc,
                                        {
                                            color: theme.colors.textSecondary,
                                            fontFamily: theme.fonts.regular,
                                            fontVariant: ["tabular-nums"],
                                        },
                                    ]}
                                >
                                    {mainTimeRange}
                                </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={18} color={theme.colors.primaryText} />
                        </Pressable>

                        <Pressable
                            onPress={() => {
                                Haptics.selectionAsync();
                                setMode("pick-diff");
                            }}
                            style={({ pressed }) => [
                                styles.optionCard,
                                {
                                    backgroundColor: theme.colors.surface,
                                    borderColor: theme.colors.divider,
                                },
                                cardElevation,
                                pressed && { transform: [{ translateY: 2 }] },
                            ]}
                        >
                            <G2View
                                style={[
                                    styles.optionIconSquircle,
                                    { backgroundColor: theme.colors.primarySoft },
                                ]}
                            >
                                <Ionicons name="options-outline" size={22} color={theme.colors.primaryText} />
                            </G2View>
                            <View style={styles.optionTextWrap}>
                                <Text
                                    style={[
                                        styles.optionTitle,
                                        { color: theme.colors.text, fontFamily: theme.fonts.bold },
                                    ]}
                                >
                                    Different on some days
                                </Text>
                                <Text
                                    style={[
                                        styles.optionDesc,
                                        { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular },
                                    ]}
                                >
                                    e.g. half-day Saturday or shorter Friday
                                </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={18} color={theme.colors.textSecondary} />
                        </Pressable>
                    </View>
                )}

                {mode === "pick-diff" && (
                    <View style={{ gap: 14 }}>
                        <G2View
                            style={[
                                styles.sectionCard,
                                {
                                    backgroundColor: theme.colors.surface,
                                    borderColor: theme.colors.divider,
                                },
                                cardElevation,
                            ]}
                        >
                            <View style={styles.daysRow}>
                                {allActDays.map((d) => {
                                    const active = diffDays.includes(d);
                                    return (
                                        <Pressable
                                            key={d}
                                            onPress={() => {
                                                Haptics.selectionAsync();
                                                setDiffDays((prev) =>
                                                    prev.includes(d)
                                                        ? prev.filter((x) => x !== d)
                                                        : [...prev, d]
                                                );
                                            }}
                                            style={({ pressed }) => [
                                                styles.dayTile,
                                                {
                                                    backgroundColor: active
                                                        ? theme.colors.primarySoft
                                                        : theme.colors.surface,
                                                    borderColor: active
                                                        ? theme.colors.primary
                                                        : theme.colors.divider,
                                                },
                                                pressed && { transform: [{ translateY: 2 }] },
                                            ]}
                                            accessibilityRole="checkbox"
                                            accessibilityState={{ checked: active }}
                                            accessibilityLabel={DAY_LABELS[d]}
                                        >
                                            <Text
                                                style={{
                                                    color: active
                                                        ? theme.colors.primaryText
                                                        : theme.colors.textSecondary,
                                                    fontFamily: theme.fonts.bold,
                                                    fontSize: 13,
                                                }}
                                            >
                                                {DAY_LABELS[d].slice(0, 1)}
                                            </Text>
                                            <View
                                                style={[
                                                    styles.dayTileIndicator,
                                                    {
                                                        backgroundColor: active
                                                            ? theme.colors.primary
                                                            : theme.colors.surfaceMuted,
                                                    },
                                                ]}
                                            >
                                                {active ? (
                                                    <Ionicons
                                                        name="checkmark"
                                                        size={10}
                                                        color={theme.colors.onPrimary}
                                                    />
                                                ) : null}
                                            </View>
                                        </Pressable>
                                    );
                                })}
                            </View>

                            <G2View
                                style={[
                                    styles.toggleRow,
                                    {
                                        backgroundColor: theme.colors.surfaceMuted,
                                    },
                                ]}
                            >
                                <Text
                                    style={{
                                        color: theme.colors.text,
                                        fontFamily: theme.fonts.medium,
                                        fontSize: 14,
                                    }}
                                >
                                    Not on this day
                                </Text>
                                <AppSwitch value={notOnDay} onValueChange={setNotOnDay} />
                            </G2View>

                            {!notOnDay && (
                                <>
                                    <G2View
                                        style={[styles.timeTabRow, { backgroundColor: theme.colors.surfaceMuted }]}
                                        onLayout={(e) => setToggleWidth(e.nativeEvent.layout.width)}
                                    >
                                        {pillWidth > 0 && (
                                            <AnimatedG2View
                                                pointerEvents="none"
                                                style={[
                                                    styles.slidingPill,
                                                    {
                                                        width: pillWidth,
                                                        backgroundColor: theme.colors.primary,
                                                    },
                                                    slidingPillStyle,
                                                ]}
                                            />
                                        )}
                                        <Pressable
                                            onPress={() => {
                                                Haptics.selectionAsync();
                                                setTimeTab("start");
                                            }}
                                            style={({ pressed }) => [
                                                styles.timeTab,
                                                pressed && { opacity: 0.85 },
                                            ]}
                                        >
                                            <Text
                                                style={{
                                                    fontSize: 11,
                                                    color:
                                                        timeTab === "start"
                                                            ? theme.colors.onPrimary
                                                            : theme.colors.textSecondary,
                                                    fontFamily: theme.fonts.medium,
                                                }}
                                            >
                                                Starts
                                            </Text>
                                            <Text
                                                style={{
                                                    fontSize: 16,
                                                    color:
                                                        timeTab === "start"
                                                            ? theme.colors.onPrimary
                                                            : theme.colors.text,
                                                    fontFamily: theme.fonts.bold,
                                                    fontVariant: ["tabular-nums"],
                                                }}
                                            >
                                                {minutesToTime12h(diffStart)}
                                            </Text>
                                        </Pressable>

                                        <Pressable
                                            onPress={() => {
                                                Haptics.selectionAsync();
                                                setTimeTab("end");
                                            }}
                                            style={({ pressed }) => [
                                                styles.timeTab,
                                                pressed && { opacity: 0.85 },
                                            ]}
                                        >
                                            <Text
                                                style={{
                                                    fontSize: 11,
                                                    color:
                                                        timeTab === "end"
                                                            ? theme.colors.onPrimary
                                                            : theme.colors.textSecondary,
                                                    fontFamily: theme.fonts.medium,
                                                }}
                                            >
                                                Ends
                                            </Text>
                                            <Text
                                                style={{
                                                    fontSize: 16,
                                                    color:
                                                        timeTab === "end"
                                                            ? theme.colors.onPrimary
                                                            : theme.colors.text,
                                                    fontFamily: theme.fonts.bold,
                                                    fontVariant: ["tabular-nums"],
                                                }}
                                            >
                                                {minutesToTime12h((diffStart + diffDur) % 1440)}
                                            </Text>
                                        </Pressable>
                                    </G2View>

                                    <G2View
                                        style={[
                                            styles.pickerWrap,
                                            { backgroundColor: theme.colors.surfaceMuted },
                                        ]}
                                    >
                                        <TimePicker
                                            value={minutesToTime12h(
                                                timeTab === "start"
                                                    ? diffStart
                                                    : (diffStart + diffDur) % 1440
                                            )}
                                            onChange={(val: string) => {
                                                const m = timeStrToMinutes(val);
                                                if (timeTab === "start") {
                                                    setDiffStart(m);
                                                } else {
                                                    const nextD = (m - diffStart + 1440) % 1440 || 60;
                                                    setDiffDur(nextD);
                                                }
                                            }}
                                            showQuickChips={false}
                                            showPreviewBadge={false}
                                        />
                                    </G2View>
                                </>
                            )}
                        </G2View>

                        <View style={styles.linkPair}>
                            <Pressable onPress={() => applySplit(false)} style={{ paddingVertical: 6 }}>
                                <Text
                                    style={{
                                        color: theme.colors.primaryText,
                                        fontFamily: theme.fonts.bold,
                                        fontSize: 13,
                                    }}
                                >
                                    Any other day different?
                                </Text>
                            </Pressable>
                            <Pressable onPress={() => setMode("per-day")} style={{ paddingVertical: 6 }}>
                                <Text
                                    style={{
                                        color: theme.colors.textSecondary,
                                        fontFamily: theme.fonts.medium,
                                        fontSize: 13,
                                        textDecorationLine: "underline",
                                    }}
                                >
                                    Set each day separately
                                </Text>
                            </Pressable>
                        </View>
                    </View>
                )}

                {mode === "per-day" && (
                    <G2View
                        style={[
                            styles.groupedList,
                            {
                                backgroundColor: theme.colors.surface,
                                borderColor: theme.colors.divider,
                            },
                            cardElevation,
                        ]}
                    >
                        {allActDays.map((day, idx) => {
                            const slot = getSlotForDay(day);
                            const prevDay = idx > 0 ? allActDays[idx - 1] : null;
                            const prevSlot = prevDay !== null ? getSlotForDay(prevDay) : null;
                            const sStart = slot?.start ?? 9 * 60;
                            const sDur = slot?.duration ?? 60;
                            const isLast = idx === allActDays.length - 1;

                            return (
                                <View
                                    key={day}
                                    style={[
                                        styles.perDayRow,
                                        !isLast && {
                                            borderBottomWidth: StyleSheet.hairlineWidth,
                                            borderBottomColor: theme.colors.divider,
                                        },
                                    ]}
                                >
                                    <G2View
                                        style={[
                                            styles.perDayBadge,
                                            { backgroundColor: theme.colors.primarySoft },
                                        ]}
                                    >
                                        <Text
                                            style={{
                                                color: theme.colors.primaryText,
                                                fontFamily: theme.fonts.bold,
                                                fontSize: 12,
                                            }}
                                        >
                                            {DAY_LABELS[day]}
                                        </Text>
                                    </G2View>

                                    <View style={{ flex: 1 }}>
                                        <Text
                                            style={{
                                                color: theme.colors.text,
                                                fontFamily: theme.fonts.bold,
                                                fontSize: 14,
                                                fontVariant: ["tabular-nums"],
                                            }}
                                        >
                                            {minutesToTime12h(sStart)} –{" "}
                                            {minutesToTime12h((sStart + sDur) % 1440)}
                                        </Text>
                                    </View>

                                    {prevSlot && prevDay !== null && (
                                        <Pressable
                                            onPress={() => {
                                                Haptics.selectionAsync();
                                                updateSingleDay(day, prevSlot.start, prevSlot.duration);
                                            }}
                                            style={({ pressed }) => [
                                                styles.copyBtn,
                                                { backgroundColor: theme.colors.surfaceMuted },
                                                pressed && { transform: [{ scale: 0.96 }] },
                                            ]}
                                        >
                                            <Text
                                                style={{
                                                    color: theme.colors.primaryText,
                                                    fontFamily: theme.fonts.medium,
                                                    fontSize: 12,
                                                }}
                                            >
                                                Copy {DAY_LABELS[prevDay]}
                                            </Text>
                                        </Pressable>
                                    )}
                                </View>
                            );
                        })}
                    </G2View>
                )}
            </ScrollView>

            <SetupBottomBar
                onBack={() => {
                    if (mode === "per-day") setMode("pick-diff");
                    else if (mode === "pick-diff" && activity.slots.length === 1) setMode("ask");
                    else onBack();
                }}
                onNext={() => {
                    if (mode === "ask") {
                        const confirmed: DraftActivity = {
                            ...activity,
                            fieldStatus: {
                                ...activity.fieldStatus,
                                variation: "user-confirmed",
                            },
                        };
                        onUpdateActivity(confirmed);
                        onContinue(confirmed);
                    } else {
                        applySplit(true);
                    }
                }}
                nextLabel={mode === "ask" ? "Same every day" : "Looks good"}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    scrollContent: { paddingHorizontal: 22, paddingTop: 12, paddingBottom: 24 },
    sectionCard: {
        borderRadius: 24,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderBottomWidth: 4,
        padding: 18,
        gap: 14,
    },
    askStack: {
        gap: 12,
    },
    summaryCard: {
        borderRadius: 24,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderBottomWidth: 4,
        overflow: "hidden",
    },
    summaryGradient: {
        padding: 16,
        gap: 14,
    },
    summaryTopRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 10,
    },
    summaryTitle: {
        flex: 1,
        fontSize: 17,
        letterSpacing: -0.2,
    },
    summaryTimePill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 999,
        borderWidth: 1,
        flexShrink: 0,
    },
    summaryTimeText: {
        fontSize: 12,
        fontVariant: ["tabular-nums"],
    },
    summaryDotsRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 6,
    },
    summaryDot: {
        flex: 1,
        height: 28,
        borderRadius: 9,
        borderCurve: "continuous",
        alignItems: "center",
        justifyContent: "center",
    },
    summaryDotText: {
        fontSize: 11,
    },
    optionCard: {
        flexDirection: "row",
        alignItems: "center",
        borderRadius: 20,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderBottomWidth: 4,
        padding: 16,
        gap: 14,
    },
    optionIconSquircle: {
        width: 44,
        height: 44,
        borderRadius: 14,
        borderCurve: "continuous",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
    },
    optionTextWrap: {
        flex: 1,
        gap: 3,
    },
    optionTitle: { fontSize: 15, lineHeight: 20 },
    optionDesc: { fontSize: 12, lineHeight: 17 },
    daysRow: { flexDirection: "row", gap: 6 },
    dayTile: {
        flex: 1,
        height: 66,
        borderRadius: 18,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderBottomWidth: 4,
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
    },
    dayTileIndicator: {
        width: 16,
        height: 16,
        borderRadius: 999,
        alignItems: "center",
        justifyContent: "center",
    },
    toggleRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: themeTokens.borderRadius.lg,
        borderCurve: "continuous",
        borderWidth: 0,
    },
    timeTabRow: {
        position: "relative",
        flexDirection: "row",
        alignItems: "center",
        padding: 4,
        borderRadius: themeTokens.borderRadius.lg,
        borderCurve: "continuous",
    },
    slidingPill: {
        position: "absolute",
        top: 4,
        bottom: 4,
        left: 4,
        borderRadius: themeTokens.borderRadius.lg,
        borderCurve: "continuous",
    },
    timeTab: {
        flex: 1,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: themeTokens.borderRadius.lg,
        borderCurve: "continuous",
        borderWidth: 0,
        zIndex: 1,
    },
    pickerWrap: { alignItems: "center", borderRadius: themeTokens.borderRadius.lg, borderCurve: "continuous", paddingVertical: 8 },
    linkPair: { alignItems: "center", gap: 6 },
    groupedList: {
        borderRadius: 24,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderBottomWidth: 4,
        overflow: "hidden",
    },
    perDayRow: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 18,
        paddingVertical: 14,
        gap: 12,
    },
    perDayBadge: {
        width: 40,
        height: 36,
        borderRadius: 12,
        borderCurve: "continuous",
        alignItems: "center",
        justifyContent: "center",
    },
    copyBtn: {
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: themeTokens.borderRadius.full,
    },
});
