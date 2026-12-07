import React, { useState } from "react";
import {
    Pressable,
    ScrollView,
    StyleSheet,
    Switch,
    Text,
    TextInput,
    View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { getCategoryColor, getSoftTint } from "../../constants/categoryColors";
import { themeTokens } from "../../constants/themeTokens";
import * as Haptics from "../../utils/haptics";
import { getRoutineIcon } from "../../utils/utils";
import {
    ALL_DAYS,
    DayIndex,
    DraftActivity,
    minutesToTime12h,
    SetupDraft,
    timeStrToMinutes,
} from "../../utils/setupDraft";
import { formatDuration } from "../../utils/timeMath";
import { InteractiveTimeCard } from "../SetupTimeSteps";
import { formatActivitySummaryLine } from "./StepActivityRecap";

const WEEKDAYS_ORDER: Array<{ label: string; day: DayIndex }> = [
    { label: "Mon", day: 1 },
    { label: "Tue", day: 2 },
    { label: "Wed", day: 3 },
    { label: "Thu", day: 4 },
    { label: "Fri", day: 5 },
    { label: "Sat", day: 6 },
    { label: "Sun", day: 0 },
];

const DURATION_CHOICES = [15, 30, 60, 120, 240, 480];

interface StepReviewProps {
    draft: SetupDraft;
    onChangeDraft: (next: SetupDraft) => void;
    onOpenAddHabit: () => void;
    onContinue: () => void;
    onBack: () => void;
    onSkipAll: () => void;
}

export function StepReview({
    draft,
    onChangeDraft,
    onOpenAddHabit,
    onContinue,
    onBack,
    onSkipAll,
}: StepReviewProps) {
    const { theme } = useTheme();
    const [expandedId, setExpandedId] = useState<string | null>(null);

    const wakeStr = minutesToTime12h(draft.dayProfile.default.wake);
    const sleepStr = minutesToTime12h(draft.dayProfile.default.sleep);

    const updateActivity = (id: string, updater: (act: DraftActivity) => DraftActivity) => {
        onChangeDraft({
            ...draft,
            activities: draft.activities.map((a) => (a.id === id ? updater(a) : a)),
        });
    };

    const removeActivity = (id: string) => {
        onChangeDraft({
            ...draft,
            activities: draft.activities.filter((a) => a.id !== id),
        });
    };

    return (
        <View style={{ flex: 1 }}>
            <View style={styles.header}>
                <View style={styles.headerTop}>
                    <Text
                        style={[
                            styles.eyebrow,
                            { color: theme.colors.primaryText, fontFamily: theme.fonts.bold },
                        ]}
                    >
                        REVIEW · FINALIZE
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
                    Your Zen Schedule
                </Text>
                <Text
                    style={[
                        styles.subtitle,
                        { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular },
                    ]}
                >
                    Grouped by activity. Tap Edit on any card if you want to adjust details.
                </Text>
            </View>

            <ScrollView
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
            >
                {/* Wake & Sleep Anchor Summary Card */}
                <View
                    style={[
                        styles.anchorSummary,
                        { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                    ]}
                >
                    <View style={styles.anchorRow}>
                        <Ionicons name="sunny-outline" size={18} color={theme.colors.warning} />
                        <Text style={{ flex: 1, color: theme.colors.text, fontFamily: theme.fonts.bold, fontSize: 14 }}>
                            Wake Up: {wakeStr}
                        </Text>
                        <Ionicons name="moon-outline" size={17} color={theme.colors.primary} />
                        <Text style={{ color: theme.colors.text, fontFamily: theme.fonts.bold, fontSize: 14 }}>
                            Sleep: {sleepStr}
                        </Text>
                    </View>
                    {draft.dayProfile.overrides.length > 0 && (
                        <Text style={{ color: theme.colors.textSecondary, fontSize: 12, marginTop: 4 }}>
                            +{draft.dayProfile.overrides.length} custom day schedule
                            {draft.dayProfile.overrides.length > 1 ? "s" : ""}
                        </Text>
                    )}
                </View>

                <View style={styles.list}>
                    {draft.activities.map((act) => {
                        const isOpen = expandedId === act.id;
                        const primarySlot = act.slots[0];
                        const duration = primarySlot?.duration ?? 30;
                        const days = primarySlot?.days ?? ALL_DAYS;
                        const accentColor =
                            getCategoryColor(act.imageKey, theme.isDarkMode) ||
                            theme.colors.primary;

                        return (
                            <View
                                key={act.id}
                                style={[
                                    styles.card,
                                    {
                                        backgroundColor: theme.colors.surface,
                                        borderColor: isOpen
                                            ? theme.colors.primary
                                            : theme.colors.border,
                                    },
                                ]}
                            >
                                <View style={styles.cardTop}>
                                    <View style={styles.cardLeft}>
                                        <View
                                            style={[
                                                styles.cardIconWrap,
                                                {
                                                    backgroundColor: getSoftTint(
                                                        accentColor,
                                                        theme.isDarkMode ? "dark" : "light"
                                                    ),
                                                },
                                            ]}
                                        >
                                            <Ionicons
                                                name={getRoutineIcon(act.imageKey)}
                                                size={20}
                                                color={accentColor}
                                            />
                                        </View>
                                        <View style={{ flex: 1 }}>
                                            <Text
                                                style={[
                                                    styles.cardTask,
                                                    { color: theme.colors.text, fontFamily: theme.fonts.bold },
                                                ]}
                                                numberOfLines={1}
                                            >
                                                {act.title}
                                            </Text>
                                            <Text
                                                style={[
                                                    styles.cardMeta,
                                                    {
                                                        color: theme.colors.textSecondary,
                                                        fontFamily: theme.fonts.medium,
                                                    },
                                                ]}
                                                numberOfLines={2}
                                            >
                                                {formatActivitySummaryLine(act)}
                                            </Text>
                                        </View>
                                    </View>

                                    <Pressable
                                        onPress={() => {
                                            Haptics.selectionAsync();
                                            setExpandedId(isOpen ? null : act.id);
                                        }}
                                        style={[
                                            styles.editBtn,
                                            {
                                                backgroundColor: isOpen
                                                    ? theme.colors.primarySoft
                                                    : theme.colors.surfaceMuted,
                                            },
                                        ]}
                                    >
                                        <Text
                                            style={{
                                                color: isOpen
                                                    ? theme.colors.primaryText
                                                    : theme.colors.textSecondary,
                                                fontFamily: theme.fonts.bold,
                                                fontSize: 12,
                                            }}
                                        >
                                            {isOpen ? "Done" : "Edit"}
                                        </Text>
                                    </Pressable>
                                </View>

                                {isOpen && primarySlot && (
                                    <View style={styles.expanded}>
                                        <View style={[styles.divider, { backgroundColor: theme.colors.divider }]} />

                                        <Text style={[styles.expandedLabel, { color: theme.colors.textSecondary, fontFamily: theme.fonts.bold }]}>
                                            Start Time
                                        </Text>
                                        <View style={[styles.timePickerWrap, { backgroundColor: theme.colors.surfaceMuted }]}>
                                            <InteractiveTimeCard
                                                time={minutesToTime12h(primarySlot.start)}
                                                onChange={(val: string) =>
                                                    updateActivity(act.id, (a) => ({
                                                        ...a,
                                                        slots: a.slots.map((s, idx) =>
                                                            idx === 0
                                                                ? { ...s, start: timeStrToMinutes(val) }
                                                                : s
                                                        ),
                                                    }))
                                                }
                                                isSleepStep={false}
                                                isEmbedded={true}
                                            />
                                        </View>

                                        <Text style={[styles.expandedLabel, { color: theme.colors.textSecondary, fontFamily: theme.fonts.bold, marginTop: 14 }]}>
                                            Duration ({formatDuration(duration)})
                                        </Text>
                                        <View style={styles.durationPillsRow}>
                                            {DURATION_CHOICES.map((mins) => {
                                                const active = duration === mins;
                                                return (
                                                    <Pressable
                                                        key={mins}
                                                        onPress={() =>
                                                            updateActivity(act.id, (a) => ({
                                                                ...a,
                                                                slots: a.slots.map((s, idx) =>
                                                                    idx === 0 ? { ...s, duration: mins } : s
                                                                ),
                                                            }))
                                                        }
                                                        style={[
                                                            styles.durationPill,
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
                                                                    : theme.colors.textSecondary,
                                                                fontFamily: theme.fonts.bold,
                                                                fontSize: 12,
                                                            }}
                                                        >
                                                            {formatDuration(mins)}
                                                        </Text>
                                                    </Pressable>
                                                );
                                            })}
                                        </View>

                                        <Text style={[styles.expandedLabel, { color: theme.colors.textSecondary, fontFamily: theme.fonts.bold, marginTop: 14 }]}>
                                            Days of Week
                                        </Text>
                                        <View style={styles.daysRow}>
                                            {WEEKDAYS_ORDER.map((wd) => {
                                                const active = days.includes(wd.day);
                                                return (
                                                    <Pressable
                                                        key={wd.day}
                                                        onPress={() => {
                                                            if (active && days.length <= 1) return;
                                                            const nextDays = active
                                                                ? days.filter((d) => d !== wd.day)
                                                                : [...days, wd.day];
                                                            updateActivity(act.id, (a) => ({
                                                                ...a,
                                                                slots: a.slots.map((s, idx) =>
                                                                    idx === 0 ? { ...s, days: nextDays } : s
                                                                ),
                                                            }));
                                                        }}
                                                        style={[
                                                            styles.dayChip,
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
                                                                    : theme.colors.textSecondary,
                                                                fontFamily: theme.fonts.bold,
                                                                fontSize: 11,
                                                            }}
                                                        >
                                                            {wd.label}
                                                        </Text>
                                                    </Pressable>
                                                );
                                            })}
                                        </View>

                                        <View style={styles.flexRow}>
                                            <Text style={{ color: theme.colors.text, fontFamily: theme.fonts.medium, fontSize: 13 }}>
                                                Flexible (can move if clashes)
                                            </Text>
                                            <Switch
                                                value={act.flexibility === "flexible"}
                                                onValueChange={(v) =>
                                                    updateActivity(act.id, (a) => ({
                                                        ...a,
                                                        flexibility: v ? "flexible" : "fixed",
                                                    }))
                                                }
                                            />
                                        </View>

                                        <Text style={[styles.expandedLabel, { color: theme.colors.textSecondary, fontFamily: theme.fonts.bold, marginTop: 10 }]}>
                                            Notes (optional)
                                        </Text>
                                        <TextInput
                                            style={[
                                                styles.notesInput,
                                                {
                                                    backgroundColor: theme.colors.surfaceMuted,
                                                    borderColor: theme.colors.border,
                                                    color: theme.colors.text,
                                                    fontFamily: theme.fonts.regular,
                                                },
                                            ]}
                                            value={act.description ?? ""}
                                            onChangeText={(v) =>
                                                updateActivity(act.id, (a) => ({ ...a, description: v }))
                                            }
                                            placeholder="Add intention or instructions…"
                                            placeholderTextColor={theme.colors.textSecondary}
                                            multiline
                                        />

                                        <Pressable
                                            style={[styles.removeBtn, { backgroundColor: theme.colors.dangerSoft }]}
                                            onPress={() => {
                                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                                setExpandedId(null);
                                                removeActivity(act.id);
                                            }}
                                        >
                                            <Ionicons name="trash-outline" size={16} color={theme.colors.dangerText} />
                                            <Text style={{ color: theme.colors.dangerText, fontFamily: theme.fonts.bold, fontSize: 13 }}>
                                                Remove
                                            </Text>
                                        </Pressable>
                                    </View>
                                )}
                            </View>
                        );
                    })}
                </View>

                <Pressable
                    style={[
                        styles.addHabitBtn,
                        { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                    ]}
                    onPress={() => {
                        Haptics.selectionAsync();
                        onOpenAddHabit();
                    }}
                >
                    <Ionicons name="add-circle-outline" size={18} color={theme.colors.primary} />
                    <Text style={{ color: theme.colors.primaryText, fontFamily: theme.fonts.bold, fontSize: 14 }}>
                        Add a habit
                    </Text>
                </Pressable>
            </ScrollView>

            <View
                style={[
                    styles.bottomBar,
                    { backgroundColor: theme.colors.surface, borderTopColor: theme.colors.divider },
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
                >
                    <Ionicons name="arrow-back" size={18} color={theme.colors.text} />
                    <Text style={[styles.backBtnText, { color: theme.colors.text, fontFamily: theme.fonts.bold }]}>
                        Back
                    </Text>
                </Pressable>

                <Pressable
                    style={[
                        styles.nextBtn,
                        { backgroundColor: theme.colors.primary, shadowColor: theme.colors.primary },
                    ]}
                    onPress={() => {
                        Haptics.celebrateAsync();
                        onContinue();
                    }}
                >
                    <Text style={[styles.nextBtnText, { color: theme.colors.onPrimary, fontFamily: theme.fonts.bold }]}>
                        Finish Setup
                    </Text>
                    <Ionicons name="arrow-forward" size={18} color={theme.colors.onPrimary} />
                </Pressable>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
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
    title: { fontSize: 25, lineHeight: 32, marginBottom: 4 },
    subtitle: { fontSize: 13.5, lineHeight: 19 },
    scrollContent: { paddingHorizontal: 20, paddingTop: 6, paddingBottom: 28, gap: 12 },
    anchorSummary: {
        padding: 14,
        borderRadius: themeTokens.borderRadius.lg,
        borderWidth: 1,
    },
    anchorRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    list: { gap: 10 },
    card: {
        borderRadius: themeTokens.borderRadius.lg,
        borderWidth: 1.5,
        overflow: "hidden",
    },
    cardTop: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        padding: 13,
        gap: 10,
    },
    cardLeft: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1 },
    cardIconWrap: {
        width: 38,
        height: 38,
        borderRadius: 11,
        alignItems: "center",
        justifyContent: "center",
    },
    cardTask: { fontSize: 15, marginBottom: 2 },
    cardMeta: { fontSize: 12 },
    editBtn: {
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: themeTokens.borderRadius.full,
    },
    expanded: { paddingHorizontal: 14, paddingBottom: 14 },
    divider: { height: 1, marginBottom: 12 },
    expandedLabel: {
        fontSize: 11,
        textTransform: "uppercase",
        letterSpacing: 0.7,
        marginBottom: 8,
    },
    timePickerWrap: { alignItems: "center", borderRadius: 14, paddingVertical: 8 },
    durationPillsRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
    durationPill: {
        paddingHorizontal: 11,
        height: 34,
        borderRadius: 10,
        borderWidth: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    daysRow: { flexDirection: "row", gap: 6 },
    dayChip: {
        flex: 1,
        height: 34,
        borderRadius: 8,
        borderWidth: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    flexRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginTop: 14,
    },
    notesInput: {
        borderRadius: 12,
        paddingHorizontal: 12,
        paddingVertical: 10,
        fontSize: 13,
        borderWidth: 1,
        minHeight: 50,
    },
    removeBtn: {
        marginTop: 12,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        height: 40,
        borderRadius: 12,
    },
    addHabitBtn: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        height: 48,
        borderRadius: 14,
        borderWidth: 1.5,
        borderStyle: "dashed",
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
