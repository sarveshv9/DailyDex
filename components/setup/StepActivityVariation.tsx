import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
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
import { InteractiveTimeCard } from "../SetupTimeSteps";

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

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <View style={styles.headerTop}>
                    <Text
                        style={[
                            styles.eyebrow,
                            { color: theme.colors.primaryText, fontFamily: theme.fonts.bold },
                        ]}
                    >
                        {activity.title} · {activityIndex + 1} of {totalActivities}
                    </Text>
                    <Pressable
                        onPress={() => {
                            Haptics.softAsync();
                            onSkipAll();
                        }}
                        hitSlop={10}
                    >
                        <Text
                            style={[
                                styles.skipText,
                                { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium },
                            ]}
                        >
                            Skip All
                        </Text>
                    </Pressable>
                </View>

                <Text
                    style={[
                        styles.title,
                        { color: theme.colors.text, fontFamily: theme.fonts.bold },
                    ]}
                >
                    {mode === "ask"
                        ? `Is ${activity.title} the same time on all of those days?`
                        : mode === "per-day"
                        ? `Set each day for ${activity.title}`
                        : "Which day(s) are different?"}
                </Text>
            </View>

            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {mode === "ask" && (
                    <View style={{ gap: 14 }}>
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
                            style={[
                                styles.choiceCard,
                                {
                                    backgroundColor: theme.colors.primarySoft,
                                    borderColor: theme.colors.primary,
                                },
                            ]}
                        >
                            <View style={[styles.iconWrap, { backgroundColor: theme.colors.primary }]}>
                                <Ionicons name="checkmark" size={20} color={theme.colors.onPrimary} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text
                                    style={[
                                        styles.choiceTitle,
                                        { color: theme.colors.text, fontFamily: theme.fonts.bold },
                                    ]}
                                >
                                    Yes, same every day
                                </Text>
                                <Text
                                    style={[
                                        styles.choiceDesc,
                                        { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular },
                                    ]}
                                >
                                    {minutesToTime12h(mainSlot?.start ?? 540)} –{" "}
                                    {minutesToTime12h(
                                        ((mainSlot?.start ?? 540) + (mainSlot?.duration ?? 60)) % 1440
                                    )}
                                </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={18} color={theme.colors.primaryText} />
                        </Pressable>

                        <Pressable
                            onPress={() => {
                                Haptics.selectionAsync();
                                setMode("pick-diff");
                            }}
                            style={[
                                styles.choiceCard,
                                {
                                    backgroundColor: theme.colors.surface,
                                    borderColor: theme.colors.border,
                                },
                            ]}
                        >
                            <View
                                style={[
                                    styles.iconWrap,
                                    { backgroundColor: theme.colors.surfaceMuted },
                                ]}
                            >
                                <Ionicons name="options-outline" size={20} color={theme.colors.text} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text
                                    style={[
                                        styles.choiceTitle,
                                        { color: theme.colors.text, fontFamily: theme.fonts.bold },
                                    ]}
                                >
                                    A day is different
                                </Text>
                                <Text
                                    style={[
                                        styles.choiceDesc,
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
                                        style={[
                                            styles.dayChip,
                                            {
                                                backgroundColor: active
                                                    ? theme.colors.primary
                                                    : theme.colors.surface,
                                                borderColor: active
                                                    ? theme.colors.primary
                                                    : theme.colors.border,
                                            },
                                        ]}
                                    >
                                        <Text
                                            style={{
                                                color: active
                                                    ? theme.colors.onPrimary
                                                    : theme.colors.textSecondary,
                                                fontFamily: theme.fonts.bold,
                                                fontSize: 12,
                                            }}
                                        >
                                            {DAY_LABELS[d]}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </View>

                        <View
                            style={[
                                styles.toggleRow,
                                {
                                    backgroundColor: theme.colors.surface,
                                    borderColor: theme.colors.border,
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
                            <Switch value={notOnDay} onValueChange={setNotOnDay} />
                        </View>

                        {!notOnDay && (
                            <>
                                <View style={styles.timeTabRow}>
                                    <Pressable
                                        onPress={() => setTimeTab("start")}
                                        style={[
                                            styles.timeTab,
                                            {
                                                backgroundColor:
                                                    timeTab === "start"
                                                        ? theme.colors.primarySoft
                                                        : theme.colors.surfaceMuted,
                                                borderColor:
                                                    timeTab === "start"
                                                        ? theme.colors.primary
                                                        : theme.colors.border,
                                            },
                                        ]}
                                    >
                                        <Text style={{ fontSize: 11, color: theme.colors.textSecondary }}>
                                            Starts
                                        </Text>
                                        <Text
                                            style={{
                                                fontSize: 15,
                                                color: theme.colors.text,
                                                fontFamily: theme.fonts.bold,
                                            }}
                                        >
                                            {minutesToTime12h(diffStart)}
                                        </Text>
                                    </Pressable>

                                    <Pressable
                                        onPress={() => setTimeTab("end")}
                                        style={[
                                            styles.timeTab,
                                            {
                                                backgroundColor:
                                                    timeTab === "end"
                                                        ? theme.colors.primarySoft
                                                        : theme.colors.surfaceMuted,
                                                borderColor:
                                                    timeTab === "end"
                                                        ? theme.colors.primary
                                                        : theme.colors.border,
                                            },
                                        ]}
                                    >
                                        <Text style={{ fontSize: 11, color: theme.colors.textSecondary }}>
                                            Ends
                                        </Text>
                                        <Text
                                            style={{
                                                fontSize: 15,
                                                color: theme.colors.text,
                                                fontFamily: theme.fonts.bold,
                                            }}
                                        >
                                            {minutesToTime12h((diffStart + diffDur) % 1440)}
                                        </Text>
                                    </Pressable>
                                </View>

                                <View
                                    style={[
                                        styles.pickerWrap,
                                        { backgroundColor: theme.colors.surfaceMuted },
                                    ]}
                                >
                                    <InteractiveTimeCard
                                        time={minutesToTime12h(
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
                                        isSleepStep={false}
                                        isEmbedded={true}
                                    />
                                </View>
                            </>
                        )}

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
                    <View style={{ gap: 10 }}>
                        {allActDays.map((day, idx) => {
                            const slot = getSlotForDay(day);
                            const prevDay = idx > 0 ? allActDays[idx - 1] : null;
                            const prevSlot = prevDay !== null ? getSlotForDay(prevDay) : null;
                            const sStart = slot?.start ?? 9 * 60;
                            const sDur = slot?.duration ?? 60;

                            return (
                                <View
                                    key={day}
                                    style={[
                                        styles.perDayRow,
                                        {
                                            backgroundColor: theme.colors.surface,
                                            borderColor: theme.colors.border,
                                        },
                                    ]}
                                >
                                    <View style={{ flex: 1 }}>
                                        <Text
                                            style={{
                                                color: theme.colors.text,
                                                fontFamily: theme.fonts.bold,
                                                fontSize: 14,
                                            }}
                                        >
                                            {DAY_LABELS[day]}
                                        </Text>
                                        <Text
                                            style={{
                                                color: theme.colors.textSecondary,
                                                fontFamily: theme.fonts.regular,
                                                fontSize: 12.5,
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
                                            style={[
                                                styles.copyBtn,
                                                { backgroundColor: theme.colors.surfaceMuted },
                                            ]}
                                        >
                                            <Text
                                                style={{
                                                    color: theme.colors.primaryText,
                                                    fontFamily: theme.fonts.medium,
                                                    fontSize: 11.5,
                                                }}
                                            >
                                                Copy {DAY_LABELS[prevDay]}
                                            </Text>
                                        </Pressable>
                                    )}
                                </View>
                            );
                        })}
                    </View>
                )}
            </ScrollView>

            <View
                style={[
                    styles.bottomBar,
                    {
                        backgroundColor: theme.colors.surface,
                        borderTopColor: theme.colors.divider,
                    },
                ]}
            >
                <Pressable
                    style={[
                        styles.backBtn,
                        { borderColor: theme.colors.border, backgroundColor: theme.colors.surface },
                    ]}
                    onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        if (mode === "per-day") setMode("pick-diff");
                        else if (mode === "pick-diff" && activity.slots.length === 1) setMode("ask");
                        else onBack();
                    }}
                >
                    <Ionicons name="arrow-back" size={18} color={theme.colors.text} />
                    <Text style={[styles.backBtnText, { color: theme.colors.text, fontFamily: theme.fonts.bold }]}>
                        Back
                    </Text>
                </Pressable>

                {mode !== "ask" && (
                    <Pressable
                        style={[
                            styles.nextBtn,
                            {
                                backgroundColor: theme.colors.primary,
                                shadowColor: theme.colors.primary,
                            },
                        ]}
                        onPress={() => applySplit(true)}
                    >
                        <Text
                            style={[
                                styles.nextBtnText,
                                { color: theme.colors.onPrimary, fontFamily: theme.fonts.bold },
                            ]}
                        >
                            Looks good
                        </Text>
                        <Ionicons name="arrow-forward" size={18} color={theme.colors.onPrimary} />
                    </Pressable>
                )}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { paddingHorizontal: 22, paddingTop: 12, paddingBottom: 10 },
    headerTop: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        minHeight: 28,
        marginBottom: 8,
    },
    eyebrow: { fontSize: 12, letterSpacing: 1, textTransform: "uppercase" },
    skipText: { fontSize: 13 },
    title: { fontSize: 24, lineHeight: 30 },
    scrollContent: { paddingHorizontal: 22, paddingTop: 10, paddingBottom: 24 },
    choiceCard: {
        flexDirection: "row",
        alignItems: "center",
        padding: 18,
        borderRadius: themeTokens.borderRadius.xl,
        borderWidth: 1.5,
        gap: 14,
        minHeight: 84,
    },
    iconWrap: {
        width: 42,
        height: 42,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
    },
    choiceTitle: { fontSize: 16 },
    choiceDesc: { fontSize: 13, marginTop: 2 },
    daysRow: { flexDirection: "row", gap: 6 },
    dayChip: {
        flex: 1,
        height: 44,
        borderRadius: 10,
        borderWidth: 1.5,
        alignItems: "center",
        justifyContent: "center",
    },
    toggleRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: themeTokens.borderRadius.md,
        borderWidth: 1,
    },
    timeTabRow: { flexDirection: "row", gap: 8 },
    timeTab: {
        flex: 1,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: themeTokens.borderRadius.md,
        borderWidth: 1,
    },
    pickerWrap: { alignItems: "center", borderRadius: themeTokens.borderRadius.lg, paddingVertical: 8 },
    linkPair: { alignItems: "center", gap: 6 },
    perDayRow: {
        flexDirection: "row",
        alignItems: "center",
        padding: 14,
        borderRadius: themeTokens.borderRadius.md,
        borderWidth: 1,
        gap: 10,
    },
    copyBtn: {
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: themeTokens.borderRadius.full,
    },
    bottomBar: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingHorizontal: 20,
        paddingVertical: 14,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
    backBtn: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        paddingHorizontal: 16,
        height: 50,
        borderRadius: themeTokens.borderRadius.md,
        borderWidth: 1,
    },
    backBtnText: { fontSize: 15 },
    nextBtn: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        height: 50,
        borderRadius: themeTokens.borderRadius.md,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.18,
        shadowRadius: 8,
        elevation: 3,
    },
    nextBtnText: { fontSize: 15 },
});
