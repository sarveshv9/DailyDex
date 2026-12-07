import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { themeTokens } from "../../constants/themeTokens";
import * as Haptics from "../../utils/haptics";
import {
    ALL_DAYS,
    DayIndex,
    DraftActivity,
    WEEKDAYS,
    WEEKENDS,
} from "../../utils/setupDraft";
import { ModalSheet } from "../ui/ModalSheet";

const DAY_CHIPS: Array<{ day: DayIndex; label: string }> = [
    { day: 1, label: "Mon" },
    { day: 2, label: "Tue" },
    { day: 3, label: "Wed" },
    { day: 4, label: "Thu" },
    { day: 5, label: "Fri" },
    { day: 6, label: "Sat" },
    { day: 0, label: "Sun" },
];

interface StepActivityDaysProps {
    activity: DraftActivity;
    activityIndex: number;
    totalActivities: number;
    onUpdateActivity: (updated: DraftActivity) => void;
    onRemoveActivity: () => void;
    onContinue: (updated: DraftActivity) => void;
    onBack: () => void;
    onSkipAll: () => void;
}

export function StepActivityDays({
    activity,
    activityIndex,
    totalActivities,
    onUpdateActivity,
    onRemoveActivity,
    onContinue,
    onBack,
    onSkipAll,
}: StepActivityDaysProps) {
    const { theme } = useTheme();
    const [repeatSheetOpen, setRepeatSheetOpen] = useState(false);

    const primarySlot = activity.slots[0];
    const selectedDays = primarySlot?.days ?? [];
    const repeat = primarySlot?.repeat ?? { everyNWeeks: 1 as const, anchorWeek: 0 };

    const updatePrimarySlot = (
        days: DayIndex[],
        nextRepeat = repeat
    ): DraftActivity => {
        const updated: DraftActivity = {
            ...activity,
            slots: activity.slots.map((s, idx) =>
                idx === 0 ? { ...s, days, repeat: nextRepeat } : s
            ),
            fieldStatus: {
                ...activity.fieldStatus,
                days: "user-confirmed",
            },
        };
        onUpdateActivity(updated);
        return updated;
    };

    const toggleDay = (d: DayIndex) => {
        Haptics.selectionAsync();
        const next = selectedDays.includes(d)
            ? selectedDays.filter((x) => x !== d)
            : [...selectedDays, d];
        updatePrimarySlot(next);
    };

    const canContinue = selectedDays.length > 0;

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
                        accessibilityRole="button"
                        accessibilityLabel="Skip setup"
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
                    Which days do you do {activity.title}?
                </Text>
            </View>

            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {/* Presets */}
                <View style={styles.presetRow}>
                    {[
                        { label: "Weekdays", days: [...WEEKDAYS] },
                        { label: "Weekends", days: [...WEEKENDS] },
                        { label: "Every day", days: [...ALL_DAYS] },
                    ].map((preset) => {
                        const isMatch =
                            preset.days.length === selectedDays.length &&
                            preset.days.every((d) => selectedDays.includes(d));
                        return (
                            <Pressable
                                key={preset.label}
                                onPress={() => {
                                    Haptics.selectionAsync();
                                    updatePrimarySlot(preset.days);
                                }}
                                style={[
                                    styles.presetPill,
                                    {
                                        backgroundColor: isMatch
                                            ? theme.colors.primarySoft
                                            : theme.colors.surface,
                                        borderColor: isMatch
                                            ? theme.colors.primary
                                            : theme.colors.border,
                                    },
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.presetText,
                                        {
                                            color: isMatch
                                                ? theme.colors.primaryText
                                                : theme.colors.text,
                                            fontFamily: isMatch
                                                ? theme.fonts.bold
                                                : theme.fonts.medium,
                                        },
                                    ]}
                                >
                                    {preset.label}
                                </Text>
                            </Pressable>
                        );
                    })}
                </View>

                {/* Day chips */}
                <View style={styles.daysRow}>
                    {DAY_CHIPS.map((c) => {
                        const active = selectedDays.includes(c.day);
                        return (
                            <Pressable
                                key={c.day}
                                onPress={() => toggleDay(c.day)}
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
                                accessibilityRole="checkbox"
                                accessibilityState={{ checked: active }}
                                accessibilityLabel={c.label}
                            >
                                <Text
                                    style={[
                                        styles.dayChipText,
                                        {
                                            color: active
                                                ? theme.colors.onPrimary
                                                : theme.colors.textSecondary,
                                            fontFamily: theme.fonts.bold,
                                        },
                                    ]}
                                >
                                    {c.label}
                                </Text>
                            </Pressable>
                        );
                    })}
                </View>

                <View style={styles.linksArea}>
                    <Pressable
                        onPress={() => {
                            Haptics.selectionAsync();
                            setRepeatSheetOpen(true);
                        }}
                        hitSlop={8}
                        style={styles.quietLink}
                    >
                        <Text
                            style={[
                                styles.quietLinkText,
                                { color: theme.colors.primaryText, fontFamily: theme.fonts.medium },
                            ]}
                        >
                            {repeat.everyNWeeks > 1
                                ? `Repeats every ${repeat.everyNWeeks} weeks`
                                : "Doesn't repeat every week?"}
                        </Text>
                    </Pressable>

                    <Pressable
                        onPress={() => {
                            Haptics.softAsync();
                            onRemoveActivity();
                        }}
                        hitSlop={8}
                        style={styles.quietLink}
                    >
                        <Text
                            style={[
                                styles.quietLinkText,
                                { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium },
                            ]}
                        >
                            I don&apos;t do this
                        </Text>
                    </Pressable>
                </View>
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
                        onBack();
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Back"
                >
                    <Ionicons name="arrow-back" size={18} color={theme.colors.text} />
                    <Text
                        style={[
                            styles.backBtnText,
                            { color: theme.colors.text, fontFamily: theme.fonts.bold },
                        ]}
                    >
                        Back
                    </Text>
                </Pressable>

                <Pressable
                    style={[
                        styles.nextBtn,
                        {
                            backgroundColor: canContinue
                                ? theme.colors.primary
                                : theme.colors.surfaceMuted,
                            shadowColor: theme.colors.primary,
                            shadowOpacity: canContinue ? 0.18 : 0,
                        },
                    ]}
                    disabled={!canContinue}
                    onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        const confirmed = updatePrimarySlot(selectedDays);
                        onContinue(confirmed);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Continue"
                >
                    <Text
                        style={[
                            styles.nextBtnText,
                            {
                                color: canContinue
                                    ? theme.colors.onPrimary
                                    : theme.colors.textSecondary,
                                fontFamily: theme.fonts.bold,
                            },
                        ]}
                    >
                        Continue
                    </Text>
                    <Ionicons
                        name="arrow-forward"
                        size={18}
                        color={canContinue ? theme.colors.onPrimary : theme.colors.textSecondary}
                    />
                </Pressable>
            </View>

            <ModalSheet
                visible={repeatSheetOpen}
                onClose={() => setRepeatSheetOpen(false)}
                title="Repeat cadence"
                subtitle={`How often does ${activity.title} happen?`}
            >
                <View style={styles.sheetBody}>
                    {([1, 2, 3, 4] as const).map((n) => {
                        const active = repeat.everyNWeeks === n;
                        const label =
                            n === 1
                                ? "Every week (default)"
                                : n === 2
                                ? "Every other week"
                                : `Every ${n} weeks`;
                        return (
                            <Pressable
                                key={n}
                                onPress={() => {
                                    Haptics.selectionAsync();
                                    updatePrimarySlot(selectedDays, {
                                        everyNWeeks: n,
                                        anchorWeek: 0,
                                    });
                                }}
                                style={[
                                    styles.repeatOption,
                                    {
                                        backgroundColor: active
                                            ? theme.colors.primarySoft
                                            : theme.colors.surfaceMuted,
                                        borderColor: active
                                            ? theme.colors.primary
                                            : theme.colors.border,
                                    },
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.repeatOptionText,
                                        {
                                            color: active
                                                ? theme.colors.primaryText
                                                : theme.colors.text,
                                            fontFamily: active
                                                ? theme.fonts.bold
                                                : theme.fonts.medium,
                                        },
                                    ]}
                                >
                                    {label}
                                </Text>
                                {active && (
                                    <Ionicons name="checkmark" size={18} color={theme.colors.primary} />
                                )}
                            </Pressable>
                        );
                    })}

                    {repeat.everyNWeeks > 1 && (
                        <View style={styles.anchorBox}>
                            <Text
                                style={[
                                    styles.anchorLabel,
                                    { color: theme.colors.textSecondary, fontFamily: theme.fonts.bold },
                                ]}
                            >
                                Which week is this one?
                            </Text>
                            <View style={styles.anchorRow}>
                                {Array.from({ length: repeat.everyNWeeks }).map((_, wIdx) => {
                                    const active = (repeat.anchorWeek ?? 0) === wIdx;
                                    return (
                                        <Pressable
                                            key={wIdx}
                                            onPress={() => {
                                                Haptics.selectionAsync();
                                                updatePrimarySlot(selectedDays, {
                                                    everyNWeeks: repeat.everyNWeeks,
                                                    anchorWeek: wIdx,
                                                });
                                            }}
                                            style={[
                                                styles.anchorPill,
                                                {
                                                    backgroundColor: active
                                                        ? theme.colors.primary
                                                        : theme.colors.surfaceMuted,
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
                                                        : theme.colors.text,
                                                    fontFamily: theme.fonts.bold,
                                                    fontSize: 12.5,
                                                }}
                                            >
                                                Week {wIdx + 1}
                                            </Text>
                                        </Pressable>
                                    );
                                })}
                            </View>
                        </View>
                    )}

                    <Pressable
                        onPress={() => setRepeatSheetOpen(false)}
                        style={[styles.sheetDoneBtn, { backgroundColor: theme.colors.primary }]}
                    >
                        <Text
                            style={{
                                color: theme.colors.onPrimary,
                                fontFamily: theme.fonts.bold,
                                fontSize: 15,
                            }}
                        >
                            Done
                        </Text>
                    </Pressable>
                </View>
            </ModalSheet>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { paddingHorizontal: 22, paddingTop: 12, paddingBottom: 12 },
    headerTop: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        minHeight: 28,
        marginBottom: 8,
    },
    eyebrow: { fontSize: 12, letterSpacing: 1, textTransform: "uppercase" },
    skipText: { fontSize: 13 },
    title: { fontSize: 25, lineHeight: 32 },
    scrollContent: { paddingHorizontal: 22, paddingTop: 10, paddingBottom: 24, gap: 18 },
    presetRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    presetPill: {
        paddingHorizontal: 14,
        paddingVertical: 10,
        minHeight: 44,
        borderRadius: themeTokens.borderRadius.full,
        borderWidth: 1.5,
        justifyContent: "center",
    },
    presetText: { fontSize: 13 },
    daysRow: { flexDirection: "row", gap: 6 },
    dayChip: {
        flex: 1,
        height: 46,
        borderRadius: 12,
        borderWidth: 1.5,
        alignItems: "center",
        justifyContent: "center",
    },
    dayChipText: { fontSize: 12 },
    linksArea: { gap: 12, alignItems: "center", paddingTop: 8 },
    quietLink: { paddingVertical: 6, paddingHorizontal: 10 },
    quietLinkText: { fontSize: 13.5, textDecorationLine: "underline" },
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
        shadowRadius: 8,
        elevation: 3,
    },
    nextBtnText: { fontSize: 15 },
    sheetBody: { gap: 10, paddingBottom: 8 },
    repeatOption: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 14,
        height: 48,
        borderRadius: themeTokens.borderRadius.md,
        borderWidth: 1.5,
    },
    repeatOptionText: { fontSize: 14 },
    anchorBox: { gap: 8, marginTop: 4 },
    anchorLabel: { fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5 },
    anchorRow: { flexDirection: "row", gap: 8 },
    anchorPill: {
        flex: 1,
        height: 40,
        borderRadius: themeTokens.borderRadius.md,
        borderWidth: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    sheetDoneBtn: {
        height: 48,
        borderRadius: themeTokens.borderRadius.md,
        alignItems: "center",
        justifyContent: "center",
        marginTop: 6,
    },
});
