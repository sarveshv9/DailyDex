import React, { useState } from "react";
import {
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Switch,
    Text,
    TextInput,
    View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../../context/ThemeContext";
import { getCategoryColor, getSoftTint } from "../../constants/categoryColors";
import { themeTokens } from "../../constants/themeTokens";
import * as Haptics from "../../utils/haptics";
import { getRoutineIcon } from "../../utils/utils";
import { Button } from "../ui/Button";
import { SetupBottomBar } from "./SetupBottomBar";
import { SetupStepHeader } from "./SetupStepHeader";
import {
    ALL_DAYS,
    DayIndex,
    DraftActivity,
    minutesToTime12h,
    SetupDraft,
    timeStrToMinutes,
} from "../../utils/setupDraft";
import { formatDuration } from "../../utils/timeMath";
import { TimePicker } from "../ui/TimePicker";
import { G2View } from "../ui/G2View";

const DAY_SHORT: Record<DayIndex, string> = {
    0: "Sun",
    1: "Mon",
    2: "Tue",
    3: "Wed",
    4: "Thu",
    5: "Fri",
    6: "Sat",
};

function formatDaysShort(days: DayIndex[]): string {
    const sorted = [...days].sort((a, b) => a - b);
    if (sorted.length === 7) return "Every day";
    if (
        sorted.length === 5 &&
        sorted[0] === 1 &&
        sorted[1] === 2 &&
        sorted[2] === 3 &&
        sorted[3] === 4 &&
        sorted[4] === 5
    ) {
        return "Mon–Fri";
    }
    if (sorted.length === 2 && sorted[0] === 0 && sorted[1] === 6) return "Sat–Sun";
    return sorted.map((d) => DAY_SHORT[d]).join(", ");
}

const WEEKDAYS_ORDER: Array<{ label: string; short: string; day: DayIndex }> = [
    { label: "Mon", short: "M", day: 1 },
    { label: "Tue", short: "T", day: 2 },
    { label: "Wed", short: "W", day: 3 },
    { label: "Thu", short: "T", day: 4 },
    { label: "Fri", short: "F", day: 5 },
    { label: "Sat", short: "S", day: 6 },
    { label: "Sun", short: "S", day: 0 },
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
    const [editingSlotIdx, setEditingSlotIdx] = useState<Record<string, number>>({});

    const wakeStr = minutesToTime12h(draft.dayProfile.default.wake);
    const sleepStr = minutesToTime12h(draft.dayProfile.default.sleep);
    const awakeMinutes =
        ((draft.dayProfile.default.sleep - draft.dayProfile.default.wake + 1440) % 1440) ||
        1440;
    const awakeLabel = `${formatDuration(awakeMinutes)} awake`;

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
                <SetupStepHeader
                    gradientHero={false}
                    icon="layers-outline"
                    eyebrow="REVIEW · FINALIZE"
                    title="Your Zen Schedule"
                    subtitle="Grouped by activity. Tap Edit on any card if you want to adjust details."
                    skipLabel="Skip All"
                    onSkip={() => {
                        Haptics.softAsync();
                        onSkipAll();
                    }}
                />
            </View>

            <ScrollView
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
            >
                {/* Split 2-Column Wake & Sleep Hero Card */}
                <G2View
                    style={[
                        styles.anchorSummary,
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.divider,
                        },
                        Platform.select({
                            ios: {
                                shadowColor: themeTokens.colors.shadow,
                                shadowOffset: { width: 0, height: 3 },
                                shadowOpacity: theme.isDarkMode ? 0.25 : 0.05,
                                shadowRadius: 10,
                            },
                            android: { elevation: 2 },
                            web: { boxShadow: "0 2px 12px rgba(0,0,0,0.05)" },
                        }),
                    ]}
                >
                    <LinearGradient
                        colors={theme.gradients.hero}
                        locations={theme.gradients.heroLocations}
                        start={theme.gradients.direction.start}
                        end={theme.gradients.direction.end}
                        style={styles.anchorGradient}
                    >
                        <View style={styles.anchorSplitRow}>
                            {/* Wake Column */}
                            <View style={styles.anchorCol}>
                                <View style={styles.anchorColHeader}>
                                    <G2View
                                        style={[
                                            styles.anchorSquircle,
                                            {
                                                backgroundColor: theme.isDarkMode
                                                    ? "rgba(255, 255, 255, 0.12)"
                                                    : "rgba(255, 255, 255, 0.85)",
                                            },
                                        ]}
                                    >
                                        <Ionicons
                                            name="sunny-outline"
                                            size={17}
                                            color={theme.colors.warning}
                                        />
                                    </G2View>
                                    <Text
                                        style={[
                                            styles.anchorColLabel,
                                            {
                                                color: theme.colors.textSecondary,
                                                fontFamily: theme.fonts.bold,
                                            },
                                        ]}
                                    >
                                        Wake up
                                    </Text>
                                </View>
                                <Text
                                    style={[
                                        styles.anchorTimeText,
                                        {
                                            color: theme.colors.text,
                                            fontFamily: theme.fonts.bold,
                                        },
                                    ]}
                                >
                                    {wakeStr}
                                </Text>
                            </View>

                            {/* Central Awake-Hours Pill */}
                            <View
                                style={[
                                    styles.awakePill,
                                    {
                                        backgroundColor: theme.isDarkMode
                                            ? "rgba(255, 255, 255, 0.12)"
                                            : "rgba(255, 255, 255, 0.88)",
                                    },
                                ]}
                            >
                                <Text
                                    style={{
                                        color: theme.colors.primaryText,
                                        fontFamily: theme.fonts.bold,
                                        fontSize: 11,
                                        fontVariant: ["tabular-nums"],
                                    }}
                                >
                                    {awakeLabel}
                                </Text>
                            </View>

                            {/* Sleep Column */}
                            <View style={[styles.anchorCol, { alignItems: "flex-end" }]}>
                                <View style={styles.anchorColHeader}>
                                    <Text
                                        style={[
                                            styles.anchorColLabel,
                                            {
                                                color: theme.colors.textSecondary,
                                                fontFamily: theme.fonts.bold,
                                            },
                                        ]}
                                    >
                                        Wind down
                                    </Text>
                                    <G2View
                                        style={[
                                            styles.anchorSquircle,
                                            {
                                                backgroundColor: theme.isDarkMode
                                                    ? "rgba(255, 255, 255, 0.12)"
                                                    : "rgba(255, 255, 255, 0.85)",
                                            },
                                        ]}
                                    >
                                        <Ionicons
                                            name="moon-outline"
                                            size={16}
                                            color={theme.colors.primaryText}
                                        />
                                    </G2View>
                                </View>
                                <Text
                                    style={[
                                        styles.anchorTimeText,
                                        {
                                            color: theme.colors.text,
                                            fontFamily: theme.fonts.bold,
                                        },
                                    ]}
                                >
                                    {sleepStr}
                                </Text>
                            </View>
                        </View>

                        {draft.dayProfile.overrides.length > 0 && (
                            <Text
                                style={{
                                    color: theme.colors.textSecondary,
                                    fontFamily: theme.fonts.regular,
                                    fontSize: 12,
                                    marginTop: 10,
                                    textAlign: "center",
                                }}
                            >
                                +{draft.dayProfile.overrides.length} custom day schedule
                                {draft.dayProfile.overrides.length > 1 ? "s" : ""}
                            </Text>
                        )}
                    </LinearGradient>
                </G2View>

                <View style={styles.list}>
                    {draft.activities.map((act) => {
                        const isOpen = expandedId === act.id;
                        const rawSlotIdx = editingSlotIdx[act.id] ?? 0;
                        const activeSlotIdx = rawSlotIdx < act.slots.length ? rawSlotIdx : 0;
                        const activeSlot = act.slots[activeSlotIdx];
                        const duration = activeSlot?.duration ?? 30;
                        const activeSlotDays = activeSlot?.days ?? ALL_DAYS;
                        const allActivityDays = Array.from(
                            new Set(act.slots.flatMap((s) => s.days))
                        );
                        const accentColor =
                            getCategoryColor(act.imageKey, theme.isDarkMode) ||
                            theme.colors.primary;

                        return (
                            <G2View
                                key={act.id}
                                style={[
                                    styles.card,
                                    {
                                        backgroundColor: theme.colors.surface,
                                        borderColor: theme.colors.divider,
                                    },
                                    Platform.select({
                                        ios: {
                                            shadowColor: themeTokens.colors.shadow,
                                            shadowOffset: { width: 0, height: 3 },
                                            shadowOpacity: theme.isDarkMode ? 0.22 : 0.04,
                                            shadowRadius: 8,
                                        },
                                        android: { elevation: 2 },
                                        web: { boxShadow: "0 2px 10px rgba(0,0,0,0.04)" },
                                    }),
                                ]}
                            >
                                <View style={styles.cardTop}>
                                    <View style={styles.cardLeft}>
                                        <G2View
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
                                        </G2View>
                                        <View style={{ flex: 1, gap: 6 }}>
                                            <Text
                                                style={[
                                                    styles.cardTask,
                                                    { color: theme.colors.text, fontFamily: theme.fonts.bold },
                                                ]}
                                                numberOfLines={1}
                                            >
                                                {act.title}
                                            </Text>
                                            <View style={styles.cardBadgesRow}>
                                                {act.slots.length > 1 ? (
                                                    act.slots.map((slot) => (
                                                        <View
                                                            key={slot.id}
                                                            style={[
                                                                styles.timeDurationBadge,
                                                                { backgroundColor: theme.colors.surfaceMuted },
                                                            ]}
                                                        >
                                                            <Ionicons
                                                                name="time-outline"
                                                                size={12}
                                                                color={theme.colors.textSecondary}
                                                            />
                                                            <Text
                                                                style={{
                                                                    color: theme.colors.textSecondary,
                                                                    fontFamily: theme.fonts.medium,
                                                                    fontSize: 11.5,
                                                                    fontVariant: ["tabular-nums"],
                                                                }}
                                                            >
                                                                {`${formatDaysShort(slot.days)} · ${minutesToTime12h(slot.start)} · ${formatDuration(slot.duration)}`}
                                                            </Text>
                                                        </View>
                                                    ))
                                                ) : (
                                                    <View
                                                        style={[
                                                            styles.timeDurationBadge,
                                                            { backgroundColor: theme.colors.surfaceMuted },
                                                        ]}
                                                    >
                                                        <Ionicons
                                                            name="time-outline"
                                                            size={12}
                                                            color={theme.colors.textSecondary}
                                                        />
                                                        <Text
                                                            style={{
                                                                color: theme.colors.textSecondary,
                                                                fontFamily: theme.fonts.medium,
                                                                fontSize: 11.5,
                                                                fontVariant: ["tabular-nums"],
                                                            }}
                                                        >
                                                            {act.slots[0]
                                                                ? `${minutesToTime12h(act.slots[0].start)} · ${formatDuration(act.slots[0].duration)}`
                                                                : formatDuration(duration)}
                                                        </Text>
                                                    </View>
                                                )}
                                            </View>
                                            <View style={styles.miniDaysRow}>
                                                {WEEKDAYS_ORDER.map((wd) => {
                                                    const active = allActivityDays.includes(wd.day);
                                                    return (
                                                        <G2View
                                                            key={wd.day}
                                                            style={[
                                                                styles.miniDayPill,
                                                                {
                                                                    backgroundColor: active
                                                                        ? theme.colors.primarySoft
                                                                        : theme.colors.surfaceMuted,
                                                                },
                                                            ]}
                                                        >
                                                            <Text
                                                                style={{
                                                                    color: active
                                                                        ? theme.colors.primaryText
                                                                        : theme.colors.textSecondary,
                                                                    fontFamily: active
                                                                        ? theme.fonts.bold
                                                                        : theme.fonts.medium,
                                                                    fontSize: 10,
                                                                }}
                                                            >
                                                                {wd.short}
                                                            </Text>
                                                        </G2View>
                                                    );
                                                })}
                                            </View>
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

                                {isOpen && activeSlot && (
                                    <View style={styles.expanded}>
                                        <View style={[styles.divider, { backgroundColor: theme.colors.divider }]} />

                                        {act.slots.length > 1 && (
                                            <View style={styles.slotSelectorRow}>
                                                {act.slots.map((slot, idx) => {
                                                    const isSelectedSlot = idx === activeSlotIdx;
                                                    return (
                                                        <Pressable
                                                            key={slot.id}
                                                            onPress={() => {
                                                                Haptics.selectionAsync();
                                                                setEditingSlotIdx((prev) => ({
                                                                    ...prev,
                                                                    [act.id]: idx,
                                                                }));
                                                            }}
                                                            style={[
                                                                styles.slotSelectorPill,
                                                                {
                                                                    backgroundColor: isSelectedSlot
                                                                        ? theme.colors.primary
                                                                        : theme.colors.surfaceMuted,
                                                                },
                                                            ]}
                                                        >
                                                            <Text
                                                                style={{
                                                                    color: isSelectedSlot
                                                                        ? theme.colors.onPrimary
                                                                        : theme.colors.textSecondary,
                                                                    fontFamily: theme.fonts.bold,
                                                                    fontSize: 12,
                                                                }}
                                                            >
                                                                {`Slot ${idx + 1} · ${formatDaysShort(slot.days)}`}
                                                            </Text>
                                                        </Pressable>
                                                    );
                                                })}
                                            </View>
                                        )}

                                        <Text style={[styles.expandedLabel, { color: theme.colors.textSecondary, fontFamily: theme.fonts.bold }]}>
                                            Start time
                                        </Text>
                                        <G2View style={[styles.timePickerWrap, { backgroundColor: theme.colors.surfaceMuted }]}>
                                            <TimePicker
                                                value={minutesToTime12h(activeSlot.start)}
                                                onChange={(val: string) =>
                                                    updateActivity(act.id, (a) => ({
                                                        ...a,
                                                        slots: a.slots.map((s, idx) =>
                                                            idx === activeSlotIdx
                                                                ? { ...s, start: timeStrToMinutes(val) }
                                                                : s
                                                        ),
                                                    }))
                                                }
                                                showQuickChips={false}
                                                showPreviewBadge={false}
                                            />
                                        </G2View>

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
                                                                    idx === activeSlotIdx ? { ...s, duration: mins } : s
                                                                ),
                                                            }))
                                                        }
                                                        style={[
                                                            styles.durationPill,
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
                                            Days of the week
                                        </Text>
                                        <View style={styles.daysRow}>
                                            {WEEKDAYS_ORDER.map((wd) => {
                                                const active = activeSlotDays.includes(wd.day);
                                                return (
                                                    <Pressable
                                                        key={wd.day}
                                                        onPress={() => {
                                                            if (active && activeSlotDays.length <= 1) return;
                                                            const nextDays = active
                                                                ? activeSlotDays.filter((d) => d !== wd.day)
                                                                : [...activeSlotDays, wd.day];
                                                            updateActivity(act.id, (a) => ({
                                                                ...a,
                                                                slots: a.slots.map((s, idx) =>
                                                                    idx === activeSlotIdx ? { ...s, days: nextDays } : s
                                                                ),
                                                            }));
                                                        }}
                                                        style={[
                                                            styles.dayChip,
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

                                        <View style={{ marginTop: 12 }}>
                                            <Button
                                                title="Remove"
                                                variant="destructive"
                                                size="md"
                                                fullWidth
                                                icon={<Ionicons name="trash-outline" size={16} color={theme.colors.danger} />}
                                                onPress={() => {
                                                    setExpandedId(null);
                                                    removeActivity(act.id);
                                                }}
                                            />
                                        </View>
                                    </View>
                                )}
                            </G2View>
                        );
                    })}
                </View>

                <Button
                    title="Add a habit"
                    variant="secondary"
                    size="md"
                    fullWidth
                    icon={<Ionicons name="add-circle-outline" size={18} color={theme.colors.primary} />}
                    onPress={onOpenAddHabit}
                />
            </ScrollView>

            <SetupBottomBar
                onBack={onBack}
                nextLabel="Finish Setup"
                onNext={() => {
                    Haptics.celebrateAsync();
                    onContinue();
                }}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    header: { paddingHorizontal: 20, paddingTop: 12 },
    scrollContent: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 28, gap: 12 },
    anchorSummary: {
        borderRadius: 24,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderBottomWidth: 3.5,
        overflow: "hidden",
    },
    anchorGradient: {
        padding: 16,
    },
    anchorSplitRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
    },
    anchorCol: {
        flex: 1,
        gap: 6,
    },
    anchorColHeader: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    anchorColLabel: {
        fontSize: 12,
    },
    anchorTimeText: {
        fontSize: 18,
        lineHeight: 22,
        fontVariant: ["tabular-nums"],
    },
    awakePill: {
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 999,
    },
    anchorSquircle: {
        width: 30,
        height: 30,
        borderRadius: 10,
        borderCurve: "continuous",
        alignItems: "center",
        justifyContent: "center",
    },
    list: { gap: 10 },
    card: {
        borderRadius: 22,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderBottomWidth: 3.5,
    },
    cardTop: {
        flexDirection: "row",
        alignItems: "flex-start",
        justifyContent: "space-between",
        padding: 14,
        gap: 10,
    },
    cardLeft: { flexDirection: "row", alignItems: "flex-start", gap: 12, flex: 1 },
    cardIconWrap: {
        width: 42,
        height: 42,
        borderRadius: 13,
        borderCurve: "continuous",
        alignItems: "center",
        justifyContent: "center",
    },
    cardTask: { fontSize: 15 },
    cardBadgesRow: {
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 6,
    },
    timeDurationBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 999,
    },
    miniDaysRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
    },
    miniDayPill: {
        width: 22,
        height: 22,
        borderRadius: 7,
        borderCurve: "continuous",
        alignItems: "center",
        justifyContent: "center",
    },
    editBtn: {
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: themeTokens.borderRadius.full,
    },
    expanded: { paddingHorizontal: 14, paddingBottom: 14 },
    divider: { height: 1, marginBottom: 12 },
    slotSelectorRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 6,
        marginBottom: 12,
    },
    slotSelectorPill: {
        paddingHorizontal: 12,
        height: 34,
        borderRadius: 999,
        alignItems: "center",
        justifyContent: "center",
    },
    expandedLabel: {
        fontSize: 12.5,
        marginBottom: 8,
    },
    timePickerWrap: { alignItems: "center", borderRadius: 14, borderCurve: "continuous", paddingVertical: 8 },
    durationPillsRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
    durationPill: {
        paddingHorizontal: 12,
        height: 34,
        borderRadius: 999,
        borderWidth: 0,
        alignItems: "center",
        justifyContent: "center",
    },
    daysRow: { flexDirection: "row", gap: 6 },
    dayChip: {
        flex: 1,
        height: 34,
        borderRadius: 999,
        borderWidth: 0,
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
        borderRadius: 18,
        borderCurve: "continuous",
        paddingHorizontal: 16,
        paddingVertical: 12,
        fontSize: 14,
        borderWidth: 0,
        minHeight: 50,
    },
});
