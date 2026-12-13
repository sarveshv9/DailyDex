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
import { G2View } from "../ui/G2View";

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
                    title={`Which days do you do ${activity.title}?`}
                    icon="calendar-outline"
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
                            borderColor: theme.colors.divider,
                        },
                        cardElevation,
                    ]}
                >
                    <View style={styles.cardBody}>
                        <Text
                            style={[
                                styles.sectionLabel,
                                { color: theme.colors.textSecondary, fontFamily: theme.fonts.bold },
                            ]}
                        >
                            Weekly rhythm
                        </Text>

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
                                                    ? theme.colors.primary
                                                    : "transparent",
                                            },
                                            pressed && { transform: [{ scale: 0.96 }, { translateY: 1 }] },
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
                                    <Pressable
                                        key={c.day}
                                        onPress={() => toggleDay(c.day)}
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
                                        accessibilityLabel={c.label}
                                    >
                                        <Text
                                            style={[
                                                styles.dayTileLetter,
                                                {
                                                    color: active
                                                        ? theme.colors.primaryText
                                                        : theme.colors.textSecondary,
                                                    fontFamily: theme.fonts.bold,
                                                },
                                            ]}
                                        >
                                            {c.short}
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
                                { backgroundColor: theme.colors.primarySoft },
                            ]}
                        >
                            <Ionicons
                                name="repeat-outline"
                                size={18}
                                color={theme.colors.primaryText}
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
                                            ? theme.colors.primarySoft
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
                                                ? theme.colors.primaryText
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
                                            ? theme.colors.primarySoft
                                            : theme.colors.surface,
                                        borderColor: active
                                            ? theme.colors.primary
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
                                                },
                                            ]}
                                        >
                                            <Text
                                                style={{
                                                    color: active
                                                        ? theme.colors.onPrimary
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
                        style={styles.sheetDoneBtn}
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
        borderWidth: 1.5,
        borderBottomWidth: 4,
        overflow: "hidden",
    },
    cardBody: {
        padding: 18,
        gap: 12,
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
    dayTileLetter: { fontSize: 13 },
    dayTileIndicator: {
        width: 16,
        height: 16,
        borderRadius: 999,
        alignItems: "center",
        justifyContent: "center",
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
