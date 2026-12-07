import React, { useMemo, useState } from "react";
import {
    LayoutAnimation,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    UIManager,
    View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { themeTokens } from "../../constants/themeTokens";
import * as Haptics from "../../utils/haptics";
import { inferImageKeyAndDuration, ParsedDayBlock } from "../../utils/routineParser";
import {
    DayIndex,
    DraftActivity,
    DraftSlot,
    expandToDay,
    getDefaultFlexibility,
    minutesToTime12h,
    SetupDraft,
    timeStrToMinutes,
} from "../../utils/setupDraft";
import { computeDurationBetween, computeEndTime } from "./dayCanvasUtils";
import { DayCanvasTimeline } from "./dayCanvas/DayCanvasTimeline";
import { ActivityEditorDraft, ActivityEditorSheet } from "./dayCanvas/ActivityEditorSheet";
import { ModalSheet } from "../ui/ModalSheet";

if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
    const isNewArch =
        Boolean((globalThis as any).nativeFabricUIManager) ||
        Boolean((globalThis as any).__turboModuleProxy);
    if (!isNewArch) {
        UIManager.setLayoutAnimationEnabledExperimental(true);
    }
}

const DAY_TABS: Array<{ day: DayIndex; label: string }> = [
    { day: 1, label: "Mon" },
    { day: 2, label: "Tue" },
    { day: 3, label: "Wed" },
    { day: 4, label: "Thu" },
    { day: 5, label: "Fri" },
    { day: 6, label: "Sat" },
    { day: 0, label: "Sun" },
];

interface StepTimelineReviewProps {
    draft: SetupDraft;
    initialDay?: DayIndex;
    onChangeDraft: (next: SetupDraft) => void;
    onContinue: () => void;
    onBack: () => void;
    onSkipAll: () => void;
}

