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
import { Button } from "../ui/Button";
import { SetupBottomBar } from "./SetupBottomBar";
import { SetupStepHeader } from "./SetupStepHeader";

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

    const dayBlockCounts = useMemo(() => {
        const counts: Record<number, number> = {};
        for (const t of DAY_TABS) {
            counts[t.day] = expandToDay(draft, t.day).blocks.length;
        }
        return counts;
    }, [draft]);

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
                <SetupStepHeader
                    gradientHero={false}
                    icon="today-outline"
                    eyebrow="REVIEW · TIMELINE"
                    title="Here's your day."
                    subtitle="Tap a gap to fill it, or switch days below."
                    skipLabel="Skip All"
                    onSkip={() => {
                        Haptics.softAsync();
                        onSkipAll();
                    }}
                />

                {/* Mon - Sun Day Tabs + Tools Frame */}
                <View
                    style={[
                        styles.dayControlsCard,
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.divider,
                        },
                        Platform.select({
                            ios: {
                                shadowColor: "#000",
                                shadowOffset: { width: 0, height: 3 },
                                shadowOpacity: theme.isDarkMode ? 0.22 : 0.04,
                                shadowRadius: 8,
                            },
                            android: { elevation: 2 },
                            web: { boxShadow: "0 2px 10px rgba(0,0,0,0.04)" },
                        }),
                    ]}
                >
                    <View style={styles.dayTabsRow}>
                        {DAY_TABS.map((t) => {
                            const active = selectedDay === t.day;
                            const count = dayBlockCounts[t.day] ?? 0;
                            return (
                                <Pressable
                                    key={t.day}
                                    onPress={() => {
                                        Haptics.selectionAsync();
                                        setSelectedDay(t.day);
                                    }}
                                    style={({ pressed }) => [
                                        styles.dayTab,
                                        {
                                            backgroundColor: active
                                                ? theme.colors.primarySoft
                                                : theme.colors.surfaceMuted,
                                            borderColor: active
                                                ? theme.colors.primary
                                                : theme.colors.divider,
                                        },
                                        pressed && { transform: [{ translateY: 2 }] },
                                    ]}
                                    accessibilityRole="tab"
                                    accessibilityState={{ selected: active }}
                                    accessibilityLabel={`${t.label}, ${count} activities`}
                                >
                                    <Text
                                        style={{
                                            color: active
                                                ? theme.colors.primaryText
                                                : theme.colors.textSecondary,
                                            fontFamily: active
                                                ? theme.fonts.bold
                                                : theme.fonts.medium,
                                            fontSize: 11,
                                        }}
                                    >
                                        {t.label}
                                    </Text>
                                    <Text
                                        style={{
                                            color: active
                                                ? theme.colors.primaryText
                                                : count > 0
                                                ? theme.colors.text
                                                : theme.colors.textSecondary,
                                            fontFamily: theme.fonts.bold,
                                            fontSize: 13,
                                            fontVariant: ["tabular-nums"],
                                        }}
                                    >
                                        {count}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>

                    <View style={[styles.toolsRow, { borderTopColor: theme.colors.divider }]}>
                        <Pressable
                            onPress={() => setTextAltView((v) => !v)}
                            hitSlop={8}
                            style={[
                                styles.toolPill,
                                { backgroundColor: theme.colors.surfaceMuted },
                            ]}
                        >
                            <Ionicons
                                name={textAltView ? "time-outline" : "list-outline"}
                                size={14}
                                color={theme.colors.primaryText}
                            />
                            <Text
                                style={{
                                    color: theme.colors.text,
                                    fontFamily: theme.fonts.medium,
                                    fontSize: 12,
                                }}
                            >
                                {textAltView ? "Timeline view" : "List view"}
                            </Text>
                        </Pressable>
                        <Pressable
                            onPress={() => {
                                setCopyTargets([]);
                                setCopyOpen(true);
                            }}
                            hitSlop={8}
                            style={[
                                styles.toolPill,
                                { backgroundColor: theme.colors.primarySoft },
                            ]}
                        >
                            <Ionicons
                                name="copy-outline"
                                size={14}
                                color={theme.colors.primaryText}
                            />
                            <Text
                                style={{
                                    color: theme.colors.primaryText,
                                    fontFamily: theme.fonts.bold,
                                    fontSize: 12,
                                }}
                            >
                                Copy day to…
                            </Text>
                        </Pressable>
                    </View>
                </View>
            </View>

            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                <View
                    style={[
                        styles.timelineFrame,
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.divider,
                        },
                        Platform.select({
                            ios: {
                                shadowColor: "#000",
                                shadowOffset: { width: 0, height: 3 },
                                shadowOpacity: theme.isDarkMode ? 0.22 : 0.04,
                                shadowRadius: 8,
                            },
                            android: { elevation: 2 },
                            web: { boxShadow: "0 2px 10px rgba(0,0,0,0.04)" },
                        }),
                    ]}
                >
                    {textAltView ? (
                        <View style={{ gap: 8, padding: 6 }}>
                            <Text style={{ color: theme.colors.text, fontFamily: theme.fonts.bold, fontSize: 14 }}>
                                Wake Up: {wakeStr}
                            </Text>
                            {dayBlocks.length === 0 ? (
                                <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.regular, fontSize: 13 }}>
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
                                                backgroundColor: theme.colors.surfaceMuted,
                                            },
                                        ]}
                                    >
                                        <Text style={{ color: theme.colors.text, fontFamily: theme.fonts.bold, fontSize: 14 }}>
                                            {b.task}
                                        </Text>
                                        <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.regular, fontSize: 13 }}>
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
                </View>
            </ScrollView>

            <SetupBottomBar onBack={onBack} onNext={onContinue} />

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
                                    style={({ pressed }) => [
                                        styles.dayTab,
                                        {
                                            backgroundColor: active
                                                ? theme.colors.primarySoft
                                                : theme.colors.surfaceMuted,
                                            borderColor: active
                                                ? theme.colors.primary
                                                : theme.colors.divider,
                                        },
                                        pressed && { transform: [{ translateY: 2 }] },
                                    ]}
                                >
                                    <Text
                                        style={{
                                            color: active
                                                ? theme.colors.primaryText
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
                    <Button
                        title="Copy Schedule"
                        variant="primary"
                        size="lg"
                        fullWidth
                        disabled={copyTargets.length === 0}
                        onPress={handleCopyDay}
                    />
                </View>
            </ModalSheet>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
    dayControlsCard: {
        borderRadius: 24,
        borderWidth: 1.5,
        borderBottomWidth: 3.5,
        padding: 12,
        gap: 10,
    },
    dayTabsRow: { flexDirection: "row", gap: 6 },
    dayTab: {
        flex: 1,
        minHeight: 50,
        paddingVertical: 7,
        borderRadius: 16,
        borderWidth: 1.5,
        borderBottomWidth: 3.5,
        alignItems: "center",
        justifyContent: "center",
        gap: 2,
    },
    toolsRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
        paddingTop: 10,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
    toolPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 999,
    },
    scrollContent: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 28 },
    timelineFrame: {
        borderRadius: 24,
        borderWidth: 1.5,
        borderBottomWidth: 3.5,
        padding: 12,
    },
    textAltRow: {
        padding: 14,
        borderRadius: 18,
        borderWidth: 0,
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
});
