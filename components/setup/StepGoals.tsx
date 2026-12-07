import React, { useMemo, useState } from "react";
import {
    LayoutAnimation,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    UIManager,
    View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { themeTokens } from "../../constants/themeTokens";
import * as Haptics from "../../utils/haptics";
import {
    DayIndex,
    DraftActivity,
    DraftGoal,
    DraftGoalPlacement,
    expandToDay,
    minutesToTime12h,
    normalizeActivityTitle,
    PreferredWindow,
    SetupDraft,
    suggestPlacements,
    timeStrToMinutes,
} from "../../utils/setupDraft";
import { InteractiveTimeCard } from "../SetupTimeSteps";
import { ModalSheet } from "../ui/ModalSheet";

if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
    const isNewArch =
        Boolean((globalThis as any).nativeFabricUIManager) ||
        Boolean((globalThis as any).__turboModuleProxy);
    if (!isNewArch) {
        UIManager.setLayoutAnimationEnabledExperimental(true);
    }
}

const GOAL_PRESETS = [
    { id: "exercise", title: "Exercise", imageKey: "gym", defaultDays: 3, defaultMin: 30 },
    { id: "reading", title: "Reading", imageKey: "read", defaultDays: 5, defaultMin: 20 },
    { id: "meditation", title: "Meditation", imageKey: "meditate", defaultDays: 7, defaultMin: 10 },
    { id: "learning", title: "Learning", imageKey: "study", defaultDays: 3, defaultMin: 30 },
    { id: "hobby", title: "Hobby", imageKey: "craft", defaultDays: 2, defaultMin: 45 },
    { id: "walk", title: "Walk", imageKey: "walk", defaultDays: 4, defaultMin: 20 },
    { id: "family", title: "Family time", imageKey: "family_time", defaultDays: 3, defaultMin: 45 },
];

const DAY_SHORT: Record<DayIndex, string> = {
    0: "Sun",
    1: "Mon",
    2: "Tue",
    3: "Wed",
    4: "Thu",
    5: "Fri",
    6: "Sat",
};

interface StepGoalsProps {
    draft: SetupDraft;
    onChangeDraft: (next: SetupDraft) => void;
    onContinue: (updatedDraft?: SetupDraft) => void;
    onBack: () => void;
    onSkipAll: () => void;
}

