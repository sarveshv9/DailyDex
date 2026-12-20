import React, { useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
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
import { Button } from "../ui/Button";
import { SetupBottomBar } from "./SetupBottomBar";
import { SetupStepHeader } from "./SetupStepHeader";
import { getSetupCardShadow, getSetupTaskAccent } from "./setupStyles";
import { G2View } from "../ui/G2View";
import { PressableScale } from "../ui/PressableScale";
import { getRoutineIcon } from "../../utils/utils";

const DAY_CHIPS: Array<{ day: DayIndex; short: string; label: string }> = [
    { day: 1, short: "M", label: "Mon" },
    { day: 2, short: "T", label: "Tue" },
    { day: 3, short: "W", label: "Wed" },
    { day: 4, short: "T", label: "Thu" },
    { day: 5, short: "F", label: "Fri" },
    { day: 6, short: "S", label: "Sat" },
    { day: 0, short: "S", label: "Sun" },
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
    const taskAccent = getSetupTaskAccent(theme, activity.imageKey, activity.title);
    const actColor = taskAccent.text;
    const actSoftBg = taskAccent.soft;
    const actIcon = getRoutineIcon(activity.imageKey || "sparkles");

    const cardElevation = getSetupCardShadow(theme.isDarkMode, theme.colors.shadow, "md");

    return (
        <View style={styles.container}>
            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                <SetupStepHeader
                    eyebrow={`${activity.title} · ${activityIndex + 1} of ${totalActivities}`}
                    title={`Which days do you do ${activity.title}?`}
                    icon={actIcon}
                    accentColor={actColor}
                    accentSoftColor={actSoftBg}
                    gradientHero={true}
                    onSkip={() => {
                        Haptics.softAsync();
                        onSkipAll();
                    }}
                    skipLabel="Skip All"
                />

                <G2View
                    style={[
                        styles.sectionCard,
                        {
                            backgroundColor: theme.colors.surface,
                        },
                        cardElevation,
                    ]}
                >
                    <View style={styles.cardBody}>
                        <View style={styles.cardHeaderRow}>
                            <Text
                                style={[
                                    styles.sectionLabel,
                                    { color: theme.colors.textSecondary, fontFamily: theme.fonts.bold },
                                ]}
                            >
                                Weekly rhythm
                            </Text>
                            <View style={[styles.countPill, { backgroundColor: actSoftBg }]}>
                                <Text style={[styles.countPillText, { color: actColor, fontFamily: theme.fonts.bold }]}>
                                    {(() => {
                                        const isAll = selectedDays.length === 7;
                                        const isWeekdays =
                                            selectedDays.length === WEEKDAYS.length &&
                                            WEEKDAYS.every((d) => selectedDays.includes(d));
                                        const isWeekends =
                                            selectedDays.length === WEEKENDS.length &&
                                            WEEKENDS.every((d) => selectedDays.includes(d));
                                        if (isAll) return "7/7 · Every day";
                                        if (isWeekdays) return "5/7 · Weekday rhythm";
                                        if (isWeekends) return "2/7 · Weekend ritual";
                                        if (selectedDays.length === 0) return "Pick at least 1 day";
                                        return `${selectedDays.length}/7 days`;
                                    })()}
                                </Text>
                            </View>
                        </View>

                        {/* Segmented Preset Pill Bar */}
                        <View
                            style={[
                                styles.segmentedBar,
                                { backgroundColor: theme.colors.surfaceMuted },
                            ]}
                        >
                            {[
                                { label: "Every day", days: [...ALL_DAYS] },
                                { label: "Weekdays", days: [...WEEKDAYS] },
                                { label: "Weekends", days: [...WEEKENDS] },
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
                                        style={({ pressed }) => [
                                            styles.segmentBtn,
                                            {
                                                backgroundColor: isMatch
                                                    ? actColor
                                                    : "transparent",
                                            },
                                            pressed && { transform: [{ scale: 0.96 }] },
                                        ]}
                                        accessibilityRole="button"
                                        accessibilityState={{ selected: isMatch }}
                                    >
                                        <Text
                                            style={[
                                                styles.segmentText,
                                                {
                                                    color: isMatch
                                                        ? theme.colors.onPrimary
                                                        : theme.colors.textSecondary,
                                                    fontFamily: isMatch
                                                        ? theme.fonts.bold
                                                        : theme.fonts.medium,
                                                },
                                            ]}
                                            numberOfLines={1}
                                        >
                                            {preset.label}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </View>

                        {/* 7-Column Tall Tactile Calendar Day Tiles */}
                        <View style={styles.daysRow}>
                            {DAY_CHIPS.map((c) => {
                                const active = selectedDays.includes(c.day);
                                return (
                                    <PressableScale
                                        key={c.day}
                                        scaleTo={0.93}
                                        onPress={() => toggleDay(c.day)}
                                        style={styles.dayTileWrap}
                                        contentStyle={[
                                            styles.dayTile,
                                            {
                                                backgroundColor: active
                                                    ? actSoftBg
                                                    : theme.colors.surfaceMuted,
                                            },
                                        ]}
                                        accessibilityRole="checkbox"
                                        accessibilityState={{ checked: active }}
                                        accessibilityLabel={c.label}
                                    >
                                        <Text
                                            style={[
                                                styles.dayTileLetter,
                                                {
                                                    color: active
                                                        ? actColor
                                                        : theme.colors.textSecondary,
                                                    fontFamily: theme.fonts.bold,
                                                },
                                            ]}
                                        >
                                            {c.short}
                                        </Text>
                                        <View
                                            style={[
                                                styles.dayTileBar,
                                                {
                                                    height: active ? 18 : 6,
                                                    backgroundColor: active
                                                        ? actColor
                                                        : theme.colors.divider,
                                                },
                                            ]}
                                        />
                                    </PressableScale>
                                );
                            })}
                        </View>
                    </View>

                    <View
                        style={[
                            styles.divider,
                            { backgroundColor: theme.colors.divider },
                        ]}
                    />

                    {/* Repeat Cadence Settings-Style Row */}
                    <Pressable
                        onPress={() => {
                            Haptics.selectionAsync();
                            setRepeatSheetOpen(true);
                        }}
                        style={({ pressed }) => [
                            styles.cadenceRow,
                            { opacity: pressed ? 0.7 : 1 },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel="Repeat cadence"
                    >
                        <G2View
                            style={[
                                styles.iconTile,
                                { backgroundColor: theme.colors.surfaceMuted },
                            ]}
                        >
                            <Ionicons
                                name="repeat-outline"
                                size={18}
                                color={theme.colors.textSecondary}
                            />
                        </G2View>
                        <Text
                            style={[
                                styles.cadenceLabel,
                                { color: theme.colors.text, fontFamily: theme.fonts.medium },
                            ]}
                        >
                            How often?
                        </Text>
                        <View
                            style={[
                                styles.cadencePill,
                                {
                                    backgroundColor:
                                        repeat.everyNWeeks > 1
                                            ? taskAccent.soft
                                            : theme.colors.surfaceMuted,
                                },
                            ]}
                        >
                            <Text
                                style={[
                                    styles.cadencePillText,
                                    {
                                        color:
                                            repeat.everyNWeeks > 1
                                                ? taskAccent.text
                                                : theme.colors.textSecondary,
                                        fontFamily: theme.fonts.bold,
                                    },
                                ]}
                            >
                                {repeat.everyNWeeks > 1
                                    ? `Every ${repeat.everyNWeeks} wks`
                                    : "Every week"}
                            </Text>
                        </View>
                        <Ionicons
                            name="chevron-forward"
                            size={16}
                            color={theme.colors.textSecondary}
                        />
                    </Pressable>
                </G2View>

                <View style={styles.linksArea}>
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

            <SetupBottomBar
                onBack={onBack}
                onNext={() => {
                    const confirmed = updatePrimarySlot(selectedDays);
                    onContinue(confirmed);
                }}
                nextDisabled={!canContinue}
                accentColor={taskAccent.fill}
                accentTextColor={taskAccent.onFill}
            />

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
                                style={({ pressed }) => [
                                    styles.repeatOption,
                                    {
                                        backgroundColor: active
                                            ? taskAccent.soft
                                            : theme.colors.surface,
                                        borderColor: active
                                            ? taskAccent.text
                                            : theme.colors.divider,
                                    },
                                    pressed && { transform: [{ translateY: 2 }] },
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.repeatOptionText,
                                        {
                                            color: active
                                                ? taskAccent.text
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
                                    <Ionicons name="checkmark" size={18} color={taskAccent.text} />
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
                                                        ? taskAccent.fill
                                                        : theme.colors.surfaceMuted,
                                                },
                                            ]}
                                        >
                                            <Text
                                                style={{
                                                    color: active
                                                        ? taskAccent.onFill
                                                        : theme.colors.text,
                                                    fontFamily: theme.fonts.bold,
                                                    fontSize: 12,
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

                    <Button
                        title="Done"
                        variant="primary"
                        size="lg"
                        fullWidth
                        onPress={() => setRepeatSheetOpen(false)}
                        style={[styles.sheetDoneBtn, { backgroundColor: taskAccent.fill }]}
                        textStyle={{ color: taskAccent.onFill }}
                    />
                </View>
            </ModalSheet>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    scrollContent: { paddingHorizontal: 22, paddingTop: 12, paddingBottom: 24, gap: 16 },
    sectionCard: {
        borderRadius: 24,
        borderCurve: "continuous",
    },
    cardBody: {
        padding: 18,
        gap: 12,
    },
    cardHeaderRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    countPill: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 999,
    },
    countPillText: {
        fontSize: 12,
    },
    sectionLabel: {
        fontSize: 13,
    },
    segmentedBar: {
        flexDirection: "row",
        padding: 4,
        borderRadius: 999,
        gap: 4,
    },
    segmentBtn: {
        flex: 1,
        height: 38,
        borderRadius: 999,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 8,
    },
    segmentText: {
        fontSize: 12,
    },
    daysRow: { flexDirection: "row", gap: 6 },
    dayTileWrap: {
        flex: 1,
    },
    dayTile: {
        width: "100%",
        height: 66,
        borderRadius: 18,
        borderCurve: "continuous",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
    },
    dayTileLetter: { fontSize: 13 },
    dayTileBar: {
        width: 14,
        borderRadius: 999,
    },
    divider: {
        height: StyleSheet.hairlineWidth,
        width: "100%",
    },
    cadenceRow: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 18,
        paddingVertical: 14,
        gap: 12,
    },
    iconTile: {
        width: 36,
        height: 36,
        borderRadius: 12,
        borderCurve: "continuous",
        alignItems: "center",
        justifyContent: "center",
    },
    cadenceLabel: {
        flex: 1,
        fontSize: 14,
    },
    cadencePill: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 999,
    },
    cadencePillText: {
        fontSize: 12,
    },
    linksArea: { gap: 12, alignItems: "center", paddingTop: 4 },
    quietLink: { paddingVertical: 6, paddingHorizontal: 10 },
    quietLinkText: { fontSize: 14, textDecorationLine: "underline" },
    sheetBody: { gap: 10, paddingBottom: 8 },
    repeatOption: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 14,
        height: 50,
        borderRadius: 18,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderBottomWidth: 4,
    },
    repeatOptionText: { fontSize: 14 },
    anchorBox: { gap: 8, marginTop: 4 },
    anchorLabel: { fontSize: 13 },
    anchorRow: { flexDirection: "row", gap: 8 },
    anchorPill: {
        flex: 1,
        height: 40,
        borderRadius: themeTokens.borderRadius.full,
        borderWidth: 0,
        alignItems: "center",
        justifyContent: "center",
    },
    sheetDoneBtn: {
        marginTop: 6,
    },
});