export function StepTimelineReview({
    draft,
    initialDay,
    onChangeDraft,
    onContinue,
    onBack,
    onSkipAll,
}: StepTimelineReviewProps) {
    const { theme } = useTheme();
    const todayDay = (new Date().getDay() as DayIndex);
    const [selectedDay, setSelectedDay] = useState<DayIndex>(initialDay ?? todayDay);
    const [textAltView, setTextAltView] = useState(false);

    const [editorVisible, setEditorVisible] = useState(false);
    const [editorDraft, setEditorDraft] = useState<ActivityEditorDraft | null>(null);
    const [editingTarget, setEditingTarget] = useState<{
        activityId: string;
        slotId: string;
    } | null>(null);
    const [applyAllDays, setApplyAllDays] = useState(false);

    const [copyOpen, setCopyOpen] = useState(false);
    const [copyTargets, setCopyTargets] = useState<DayIndex[]>([]);

    const expanded = useMemo(
        () => expandToDay(draft, selectedDay),
        [draft, selectedDay]
    );

    const wakeStr = minutesToTime12h(expanded.wake);
    const sleepStr = minutesToTime12h(expanded.sleep);

    const dayBlocks: ParsedDayBlock[] = useMemo(
        () =>
            expanded.blocks.map((b) => ({
                id: b.id,
                task: b.title,
                time: minutesToTime12h(b.start),
                duration: b.duration,
                imageKey: b.imageKey,
                description: b.description,
                isMajor: b.flexibility === "fixed",
            })),
        [expanded.blocks]
    );

    const openGapEditor = (startTime: string, endTime: string) => {
        Haptics.selectionAsync();
        const gapDur = computeDurationBetween(startTime, endTime);
        const dur = Math.min(60, gapDur);
        setEditingTarget(null);
        setEditorDraft({
            id: null,
            task: "",
            startTime,
            endTime: computeEndTime(startTime, dur),
            notes: "",
            isMajor: dur >= 45,
            imageKey: "star",
        });
        setEditorVisible(true);
    };

    const openAddCustom = () => {
        Haptics.selectionAsync();
        setEditingTarget(null);
        setEditorDraft({
            id: null,
            task: "",
            startTime: "12:00 PM",
            endTime: "01:00 PM",
            notes: "",
            isMajor: true,
            imageKey: "star",
        });
        setEditorVisible(true);
    };

    const openEditBlock = (block: ParsedDayBlock) => {
        Haptics.selectionAsync();
        const expBlock = expanded.blocks.find((b) => b.id === block.id);
        if (expBlock) {
            setEditingTarget({ activityId: expBlock.activityId, slotId: expBlock.slotId });
        } else {
            setEditingTarget(null);
        }
        setApplyAllDays(false);
        setEditorDraft({
            id: block.id,
            task: block.task,
            startTime: block.time,
            endTime: computeEndTime(block.time, block.duration),
            notes: block.description || "",
            isMajor: block.isMajor ?? block.duration >= 45,
            imageKey: block.imageKey,
        });
        setEditorVisible(true);
    };

    const handleSaveEditor = (saved: ActivityEditorDraft & { duration: number }) => {
        const startMin = timeStrToMinutes(saved.startTime);
        const inferred = inferImageKeyAndDuration(saved.task);
        const imageKey =
            saved.imageKey && saved.imageKey !== "star" && saved.imageKey !== "sparkles"
                ? saved.imageKey
                : inferred.imageKey;

        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

        if (!editingTarget) {
            // New activity for selectedDay
            const newAct: DraftActivity = {
                id: `manual-${Date.now()}`,
                title: saved.task,
                kind: "custom",
                source: "manual",
                flexibility: getDefaultFlexibility(saved.task, "manual"),
                imageKey,
                description: saved.notes,
                slots: [
                    {
                        id: `slot-${Date.now()}`,
                        days: [selectedDay],
                        start: startMin,
                        duration: saved.duration,
                        repeat: { everyNWeeks: 1 },
                    },
                ],
                fieldStatus: {
                    days: "user-confirmed",
                    time: "user-confirmed",
                    variation: "user-confirmed",
                },
            };
            onChangeDraft({ ...draft, activities: [...draft.activities, newAct] });
            setEditorVisible(false);
            return;
        }

        const nextActivities = draft.activities.map((act) => {
            if (act.id !== editingTarget.activityId) return act;
            const targetSlot = act.slots.find((s) => s.id === editingTarget.slotId);
            if (!targetSlot) return act;

            if (applyAllDays || targetSlot.days.length <= 1) {
                return {
                    ...act,
                    title: saved.task,
                    description: saved.notes,
                    imageKey,
                    slots: act.slots.map((s) =>
                        s.id === targetSlot.id
                            ? { ...s, start: startMin, duration: saved.duration }
                            : s
                    ),
                };
            }

            // Split only selectedDay into its own slot
            const remainingDays = targetSlot.days.filter((d) => d !== selectedDay);
            const updatedSlots: DraftSlot[] = [
                ...act.slots.map((s) =>
                    s.id === targetSlot.id ? { ...s, days: remainingDays } : s
                ),
                {
                    id: `slot-split-${Date.now()}`,
                    days: [selectedDay],
                    start: startMin,
                    duration: saved.duration,
                    repeat: targetSlot.repeat,
                },
            ];
            return {
                ...act,
                title: saved.task,
                description: saved.notes,
                imageKey,
                slots: updatedSlots,
            };
        });

        onChangeDraft({ ...draft, activities: nextActivities });
        setEditorVisible(false);
    };

    const handleDeleteBlock = () => {
        if (!editingTarget) {
            setEditorVisible(false);
            return;
        }
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        const nextActivities = draft.activities
            .map((act) => {
                if (act.id !== editingTarget.activityId) return act;
                const nextSlots = act.slots
                    .map((s) => {
                        if (s.id !== editingTarget.slotId) return s;
                        if (applyAllDays || s.days.length <= 1) return null;
                        return { ...s, days: s.days.filter((d) => d !== selectedDay) };
                    })
                    .filter((s): s is DraftSlot => Boolean(s && s.days.length > 0));
                if (nextSlots.length === 0) return null;
                return { ...act, slots: nextSlots };
            })
            .filter((a): a is DraftActivity => Boolean(a));

        onChangeDraft({ ...draft, activities: nextActivities });
        setEditorVisible(false);
    };

    const handleCopyDay = () => {
        if (copyTargets.length === 0) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        const targetSet = new Set(copyTargets);

        const nextActivities = draft.activities.map((act) => {
            const slotsOnSelected = act.slots.filter((s) => s.days.includes(selectedDay));
            // Remove target days from all slots of this activity
            const cleaned = act.slots
                .map((s) => ({
                    ...s,
                    days: s.days.filter((d) => !targetSet.has(d)),
                }))
                .filter((s) => s.days.length > 0);

            // Add target days to slots that exist on selectedDay
            for (const src of slotsOnSelected) {
                const match = cleaned.find(
                    (c) => c.start === src.start && c.duration === src.duration
                );
                if (match) {
                    match.days = Array.from(new Set([...match.days, ...copyTargets]));
                } else {
                    cleaned.push({
                        ...src,
                        id: `slot-cp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                        days: [...copyTargets],
                    });
                }
            }
            return { ...act, slots: cleaned };
        });

        onChangeDraft({ ...draft, activities: nextActivities });
        setCopyTargets([]);
        setCopyOpen(false);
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
                        REVIEW · TIMELINE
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
                    Here&apos;s your day.
                </Text>
                <Text
                    style={[
                        styles.subtitle,
                        { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular },
                    ]}
                >
                    Tap a gap to fill it, or switch days below.
                </Text>

                {/* Mon - Sun Day Tabs */}
                <View style={styles.dayTabsRow}>
                    {DAY_TABS.map((t) => {
                        const active = selectedDay === t.day;
                        return (
                            <Pressable
                                key={t.day}
                                onPress={() => {
                                    Haptics.selectionAsync();
                                    setSelectedDay(t.day);
                                }}
                                style={[
                                    styles.dayTab,
                                    {
                                        backgroundColor: active
                                            ? theme.colors.primary
                                            : theme.colors.surfaceMuted,
                                    },
                                ]}
                                accessibilityRole="tab"
                                accessibilityState={{ selected: active }}
                                accessibilityLabel={t.label}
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
                                    {t.label}
                                </Text>
                            </Pressable>
                        );
                    })}
                </View>

                <View style={styles.toolsRow}>
                    <Pressable onPress={() => setTextAltView((v) => !v)} hitSlop={8}>
                        <Text
                            style={{
                                color: theme.colors.primaryText,
                                fontFamily: theme.fonts.medium,
                                fontSize: 12.5,
                            }}
                        >
                            {textAltView ? "Timeline view" : "List view (accessible)"}
                        </Text>
                    </Pressable>
                    <Pressable
                        onPress={() => {
                            setCopyTargets([]);
                            setCopyOpen(true);
                        }}
                        hitSlop={8}
                    >
                        <Text
                            style={{
                                color: theme.colors.primaryText,
                                fontFamily: theme.fonts.medium,
                                fontSize: 12.5,
                            }}
                        >
                            Copy this day to…
                        </Text>
                    </Pressable>
                </View>
            </View>

            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {textAltView ? (
                    <View style={{ gap: 8 }}>
                        <Text style={{ color: theme.colors.text, fontFamily: theme.fonts.bold, fontSize: 14 }}>
                            Wake Up: {wakeStr}
                        </Text>
                        {dayBlocks.length === 0 ? (
                            <Text style={{ color: theme.colors.textSecondary, fontSize: 13 }}>
                                No activities scheduled for this day.
                            </Text>
                        ) : (
                            dayBlocks.map((b) => (
                                <Pressable
                                    key={b.id}
                                    onPress={() => openEditBlock(b)}
                                    style={[
                                        styles.textAltRow,
                                        {
                                            backgroundColor: theme.colors.surface,
                                            borderColor: theme.colors.border,
                                        },
                                    ]}
                                >
                                    <Text style={{ color: theme.colors.text, fontFamily: theme.fonts.bold, fontSize: 14 }}>
                                        {b.task}
                                    </Text>
                                    <Text style={{ color: theme.colors.textSecondary, fontSize: 13 }}>
                                        {b.time} – {computeEndTime(b.time, b.duration)} ({b.duration}m)
                                    </Text>
                                </Pressable>
                            ))
                        )}
                        <Text style={{ color: theme.colors.text, fontFamily: theme.fonts.bold, fontSize: 14 }}>
                            Sleep: {sleepStr}
                        </Text>
                    </View>
                ) : (
                    <DayCanvasTimeline
                        wakeTime={wakeStr}
                        sleepTime={sleepStr}
                        blocks={dayBlocks}
                        onEditBlock={openEditBlock}
                        onTapGap={openGapEditor}
                        onAddCustom={openAddCustom}
                    />
                )}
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
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        onContinue();
                    }}
                >
                    <Text style={[styles.nextBtnText, { color: theme.colors.onPrimary, fontFamily: theme.fonts.bold }]}>
                        Continue
                    </Text>
                    <Ionicons name="arrow-forward" size={18} color={theme.colors.onPrimary} />
                </Pressable>
            </View>

            {editingTarget && editorVisible && (
                <View style={styles.scopeBar}>
                    <Pressable
                        onPress={() => setApplyAllDays((p) => !p)}
                        style={[styles.scopePill, { backgroundColor: theme.colors.primarySoft }]}
                    >
                        <Text style={{ color: theme.colors.primaryText, fontFamily: theme.fonts.bold, fontSize: 12 }}>
                            Editing: {applyAllDays ? "All days of this slot" : "Just this day"} (tap to switch)
                        </Text>
                    </Pressable>
                </View>
            )}

            <ActivityEditorSheet
                visible={editorVisible}
                initialDraft={editorDraft}
                onClose={() => setEditorVisible(false)}
                onSave={handleSaveEditor}
                onDelete={handleDeleteBlock}
            />

            <ModalSheet
                visible={copyOpen}
                onClose={() => setCopyOpen(false)}
                title="Copy this day to…"
                subtitle="Select the days you want to match this schedule"
            >
                <View style={{ gap: 14, paddingBottom: 8 }}>
                    <View style={styles.dayTabsRow}>
                        {DAY_TABS.filter((t) => t.day !== selectedDay).map((t) => {
                            const active = copyTargets.includes(t.day);
                            return (
                                <Pressable
                                    key={t.day}
                                    onPress={() =>
                                        setCopyTargets((prev) =>
                                            prev.includes(t.day)
                                                ? prev.filter((x) => x !== t.day)
                                                : [...prev, t.day]
                                        )
                                    }
                                    style={[
                                        styles.dayTab,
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
                                        {t.label}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>
                    <Pressable
                        onPress={handleCopyDay}
                        disabled={copyTargets.length === 0}
                        style={{
                            height: 48,
                            borderRadius: themeTokens.borderRadius.md,
                            backgroundColor:
                                copyTargets.length > 0
                                    ? theme.colors.primary
                                    : theme.colors.surfaceMuted,
                            alignItems: "center",
                            justifyContent: "center",
                        }}
                    >
                        <Text
                            style={{
                                color:
                                    copyTargets.length > 0
                                        ? theme.colors.onPrimary
                                        : theme.colors.textSecondary,
                                fontFamily: theme.fonts.bold,
                                fontSize: 15,
                            }}
                        >
                            Copy Schedule
                        </Text>
                    </Pressable>
                </View>
            </ModalSheet>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { paddingHorizontal: 22, paddingTop: 12, paddingBottom: 8 },
    headerTop: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        minHeight: 28,
        marginBottom: 6,
    },
    eyebrow: { fontSize: 12, letterSpacing: 1, textTransform: "uppercase" },
    skipText: { fontSize: 13 },
    title: { fontSize: 24, lineHeight: 30, marginBottom: 4 },
    subtitle: { fontSize: 13.5, lineHeight: 19, marginBottom: 10 },
    dayTabsRow: { flexDirection: "row", gap: 6 },
    dayTab: {
        flex: 1,
        height: 36,
        borderRadius: 10,
        alignItems: "center",
        justifyContent: "center",
    },
    toolsRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        paddingTop: 10,
    },
    scrollContent: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 28 },
    textAltRow: {
        padding: 12,
        borderRadius: themeTokens.borderRadius.md,
        borderWidth: 1,
        gap: 2,
    },
    scopeBar: {
        position: "absolute",
        top: 12,
        left: 20,
        right: 20,
        alignItems: "center",
        zIndex: 999,
    },
    scopePill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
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