export function StepGoals({
    draft,
    onChangeDraft,
    onContinue,
    onBack,
    onSkipAll,
}: StepGoalsProps) {
    const { theme } = useTheme();

    const [subStep, setSubStep] = useState<"entry" | "pick" | "freq" | "window" | "suggest">(
        draft.goals.length > 0 ? "pick" : "entry"
    );
    const [goalCardIdx, setGoalCardIdx] = useState(0);
    const [customOpen, setCustomOpen] = useState(false);
    const [customName, setCustomName] = useState("");
    const [seed, setSeed] = useState(0);
    const [selectedDayTab, setSelectedDayTab] = useState<DayIndex>(1);
    const [dupWarning, setDupWarning] = useState<{
        preset: (typeof GOAL_PRESETS)[number];
        existingTitle: string;
    } | null>(null);

    const [moveTarget, setMoveTarget] = useState<{
        goalId: string;
        placement: DraftGoalPlacement;
    } | null>(null);

    const toggleGoalPreset = (
        preset: (typeof GOAL_PRESETS)[number],
        forceAdd = false
    ) => {
        Haptics.selectionAsync();
        const norm = normalizeActivityTitle(preset.title);
        const existingGoal = draft.goals.find(
            (g) => normalizeActivityTitle(g.title) === norm
        );
        if (existingGoal) {
            onChangeDraft({
                ...draft,
                goals: draft.goals.filter((g) => g.id !== existingGoal.id),
            });
            return;
        }

        if (!forceAdd) {
            const existingAct = draft.activities.find((a) => {
                const aNorm = normalizeActivityTitle(a.title);
                return (
                    aNorm === norm ||
                    (norm === "exercise" && aNorm === "gym") ||
                    (norm === "learning" && (aNorm === "study" || aNorm === "college"))
                );
            });
            if (existingAct) {
                setDupWarning({ preset, existingTitle: existingAct.title });
                return;
            }
        }

        const newGoal: DraftGoal = {
            id: `goal-${preset.id}-${Date.now()}`,
            title: preset.title,
            imageKey: preset.imageKey,
            timesPerWeek: preset.defaultDays,
            durationMin: preset.defaultMin,
            preferredWindow: "any",
            status: "pending",
            placements: [],
        };
        onChangeDraft({ ...draft, goals: [...draft.goals, newGoal] });
    };

    const handleAddCustomGoal = () => {
        const trimmed = customName.trim().slice(0, 40);
        if (!trimmed) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        const newGoal: DraftGoal = {
            id: `goal-custom-${Date.now()}`,
            title: trimmed,
            imageKey: "sparkles",
            timesPerWeek: 3,
            durationMin: 30,
            preferredWindow: "any",
            status: "pending",
            placements: [],
        };
        onChangeDraft({ ...draft, goals: [...draft.goals, newGoal] });
        setCustomName("");
        setCustomOpen(false);
    };

    const runSuggestions = (nextSeed = seed) => {
        const computed = suggestPlacements(draft, nextSeed);
        onChangeDraft({ ...draft, goals: computed });
        setSubStep("suggest");
    };

    const commitAcceptedGoalsAndContinue = (goalsToCommit: DraftGoal[]) => {
        // Convert accepted placements into flexible suggested DraftActivities
        const nonSuggested = draft.activities.filter((a) => a.source !== "suggested");
        const suggestedActs: DraftActivity[] = [];

        for (const g of goalsToCommit) {
            const accepted = g.placements.filter((p) => p.accepted);
            if (accepted.length === 0) continue;
            suggestedActs.push({
                id: `sug-${g.id}`,
                title: g.title,
                kind: "preset",
                source: "suggested",
                flexibility: "flexible",
                imageKey: g.imageKey,
                slots: accepted.map((p) => ({
                    id: p.id,
                    days: [p.day],
                    start: p.start,
                    duration: p.duration,
                    repeat: { everyNWeeks: 1 },
                })),
                fieldStatus: {
                    days: "user-confirmed",
                    time: "user-confirmed",
                    variation: "user-confirmed",
                },
            });
        }

        const nextDraft: SetupDraft = {
            ...draft,
            goals: goalsToCommit,
            activities: [...nonSuggested, ...suggestedActs],
        };
        onChangeDraft(nextDraft);
        onContinue(nextDraft);
    };

    const currentGoal = draft.goals[Math.min(goalCardIdx, Math.max(0, draft.goals.length - 1))];

    const expandedSelectedDay = useMemo(
        () => expandToDay(draft, selectedDayTab),
        [draft, selectedDayTab]
    );

    const ghostPlacementsForDay = useMemo(() => {
        const list: Array<{ goal: DraftGoal; placement: DraftGoalPlacement }> = [];
        for (const g of draft.goals) {
            for (const p of g.placements) {
                if (p.day === selectedDayTab) {
                    list.push({ goal: g, placement: p });
                }
            }
        }
        return list.sort((a, b) => a.placement.start - b.placement.start);
    }, [draft.goals, selectedDayTab]);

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
                        REVIEW · WHAT MATTERS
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
                    {subStep === "entry"
                        ? "Is there anything you want to make more time for?"
                        : subStep === "pick"
                        ? "What would you like to fit into your week?"
                        : subStep === "freq" && currentGoal
                        ? `How often do you want to do ${currentGoal.title}?`
                        : subStep === "window" && currentGoal
                        ? `When do you like to do ${currentGoal.title}?`
                        : "Here are a few open slots"}
                </Text>
            </View>

            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
            >
                {subStep === "entry" && (
                    <View style={{ gap: 14 }}>
                        <Pressable
                            onPress={() => {
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                onContinue();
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
                                <Ionicons name="arrow-forward" size={20} color={theme.colors.onPrimary} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.choiceTitle, { color: theme.colors.text, fontFamily: theme.fonts.bold }]}>
                                    Not right now
                                </Text>
                                <Text style={[styles.choiceDesc, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
                                    Go straight to your schedule timeline
                                </Text>
                            </View>
                        </Pressable>

                        <Pressable
                            onPress={() => {
                                Haptics.selectionAsync();
                                setSubStep("pick");
                            }}
                            style={[
                                styles.choiceCard,
                                {
                                    backgroundColor: theme.colors.surface,
                                    borderColor: theme.colors.border,
                                },
                            ]}
                        >
                            <View style={[styles.iconWrap, { backgroundColor: theme.colors.surfaceMuted }]}>
                                <Ionicons name="sparkles-outline" size={20} color={theme.colors.primary} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.choiceTitle, { color: theme.colors.text, fontFamily: theme.fonts.bold }]}>
                                    Yes, help me find time
                                </Text>
                                <Text style={[styles.choiceDesc, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
                                    Pick personal goals and we&apos;ll suggest open slots
                                </Text>
                            </View>
                        </Pressable>
                    </View>
                )}

                {subStep === "pick" && (
                    <View style={{ gap: 14 }}>
                        <View style={styles.chipGrid}>
                            {GOAL_PRESETS.map((preset) => {
                                const selected = draft.goals.some(
                                    (g) =>
                                        normalizeActivityTitle(g.title) ===
                                        normalizeActivityTitle(preset.title)
                                );
                                return (
                                    <Pressable
                                        key={preset.id}
                                        onPress={() => toggleGoalPreset(preset)}
                                        style={[
                                            styles.chip,
                                            {
                                                backgroundColor: selected
                                                    ? theme.colors.primarySoft
                                                    : theme.colors.surface,
                                                borderColor: selected
                                                    ? theme.colors.primary
                                                    : theme.colors.border,
                                            },
                                        ]}
                                    >
                                        <Ionicons
                                            name={selected ? "checkmark-circle" : "add-circle-outline"}
                                            size={18}
                                            color={selected ? theme.colors.primary : theme.colors.textSecondary}
                                        />
                                        <Text
                                            style={{
                                                color: selected ? theme.colors.primaryText : theme.colors.text,
                                                fontFamily: selected ? theme.fonts.bold : theme.fonts.medium,
                                                fontSize: 14,
                                            }}
                                        >
                                            {preset.title}
                                        </Text>
                                    </Pressable>
                                );
                            })}

                            <Pressable
                                onPress={() => setCustomOpen((p) => !p)}
                                style={[
                                    styles.chip,
                                    {
                                        backgroundColor: theme.colors.surface,
                                        borderColor: theme.colors.primary,
                                    },
                                ]}
                            >
                                <Ionicons name="add" size={18} color={theme.colors.primary} />
                                <Text style={{ color: theme.colors.primaryText, fontFamily: theme.fonts.bold, fontSize: 14 }}>
                                    Custom
                                </Text>
                            </Pressable>
                        </View>

                        {customOpen && (
                            <View
                                style={[
                                    styles.customRow,
                                    { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                                ]}
                            >
                                <TextInput
                                    style={[styles.customInput, { color: theme.colors.text, fontFamily: theme.fonts.medium }]}
                                    placeholder="Goal name..."
                                    placeholderTextColor={theme.colors.textSecondary}
                                    value={customName}
                                    onChangeText={setCustomName}
                                    onSubmitEditing={handleAddCustomGoal}
                                    autoFocus
                                />
                                <Pressable
                                    onPress={handleAddCustomGoal}
                                    disabled={!customName.trim()}
                                    style={[
                                        styles.customAddBtn,
                                        {
                                            backgroundColor: customName.trim()
                                                ? theme.colors.primary
                                                : theme.colors.surfaceMuted,
                                        },
                                    ]}
                                >
                                    <Text
                                        style={{
                                            color: customName.trim()
                                                ? theme.colors.onPrimary
                                                : theme.colors.textSecondary,
                                            fontFamily: theme.fonts.bold,
                                            fontSize: 13,
                                        }}
                                    >
                                        Add
                                    </Text>
                                </Pressable>
                            </View>
                        )}

                        {dupWarning && (
                            <View
                                style={[
                                    styles.dupCard,
                                    { backgroundColor: theme.colors.surfaceMuted, borderColor: theme.colors.border },
                                ]}
                            >
                                <Text style={{ color: theme.colors.text, fontFamily: theme.fonts.medium, fontSize: 13 }}>
                                    You already have {dupWarning.existingTitle}. Add {dupWarning.preset.title} anyway?
                                </Text>
                                <View style={{ flexDirection: "row", gap: 10 }}>
                                    <Pressable
                                        onPress={() => {
                                            toggleGoalPreset(dupWarning.preset, true);
                                            setDupWarning(null);
                                        }}
                                    >
                                        <Text style={{ color: theme.colors.primaryText, fontFamily: theme.fonts.bold, fontSize: 13 }}>
                                            Add anyway
                                        </Text>
                                    </Pressable>
                                    <Pressable onPress={() => setDupWarning(null)}>
                                        <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 13 }}>
                                            Cancel
                                        </Text>
                                    </Pressable>
                                </View>
                            </View>
                        )}
                    </View>
                )}

                {subStep === "freq" && currentGoal && (
                    <View
                        style={[
                            styles.goalCard,
                            { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                        ]}
                    >
                        <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.bold, fontSize: 12 }}>
                            {currentGoal.title} · {goalCardIdx + 1} of {draft.goals.length}
                        </Text>

                        <Text style={{ color: theme.colors.text, fontFamily: theme.fonts.bold, fontSize: 15 }}>
                            How many days a week?
                        </Text>
                        <View style={styles.stepperRow}>
                            <Pressable
                                onPress={() => {
                                    Haptics.selectionAsync();
                                    onChangeDraft({
                                        ...draft,
                                        goals: draft.goals.map((g) =>
                                            g.id === currentGoal.id
                                                ? { ...g, timesPerWeek: Math.max(1, g.timesPerWeek - 1) }
                                                : g
                                        ),
                                    });
                                }}
                                style={[styles.stepBtn, { backgroundColor: theme.colors.surfaceMuted }]}
                            >
                                <Ionicons name="remove" size={20} color={theme.colors.text} />
                            </Pressable>
                            <Text style={{ color: theme.colors.text, fontFamily: theme.fonts.bold, fontSize: 20 }}>
                                {currentGoal.timesPerWeek} {currentGoal.timesPerWeek === 1 ? "day" : "days"}
                            </Text>
                            <Pressable
                                onPress={() => {
                                    Haptics.selectionAsync();
                                    onChangeDraft({
                                        ...draft,
                                        goals: draft.goals.map((g) =>
                                            g.id === currentGoal.id
                                                ? { ...g, timesPerWeek: Math.min(7, g.timesPerWeek + 1) }
                                                : g
                                        ),
                                    });
                                }}
                                style={[styles.stepBtn, { backgroundColor: theme.colors.surfaceMuted }]}
                            >
                                <Ionicons name="add" size={20} color={theme.colors.text} />
                            </Pressable>
                        </View>

                        <Text style={{ color: theme.colors.text, fontFamily: theme.fonts.bold, fontSize: 15, marginTop: 8 }}>
                            How long each time?
                        </Text>
                        <View style={styles.durRow}>
                            {[15, 20, 30, 45, 60].map((m) => {
                                const active = currentGoal.durationMin === m;
                                return (
                                    <Pressable
                                        key={m}
                                        onPress={() => {
                                            Haptics.selectionAsync();
                                            onChangeDraft({
                                                ...draft,
                                                goals: draft.goals.map((g) =>
                                                    g.id === currentGoal.id ? { ...g, durationMin: m } : g
                                                ),
                                            });
                                        }}
                                        style={[
                                            styles.durChip,
                                            {
                                                backgroundColor: active
                                                    ? theme.colors.primarySoft
                                                    : theme.colors.surfaceMuted,
                                                borderColor: active ? theme.colors.primary : theme.colors.border,
                                            },
                                        ]}
                                    >
                                        <Text
                                            style={{
                                                color: active ? theme.colors.primaryText : theme.colors.textSecondary,
                                                fontFamily: theme.fonts.bold,
                                                fontSize: 13,
                                            }}
                                        >
                                            {m}m
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </View>
                    </View>
                )}

                {subStep === "window" && currentGoal && (
                    <View style={{ gap: 10 }}>
                        {(
                            [
                                { key: "morning", label: "Morning", icon: "sunny-outline" },
                                { key: "afternoon", label: "Afternoon", icon: "partly-sunny-outline" },
                                { key: "evening", label: "Evening", icon: "moon-outline" },
                                { key: "any", label: "No preference", icon: "sparkles-outline" },
                            ] as Array<{ key: PreferredWindow; label: string; icon: keyof typeof Ionicons.glyphMap }>
                        ).map((opt) => {
                            const active = currentGoal.preferredWindow === opt.key;
                            return (
                                <Pressable
                                    key={opt.key}
                                    onPress={() => {
                                        Haptics.selectionAsync();
                                        onChangeDraft({
                                            ...draft,
                                            goals: draft.goals.map((g) =>
                                                g.id === currentGoal.id
                                                    ? { ...g, preferredWindow: opt.key }
                                                    : g
                                            ),
                                        });
                                    }}
                                    style={[
                                        styles.windowCard,
                                        {
                                            backgroundColor: active
                                                ? theme.colors.primarySoft
                                                : theme.colors.surface,
                                            borderColor: active ? theme.colors.primary : theme.colors.border,
                                        },
                                    ]}
                                >
                                    <Ionicons
                                        name={opt.icon}
                                        size={20}
                                        color={active ? theme.colors.primary : theme.colors.textSecondary}
                                    />
                                    <Text
                                        style={{
                                            flex: 1,
                                            color: active ? theme.colors.primaryText : theme.colors.text,
                                            fontFamily: theme.fonts.bold,
                                            fontSize: 15,
                                        }}
                                    >
                                        {opt.label}
                                    </Text>
                                    {active && (
                                        <Ionicons name="checkmark" size={18} color={theme.colors.primary} />
                                    )}
                                </Pressable>
                            );
                        })}
                    </View>
                )}

                {subStep === "suggest" && (
                    <View style={{ gap: 14 }}>
                        {/* Day tabs for ghost preview */}
                        <View style={styles.dayTabsRow}>
                            {([1, 2, 3, 4, 5, 6, 0] as DayIndex[]).map((d) => {
                                const active = selectedDayTab === d;
                                return (
                                    <Pressable
                                        key={d}
                                        onPress={() => setSelectedDayTab(d)}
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
                                            {DAY_SHORT[d]}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </View>

                        {/* Ghost preview for selected day */}
                        <View
                            style={[
                                styles.dayPreviewBox,
                                { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                            ]}
                        >
                            {expandedSelectedDay.blocks.map((b) => (
                                <Text
                                    key={b.id}
                                    style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.regular, fontSize: 12.5 }}
                                >
                                    • {b.title} ({minutesToTime12h(b.start)} –{" "}
                                    {minutesToTime12h((b.start + b.duration) % 1440)})
                                </Text>
                            ))}
                            {ghostPlacementsForDay.map(({ goal, placement }) => (
                                <View
                                    key={placement.id}
                                    style={[
                                        styles.ghostBlock,
                                        {
                                            borderColor: theme.colors.primary,
                                            backgroundColor: placement.accepted
                                                ? theme.colors.primarySoft
                                                : "transparent",
                                        },
                                    ]}
                                >
                                    <Text
                                        style={{
                                            color: theme.colors.primaryText,
                                            fontFamily: theme.fonts.bold,
                                            fontSize: 12.5,
                                        }}
                                    >
                                        {placement.accepted ? "✓ Accepted: " : "Suggested: "}
                                        {goal.title} · {minutesToTime12h(placement.start)} ({placement.duration}m)
                                    </Text>
                                </View>
                            ))}
                            {expandedSelectedDay.blocks.length === 0 &&
                                ghostPlacementsForDay.length === 0 && (
                                    <Text style={{ color: theme.colors.textSecondary, fontSize: 12.5 }}>
                                        Open day ({minutesToTime12h(expandedSelectedDay.wake)} –{" "}
                                        {minutesToTime12h(expandedSelectedDay.sleep)})
                                    </Text>
                                )}
                        </View>

                        {/* Per-goal suggestion list */}
                        {draft.goals.map((goal) => (
                            <View
                                key={goal.id}
                                style={[
                                    styles.goalSugCard,
                                    { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                                ]}
                            >
                                <Text style={{ color: theme.colors.text, fontFamily: theme.fonts.bold, fontSize: 15 }}>
                                    {goal.title}
                                </Text>
                                {goal.statusMessage && (
                                    <Text style={{ color: theme.colors.warningText, fontFamily: theme.fonts.medium, fontSize: 12.5 }}>
                                        {goal.statusMessage}
                                    </Text>
                                )}
                                {goal.placements.map((p) => (
                                    <View key={p.id} style={styles.placementRow}>
                                        <View style={{ flex: 1 }}>
                                            <Text style={{ color: theme.colors.text, fontFamily: theme.fonts.medium, fontSize: 13.5 }}>
                                                {DAY_SHORT[p.day]} at {minutesToTime12h(p.start)} ({p.duration}m)
                                            </Text>
                                            {p.fallbackNote && (
                                                <Text style={{ color: theme.colors.textSecondary, fontSize: 11.5 }}>
                                                    {p.fallbackNote}
                                                </Text>
                                            )}
                                        </View>
                                        <View style={{ flexDirection: "row", gap: 6 }}>
                                            <Pressable
                                                onPress={() => {
                                                    Haptics.selectionAsync();
                                                    onChangeDraft({
                                                        ...draft,
                                                        goals: draft.goals.map((g) =>
                                                            g.id === goal.id
                                                                ? {
                                                                      ...g,
                                                                      placements: g.placements.map((x) =>
                                                                          x.id === p.id
                                                                              ? { ...x, accepted: !x.accepted }
                                                                              : x
                                                                      ),
                                                                  }
                                                                : g
                                                        ),
                                                    });
                                                }}
                                                style={[
                                                    styles.miniBtn,
                                                    {
                                                        backgroundColor: p.accepted
                                                            ? theme.colors.primary
                                                            : theme.colors.primarySoft,
                                                    },
                                                ]}
                                            >
                                                <Text
                                                    style={{
                                                        color: p.accepted
                                                            ? theme.colors.onPrimary
                                                            : theme.colors.primaryText,
                                                        fontFamily: theme.fonts.bold,
                                                        fontSize: 12,
                                                    }}
                                                >
                                                    {p.accepted ? "Accepted" : "Accept"}
                                                </Text>
                                            </Pressable>
                                            <Pressable
                                                onPress={() => setMoveTarget({ goalId: goal.id, placement: p })}
                                                style={[styles.miniBtn, { backgroundColor: theme.colors.surfaceMuted }]}
                                            >
                                                <Text style={{ color: theme.colors.text, fontFamily: theme.fonts.medium, fontSize: 12 }}>
                                                    Move
                                                </Text>
                                            </Pressable>
                                            <Pressable
                                                onPress={() => {
                                                    onChangeDraft({
                                                        ...draft,
                                                        goals: draft.goals.map((g) =>
                                                            g.id === goal.id
                                                                ? {
                                                                      ...g,
                                                                      placements: g.placements.filter(
                                                                          (x) => x.id !== p.id
                                                                      ),
                                                                  }
                                                                : g
                                                        ),
                                                    });
                                                }}
                                                style={[styles.miniBtn, { backgroundColor: theme.colors.surfaceMuted }]}
                                            >
                                                <Ionicons name="close" size={14} color={theme.colors.textSecondary} />
                                            </Pressable>
                                        </View>
                                    </View>
                                ))}
                            </View>
                        ))}

                        <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 }}>
                            <Pressable
                                onPress={() => {
                                    const nextSeed = seed + 1;
                                    setSeed(nextSeed);
                                    runSuggestions(nextSeed);
                                }}
                            >
                                <Text style={{ color: theme.colors.primaryText, fontFamily: theme.fonts.bold, fontSize: 13 }}>
                                    Try different times
                                </Text>
                            </Pressable>
                            <Pressable
                                onPress={() => {
                                    const allAccepted = draft.goals.map((g) => ({
                                        ...g,
                                        placements: g.placements.map((p) => ({ ...p, accepted: true })),
                                    }));
                                    commitAcceptedGoalsAndContinue(allAccepted);
                                }}
                            >
                                <Text style={{ color: theme.colors.primaryText, fontFamily: theme.fonts.bold, fontSize: 13 }}>
                                    Accept all
                                </Text>
                            </Pressable>
                        </View>
                    </View>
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
                        if (subStep === "suggest") setSubStep("window");
                        else if (subStep === "window") setSubStep("freq");
                        else if (subStep === "freq" && goalCardIdx > 0) setGoalCardIdx(goalCardIdx - 1);
                        else if (subStep === "freq") setSubStep("pick");
                        else if (subStep === "pick") setSubStep("entry");
                        else onBack();
                    }}
                >
                    <Ionicons name="arrow-back" size={18} color={theme.colors.text} />
                    <Text style={[styles.backBtnText, { color: theme.colors.text, fontFamily: theme.fonts.bold }]}>
                        Back
                    </Text>
                </Pressable>

                {subStep !== "entry" && (
                    <Pressable
                        style={[
                            styles.nextBtn,
                            { backgroundColor: theme.colors.primary, shadowColor: theme.colors.primary },
                        ]}
                        onPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                            if (subStep === "pick") {
                                if (draft.goals.length === 0) {
                                    onContinue();
                                } else {
                                    setGoalCardIdx(0);
                                    setSubStep("freq");
                                }
                            } else if (subStep === "freq") {
                                if (goalCardIdx < draft.goals.length - 1) {
                                    setGoalCardIdx(goalCardIdx + 1);
                                } else {
                                    setGoalCardIdx(0);
                                    setSubStep("window");
                                }
                            } else if (subStep === "window") {
                                if (goalCardIdx < draft.goals.length - 1) {
                                    setGoalCardIdx(goalCardIdx + 1);
                                } else {
                                    runSuggestions(seed);
                                }
                            } else {
                                commitAcceptedGoalsAndContinue(draft.goals);
                            }
                        }}
                    >
                        <Text style={[styles.nextBtnText, { color: theme.colors.onPrimary, fontFamily: theme.fonts.bold }]}>
                            {subStep === "pick" && draft.goals.length === 0
                                ? "Not right now"
                                : subStep === "suggest"
                                ? "Continue"
                                : "Next"}
                        </Text>
                        <Ionicons name="arrow-forward" size={18} color={theme.colors.onPrimary} />
                    </Pressable>
                )}
            </View>

            <ModalSheet
                visible={moveTarget !== null}
                onClose={() => setMoveTarget(null)}
                title="Move Suggestion"
                subtitle={moveTarget ? DAY_SHORT[moveTarget.placement.day] : undefined}
            >
                {moveTarget && (
                    <View style={{ gap: 14, paddingBottom: 8 }}>
                        <View style={{ alignItems: "center", backgroundColor: theme.colors.surfaceMuted, borderRadius: 14, paddingVertical: 8 }}>
                            <InteractiveTimeCard
                                time={minutesToTime12h(moveTarget.placement.start)}
                                onChange={(val: string) => {
                                    const nextStart = timeStrToMinutes(val);
                                    setMoveTarget((prev) =>
                                        prev
                                            ? {
                                                  ...prev,
                                                  placement: { ...prev.placement, start: nextStart },
                                              }
                                            : null
                                    );
                                }}
                                isSleepStep={false}
                                isEmbedded={true}
                            />
                        </View>
                        <Pressable
                            onPress={() => {
                                onChangeDraft({
                                    ...draft,
                                    goals: draft.goals.map((g) =>
                                        g.id === moveTarget.goalId
                                            ? {
                                                  ...g,
                                                  placements: g.placements.map((p) =>
                                                      p.id === moveTarget.placement.id
                                                          ? { ...moveTarget.placement, accepted: true, fallbackNote: undefined }
                                                          : p
                                                  ),
                                              }
                                            : g
                                    ),
                                });
                                setMoveTarget(null);
                            }}
                            style={{
                                height: 48,
                                borderRadius: themeTokens.borderRadius.md,
                                backgroundColor: theme.colors.primary,
                                alignItems: "center",
                                justifyContent: "center",
                            }}
                        >
                            <Text style={{ color: theme.colors.onPrimary, fontFamily: theme.fonts.bold, fontSize: 15 }}>
                                Save &amp; Accept
                            </Text>
                        </Pressable>
                    </View>
                )}
            </ModalSheet>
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
    scrollContent: { paddingHorizontal: 22, paddingTop: 8, paddingBottom: 24 },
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
    chipGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
    chip: {
        flexDirection: "row",
        alignItems: "center",
        gap: 7,
        paddingHorizontal: 14,
        paddingVertical: 10,
        minHeight: 46,
        borderRadius: themeTokens.borderRadius.full,
        borderWidth: 1.5,
    },
    customRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        padding: 6,
        paddingLeft: 12,
        borderRadius: themeTokens.borderRadius.md,
        borderWidth: 1,
    },
    customInput: { flex: 1, height: 38, fontSize: 14 },
    customAddBtn: {
        paddingHorizontal: 14,
        height: 36,
        borderRadius: themeTokens.borderRadius.sm,
        alignItems: "center",
        justifyContent: "center",
    },
    dupCard: {
        padding: 12,
        borderRadius: themeTokens.borderRadius.md,
        borderWidth: 1,
        gap: 8,
    },
    goalCard: {
        padding: 18,
        borderRadius: themeTokens.borderRadius.xl,
        borderWidth: 1.5,
        gap: 14,
    },
    stepperRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 12,
    },
    stepBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: "center",
        justifyContent: "center",
    },
    durRow: { flexDirection: "row", gap: 8 },
    durChip: {
        flex: 1,
        height: 40,
        borderRadius: themeTokens.borderRadius.full,
        borderWidth: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    windowCard: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 16,
        borderRadius: themeTokens.borderRadius.lg,
        borderWidth: 1.5,
        minHeight: 58,
    },
    dayTabsRow: { flexDirection: "row", gap: 6 },
    dayTab: {
        flex: 1,
        height: 36,
        borderRadius: 10,
        alignItems: "center",
        justifyContent: "center",
    },
    dayPreviewBox: {
        padding: 12,
        borderRadius: themeTokens.borderRadius.md,
        borderWidth: 1,
        gap: 6,
    },
    ghostBlock: {
        borderWidth: 1.5,
        borderStyle: "dashed",
        borderRadius: 8,
        paddingHorizontal: 10,
        paddingVertical: 6,
    },
    goalSugCard: {
        padding: 14,
        borderRadius: themeTokens.borderRadius.lg,
        borderWidth: 1,
        gap: 8,
    },
    placementRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingTop: 4,
    },
    miniBtn: {
        paddingHorizontal: 10,
        height: 32,
        borderRadius: 8,
        alignItems: "center",
        justifyContent: "center",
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
