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
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../../context/ThemeContext";
import { getCategoryColor, getSoftTint } from "../../constants/categoryColors";
import { themeTokens } from "../../constants/themeTokens";
import * as Haptics from "../../utils/haptics";
import { getRoutineIcon } from "../../utils/utils";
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
import { TimePicker } from "../ui/TimePicker";
import { Button } from "../ui/Button";
import { ModalSheet } from "../ui/ModalSheet";
import { SetupBottomBar } from "./SetupBottomBar";
import { SetupStepHeader } from "./SetupStepHeader";
import { G2View } from "../ui/G2View";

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

const DAY_LETTER: Record<DayIndex, string> = {
    0: "S",
    1: "M",
    2: "T",
    3: "W",
    4: "T",
    5: "F",
    6: "S",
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
    const mode = theme.isDarkMode ? "dark" : "light";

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

    const cardShadow = Platform.select({
        ios: {
            shadowColor: themeTokens.colors.shadow,
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: theme.isDarkMode ? 0.22 : 0.04,
            shadowRadius: 8,
        },
        android: { elevation: 2 },
        web: { boxShadow: "0 2px 8px rgba(0,0,0,0.04)" },
    });

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <SetupStepHeader
                    gradientHero={false}
                    icon="flag-outline"
                    eyebrow="REVIEW · WHAT MATTERS"
                    title={
                        subStep === "entry"
                            ? "Is there anything you want to make more time for?"
                            : subStep === "pick"
                            ? "What would you like to fit into your week?"
                            : subStep === "freq" && currentGoal
                            ? `How often do you want to do ${currentGoal.title}?`
                            : subStep === "window" && currentGoal
                            ? `When do you like to do ${currentGoal.title}?`
                            : "Here are a few open slots"
                    }
                    onSkip={() => {
                        Haptics.softAsync();
                        onSkipAll();
                    }}
                    skipLabel="Skip All"
                />
            </View>

            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
            >
                {subStep === "entry" && (
                    <View style={styles.entryStack}>
                        <Pressable
                            onPress={() => {
                                Haptics.selectionAsync();
                                setSubStep("pick");
                            }}
                            style={({ pressed }) => [
                                styles.heroEntryOuter,
                                {
                                    backgroundColor: theme.colors.primarySoft,
                                    borderColor: theme.colors.primary,
                                    transform: pressed ? [{ translateY: 2 }] : [],
                                },
                            ]}
                        >
                            <LinearGradient
                                colors={theme.gradients.hero}
                                locations={theme.gradients.heroLocations}
                                start={theme.gradients.direction.start}
                                end={theme.gradients.direction.end}
                                style={styles.heroEntryGradient}
                            >
                                <View style={styles.entryRow}>
                                    <G2View style={[styles.iconSquircle, { backgroundColor: theme.colors.primary }]}>
                                        <Ionicons name="sparkles-outline" size={20} color={theme.colors.onPrimary} />
                                    </G2View>
                                    <View style={styles.entryTextCol}>
                                        <Text style={[styles.choiceTitle, { color: theme.colors.text, fontFamily: theme.fonts.bold }]}>
                                            Yes, pick goals
                                        </Text>
                                        <Text
                                            style={[styles.choiceDesc, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
                                        >
                                            Find open slots for what matters
                                        </Text>
                                    </View>
                                    <View style={[styles.chevronPill, { backgroundColor: theme.colors.primary }]}>
                                        <Ionicons name="chevron-forward" size={16} color={theme.colors.onPrimary} />
                                    </View>
                                </View>

                                <View style={[styles.entryDivider, { backgroundColor: theme.colors.divider }]} />

                                <View style={styles.previewChipRow}>
                                    {["Reading", "Workout", "Meditation", "Side project"].map((label) => (
                                        <View
                                            key={label}
                                            style={[
                                                styles.previewChip,
                                                {
                                                    backgroundColor: theme.isDarkMode
                                                        ? "rgba(255,255,255,0.08)"
                                                        : "rgba(255,255,255,0.85)",
                                                },
                                            ]}
                                        >
                                            <Text
                                                style={[
                                                    styles.previewChipText,
                                                    { color: theme.colors.text, fontFamily: theme.fonts.medium },
                                                ]}
                                            >
                                                {label}
                                            </Text>
                                        </View>
                                    ))}
                                </View>
                            </LinearGradient>
                        </Pressable>

                        <Pressable
                            onPress={() => {
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                onContinue();
                            }}
                            style={({ pressed }) => [
                                styles.secondaryEntryCard,
                                {
                                    backgroundColor: theme.colors.surface,
                                    borderColor: theme.colors.border,
                                    transform: pressed ? [{ translateY: 2 }] : [],
                                },
                            ]}
                        >
                            <View style={styles.entryRow}>
                                <G2View style={[styles.iconSquircle, { backgroundColor: theme.colors.surfaceMuted }]}>
                                    <Ionicons name="arrow-forward" size={20} color={theme.colors.text} />
                                </G2View>
                                <View style={styles.entryTextCol}>
                                    <Text style={[styles.choiceTitle, { color: theme.colors.text, fontFamily: theme.fonts.bold }]}>
                                        Not right now
                                    </Text>
                                    <Text
                                        style={[styles.choiceDesc, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}
                                    >
                                        Jump straight to your timeline
                                    </Text>
                                </View>
                                <Ionicons name="chevron-forward" size={18} color={theme.colors.textSecondary} />
                            </View>
                        </Pressable>
                    </View>
                )}

                {subStep === "pick" && (
                    <G2View
                        style={[
                            styles.sectionCard,
                            cardShadow,
                            { backgroundColor: theme.colors.surface },
                        ]}
                    >
                        <Text
                            style={[
                                styles.sectionLabel,
                                { color: theme.colors.textSecondary, fontFamily: theme.fonts.bold },
                            ]}
                        >
                            Pick your goals
                        </Text>
                        <View style={styles.goalGrid}>
                            {GOAL_PRESETS.map((preset) => {
                                const selected = draft.goals.some(
                                    (g) =>
                                        normalizeActivityTitle(g.title) ===
                                        normalizeActivityTitle(preset.title)
                                );
                                const accentColor =
                                    getCategoryColor(preset.imageKey, theme.isDarkMode) ??
                                    theme.colors.primary;
                                const softTint = getSoftTint(accentColor, mode);
                                const iconName = getRoutineIcon(preset.imageKey);

                                return (
                                    <Pressable
                                        key={preset.id}
                                        onPress={() => toggleGoalPreset(preset)}
                                        style={({ pressed }) => [
                                            styles.goalPickTile,
                                            {
                                                backgroundColor: selected
                                                    ? theme.colors.primarySoft
                                                    : theme.colors.surface,
                                                borderColor: selected
                                                    ? theme.colors.primary
                                                    : theme.colors.border,
                                                transform: pressed ? [{ translateY: 2 }] : [],
                                            },
                                        ]}
                                    >
                                        <View style={styles.goalPickTop}>
                                            <G2View
                                                style={[
                                                    styles.goalPickIcon,
                                                    {
                                                        backgroundColor: selected
                                                            ? theme.colors.primary
                                                            : softTint,
                                                    },
                                                ]}
                                            >
                                                <Ionicons
                                                    name={selected ? "checkmark" : iconName}
                                                    size={16}
                                                    color={selected ? theme.colors.onPrimary : accentColor}
                                                />
                                            </G2View>
                                            <View
                                                style={[
                                                    styles.durationPill,
                                                    {
                                                        backgroundColor: selected
                                                            ? theme.colors.primary
                                                            : theme.colors.surfaceMuted,
                                                    },
                                                ]}
                                            >
                                                <Text
                                                    style={{
                                                        color: selected
                                                            ? theme.colors.onPrimary
                                                            : theme.colors.textSecondary,
                                                        fontFamily: theme.fonts.bold,
                                                        fontSize: 11,
                                                    }}
                                                >
                                                    {preset.defaultMin}m
                                                </Text>
                                            </View>
                                        </View>
                                        <View style={{ gap: 2 }}>
                                            <Text
                                                numberOfLines={1}
                                                style={{
                                                    color: selected
                                                        ? theme.colors.primaryText
                                                        : theme.colors.text,
                                                    fontFamily: theme.fonts.bold,
                                                    fontSize: 14.5,
                                                }}
                                            >
                                                {preset.title}
                                            </Text>
                                            <Text
                                                numberOfLines={1}
                                                style={{
                                                    color: selected
                                                        ? theme.colors.primaryText
                                                        : theme.colors.textSecondary,
                                                    fontFamily: theme.fonts.regular,
                                                    fontSize: 11.5,
                                                }}
                                            >
                                                {preset.defaultDays}× per week
                                            </Text>
                                        </View>
                                    </Pressable>
                                );
                            })}

                            <Pressable
                                onPress={() => setCustomOpen((p) => !p)}
                                style={({ pressed }) => [
                                    styles.goalPickTile,
                                    {
                                        backgroundColor: customOpen
                                            ? theme.colors.primarySoft
                                            : theme.colors.surface,
                                        borderColor: customOpen
                                            ? theme.colors.primary
                                            : theme.colors.border,
                                        transform: pressed ? [{ translateY: 2 }] : [],
                                    },
                                ]}
                            >
                                <View style={styles.goalPickTop}>
                                    <G2View
                                        style={[
                                            styles.goalPickIcon,
                                            {
                                                backgroundColor: customOpen
                                                    ? theme.colors.primary
                                                    : theme.colors.primarySoft,
                                            },
                                        ]}
                                    >
                                        <Ionicons
                                            name="add"
                                            size={18}
                                            color={customOpen ? theme.colors.onPrimary : theme.colors.primary}
                                        />
                                    </G2View>
                                    <View
                                        style={[
                                            styles.durationPill,
                                            {
                                                backgroundColor: customOpen
                                                    ? theme.colors.primary
                                                    : theme.colors.surfaceMuted,
                                            },
                                        ]}
                                    >
                                        <Text
                                            style={{
                                                color: customOpen
                                                    ? theme.colors.onPrimary
                                                    : theme.colors.textSecondary,
                                                fontFamily: theme.fonts.bold,
                                                fontSize: 11,
                                            }}
                                        >
                                            Custom
                                        </Text>
                                    </View>
                                </View>
                                <View style={{ gap: 2 }}>
                                    <Text
                                        numberOfLines={1}
                                        style={{
                                            color: customOpen ? theme.colors.primaryText : theme.colors.text,
                                            fontFamily: theme.fonts.bold,
                                            fontSize: 14.5,
                                        }}
                                    >
                                        Custom goal
                                    </Text>
                                    <Text
                                        numberOfLines={1}
                                        style={{
                                            color: customOpen
                                                ? theme.colors.primaryText
                                                : theme.colors.textSecondary,
                                            fontFamily: theme.fonts.regular,
                                            fontSize: 11.5,
                                        }}
                                    >
                                        Add your own
                                    </Text>
                                </View>
                            </Pressable>
                        </View>

                        {customOpen && (
                            <G2View
                                style={[
                                    styles.customRow,
                                    { backgroundColor: theme.colors.surfaceMuted },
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
                            </G2View>
                        )}

                        {dupWarning && (
                            <G2View
                                style={[
                                    styles.dupCard,
                                    { backgroundColor: theme.colors.surfaceMuted },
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
                            </G2View>
                        )}
                    </G2View>
                )}

                {subStep === "freq" && currentGoal && (
                    <G2View
                        style={[
                            styles.goalCard,
                            cardShadow,
                            { backgroundColor: theme.colors.surface },
                        ]}
                    >
                        <Text
                            style={[
                                styles.sectionLabel,
                                { color: theme.colors.textSecondary, fontFamily: theme.fonts.bold },
                            ]}
                        >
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
                                style={({ pressed }) => [
                                    styles.stepBtn,
                                    {
                                        backgroundColor: theme.colors.surface,
                                        borderColor: theme.colors.border,
                                        transform: pressed ? [{ translateY: 2 }] : [],
                                    },
                                ]}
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
                                style={({ pressed }) => [
                                    styles.stepBtn,
                                    {
                                        backgroundColor: theme.colors.surface,
                                        borderColor: theme.colors.border,
                                        transform: pressed ? [{ translateY: 2 }] : [],
                                    },
                                ]}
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
                                        style={({ pressed }) => [
                                            styles.durChip,
                                            {
                                                backgroundColor: active
                                                    ? theme.colors.primarySoft
                                                    : theme.colors.surface,
                                                borderColor: active
                                                    ? theme.colors.primary
                                                    : theme.colors.border,
                                                transform: pressed ? [{ translateY: 2 }] : [],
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
                    </G2View>
                )}

                {subStep === "window" && currentGoal && (
                    <View style={styles.windowGrid}>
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
                                    style={({ pressed }) => [
                                        styles.windowTile,
                                        {
                                            backgroundColor: active
                                                ? theme.colors.primarySoft
                                                : theme.colors.surface,
                                            borderColor: active
                                                ? theme.colors.primary
                                                : theme.colors.border,
                                            transform: pressed ? [{ translateY: 2 }] : [],
                                        },
                                    ]}
                                >
                                    <View style={styles.bentoTopRow}>
                                        <G2View
                                            style={[
                                                styles.goalPickIcon,
                                                {
                                                    backgroundColor: active
                                                        ? theme.colors.primary
                                                        : theme.colors.surfaceMuted,
                                                },
                                            ]}
                                        >
                                            <Ionicons
                                                name={opt.icon}
                                                size={18}
                                                color={active ? theme.colors.onPrimary : theme.colors.textSecondary}
                                            />
                                        </G2View>
                                        {active && (
                                            <Ionicons name="checkmark-circle" size={18} color={theme.colors.primary} />
                                        )}
                                    </View>
                                    <Text
                                        style={{
                                            color: active ? theme.colors.primaryText : theme.colors.text,
                                            fontFamily: theme.fonts.bold,
                                            fontSize: 15,
                                        }}
                                    >
                                        {opt.label}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>
                )}

                {subStep === "suggest" && (
                    <View style={{ gap: 14 }}>
                        <G2View
                            style={[
                                styles.sectionCard,
                                cardShadow,
                                { backgroundColor: theme.colors.surface },
                            ]}
                        >
                            <Text
                                style={[
                                    styles.sectionLabel,
                                    { color: theme.colors.textSecondary, fontFamily: theme.fonts.bold },
                                ]}
                            >
                                Weekly preview
                            </Text>
                            {/* 7-column weekly strip */}
                            <View style={styles.dayTabsRow}>
                                {([1, 2, 3, 4, 5, 6, 0] as DayIndex[]).map((d) => {
                                    const active = selectedDayTab === d;
                                    const hasPlacement = draft.goals.some((g) =>
                                        g.placements.some((p) => p.day === d)
                                    );
                                    return (
                                        <Pressable
                                            key={d}
                                            onPress={() => setSelectedDayTab(d)}
                                            style={({ pressed }) => [
                                                styles.dayStripTile,
                                                {
                                                    backgroundColor: active
                                                        ? theme.colors.primarySoft
                                                        : theme.colors.surface,
                                                    borderColor: active
                                                        ? theme.colors.primary
                                                        : theme.colors.border,
                                                    transform: pressed ? [{ translateY: 2 }] : [],
                                                },
                                            ]}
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
                                                {DAY_LETTER[d]}
                                            </Text>
                                            <View
                                                style={[
                                                    styles.dayStripDot,
                                                    {
                                                        backgroundColor: hasPlacement
                                                            ? theme.colors.primary
                                                            : "transparent",
                                                    },
                                                ]}
                                            />
                                        </Pressable>
                                    );
                                })}
                            </View>

                            {/* Ghost preview for selected day */}
                            <G2View
                                style={[
                                    styles.dayPreviewBox,
                                    { backgroundColor: theme.colors.surfaceMuted },
                                ]}
                            >
                                {expandedSelectedDay.blocks.map((b) => (
                                    <Text
                                        key={b.id}
                                        style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.regular, fontSize: 12 }}
                                    >
                                        • {b.title} ({minutesToTime12h(b.start)} –{" "}
                                        {minutesToTime12h((b.start + b.duration) % 1440)})
                                    </Text>
                                ))}
                                {ghostPlacementsForDay.map(({ goal, placement }) => (
                                    <G2View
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
                                                fontSize: 12,
                                            }}
                                        >
                                            {placement.accepted ? "✓ Accepted: " : "Suggested: "}
                                            {goal.title} · {minutesToTime12h(placement.start)} ({placement.duration}m)
                                        </Text>
                                    </G2View>
                                ))}
                                {expandedSelectedDay.blocks.length === 0 &&
                                    ghostPlacementsForDay.length === 0 && (
                                        <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.regular, fontSize: 12 }}>
                                            Open day ({minutesToTime12h(expandedSelectedDay.wake)} –{" "}
                                            {minutesToTime12h(expandedSelectedDay.sleep)})
                                        </Text>
                                    )}
                            </G2View>
                        </G2View>

                        {/* Per-goal suggestion list */}
                        {draft.goals.map((goal) => {
                            const accentColor =
                                getCategoryColor(goal.imageKey, theme.isDarkMode) ??
                                theme.colors.primary;
                            const softTint = getSoftTint(accentColor, mode);
                            const iconName = getRoutineIcon(goal.imageKey);

                            return (
                                <G2View
                                    key={goal.id}
                                    style={[
                                        styles.goalSugCard,
                                        cardShadow,
                                        { backgroundColor: theme.colors.surface },
                                    ]}
                                >
                                    <View style={styles.goalSugHeader}>
                                        <G2View style={[styles.goalPickIcon, { backgroundColor: softTint }]}>
                                            <Ionicons name={iconName} size={16} color={accentColor} />
                                        </G2View>
                                        <Text style={{ flex: 1, color: theme.colors.text, fontFamily: theme.fonts.bold, fontSize: 15 }}>
                                            {goal.title}
                                        </Text>
                                        <View style={[styles.durationPill, { backgroundColor: theme.colors.surfaceMuted }]}>
                                            <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.bold, fontSize: 11 }}>
                                                {goal.timesPerWeek}× · {goal.durationMin}m
                                            </Text>
                                        </View>
                                    </View>
                                    {goal.statusMessage && (
                                        <Text style={{ color: theme.colors.warningText, fontFamily: theme.fonts.medium, fontSize: 12 }}>
                                            {goal.statusMessage}
                                        </Text>
                                    )}
                                    {goal.placements.map((p, pIdx) => (
                                        <React.Fragment key={p.id}>
                                            {pIdx > 0 && (
                                                <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: theme.colors.divider }} />
                                            )}
                                            <View style={styles.placementRow}>
                                                <View style={{ flex: 1 }}>
                                                    <Text style={{ color: theme.colors.text, fontFamily: theme.fonts.medium, fontSize: 14 }}>
                                                        {DAY_SHORT[p.day]} at {minutesToTime12h(p.start)} ({p.duration}m)
                                                    </Text>
                                                    {p.fallbackNote && (
                                                        <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.regular, fontSize: 12 }}>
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
                                        </React.Fragment>
                                    ))}
                                </G2View>
                            );
                        })}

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

            <SetupBottomBar
                onBack={() => {
                    if (subStep === "suggest") setSubStep("window");
                    else if (subStep === "window") setSubStep("freq");
                    else if (subStep === "freq" && goalCardIdx > 0) setGoalCardIdx(goalCardIdx - 1);
                    else if (subStep === "freq") setSubStep("pick");
                    else if (subStep === "pick") setSubStep("entry");
                    else onBack();
                }}
                onNext={() => {
                    if (subStep === "entry") {
                        onContinue();
                    } else if (subStep === "pick") {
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
                nextLabel={
                    subStep === "entry" || (subStep === "pick" && draft.goals.length === 0)
                        ? "Not right now"
                        : subStep === "suggest"
                        ? "Continue"
                        : "Next"
                }
            />

            <ModalSheet
                visible={moveTarget !== null}
                onClose={() => setMoveTarget(null)}
                title="Move Suggestion"
                subtitle={moveTarget ? DAY_SHORT[moveTarget.placement.day] : undefined}
            >
                {moveTarget && (
                    <View style={{ gap: 14, paddingBottom: 8 }}>
                        <G2View style={{ alignItems: "center", backgroundColor: theme.colors.surfaceMuted, borderRadius: 14, borderCurve: "continuous", paddingVertical: 8 }}>
                            <TimePicker
                                value={minutesToTime12h(moveTarget.placement.start)}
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
                                showQuickChips={false}
                                showPreviewBadge={false}
                            />
                        </G2View>
                        <Button
                            title="Save & Accept"
                            variant="primary"
                            size="lg"
                            fullWidth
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
                        />
                    </View>
                )}
            </ModalSheet>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { paddingHorizontal: 22, paddingTop: 12 },
    scrollContent: { paddingHorizontal: 22, paddingTop: 4, paddingBottom: 24 },
    sectionCard: {
        borderRadius: 24,
        borderCurve: "continuous",
        padding: 18,
        gap: 12,
    },
    sectionLabel: {
        fontSize: 13.5,
    },
    entryStack: {
        gap: 14,
    },
    heroEntryOuter: {
        borderRadius: 20,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderBottomWidth: 4,
        overflow: "hidden",
    },
    heroEntryGradient: {
        padding: 20,
        gap: 14,
    },
    entryRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
    },
    entryTextCol: {
        flex: 1,
        gap: 4,
    },
    chevronPill: {
        width: 30,
        height: 30,
        borderRadius: 15,
        alignItems: "center",
        justifyContent: "center",
    },
    entryDivider: {
        height: StyleSheet.hairlineWidth,
        width: "100%",
    },
    previewChipRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
    },
    previewChip: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 999,
    },
    previewChipText: {
        fontSize: 12,
    },
    secondaryEntryCard: {
        borderRadius: 20,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderBottomWidth: 4,
        padding: 18,
    },
    howItWorksCard: {
        borderRadius: 24,
        borderCurve: "continuous",
        padding: 18,
        gap: 12,
    },
    howRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
    },
    howIcon: {
        width: 34,
        height: 34,
        borderRadius: 11,
        borderCurve: "continuous",
        alignItems: "center",
        justifyContent: "center",
    },
    howTextCol: {
        flex: 1,
        gap: 2,
    },
    howTitle: {
        fontSize: 14,
    },
    howDesc: {
        fontSize: 12,
        lineHeight: 17,
    },
    bentoGrid: {
        flexDirection: "row",
        gap: 12,
    },
    bentoCard: {
        flex: 1,
        minHeight: 148,
        padding: 18,
        borderRadius: 24,
        borderCurve: "continuous",
        borderWidth: 0,
        justifyContent: "space-between",
        gap: 14,
    },
    bentoTopRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    iconSquircle: {
        width: 44,
        height: 44,
        borderRadius: 14,
        borderCurve: "continuous",
        alignItems: "center",
        justifyContent: "center",
    },
    bentoTextWrap: {
        gap: 4,
    },
    choiceTitle: { fontSize: 16, lineHeight: 20 },
    choiceDesc: { fontSize: 12.5, lineHeight: 17 },
    goalGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
        rowGap: 10,
    },
    goalPickTile: {
        width: "48%",
        borderRadius: 20,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderBottomWidth: 4,
        padding: 14,
        gap: 12,
        justifyContent: "space-between",
    },
    goalPickTop: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
    },
    goalPickIcon: {
        width: 34,
        height: 34,
        borderRadius: 11,
        borderCurve: "continuous",
        alignItems: "center",
        justifyContent: "center",
    },
    durationPill: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 999,
    },
    windowGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
        rowGap: 12,
    },
    windowTile: {
        width: "48%",
        minHeight: 106,
        padding: 16,
        borderRadius: 20,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderBottomWidth: 4,
        justifyContent: "space-between",
        gap: 12,
    },
    customRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        padding: 6,
        paddingLeft: 16,
        minHeight: 48,
        borderRadius: 18,
        borderCurve: "continuous",
        borderWidth: 0,
    },
    customInput: { flex: 1, height: 38, fontSize: 15 },
    customAddBtn: {
        paddingHorizontal: 14,
        height: 36,
        borderRadius: 999,
        alignItems: "center",
        justifyContent: "center",
    },
    dupCard: {
        padding: 12,
        borderRadius: 16,
        borderCurve: "continuous",
        borderWidth: 0,
        gap: 8,
    },
    goalCard: {
        padding: 18,
        borderRadius: 24,
        borderCurve: "continuous",
        borderWidth: 0,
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
        borderWidth: 1.5,
        borderBottomWidth: 3,
        alignItems: "center",
        justifyContent: "center",
    },
    durRow: { flexDirection: "row", gap: 8 },
    durChip: {
        flex: 1,
        height: 40,
        borderRadius: 999,
        borderWidth: 1.5,
        borderBottomWidth: 3,
        alignItems: "center",
        justifyContent: "center",
    },
    windowCard: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 16,
        borderRadius: 16,
        borderCurve: "continuous",
        borderWidth: 0,
        minHeight: 58,
    },
    dayTabsRow: { flexDirection: "row", gap: 6 },
    dayStripTile: {
        flex: 1,
        height: 50,
        borderRadius: 14,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderBottomWidth: 3,
        alignItems: "center",
        justifyContent: "center",
        gap: 4,
    },
    dayStripDot: {
        width: 5,
        height: 5,
        borderRadius: 2.5,
    },
    dayPreviewBox: {
        padding: 12,
        borderRadius: 16,
        borderCurve: "continuous",
        borderWidth: 0,
        gap: 6,
    },
    ghostBlock: {
        borderWidth: 1.5,
        borderStyle: "dashed",
        borderRadius: 8,
        borderCurve: "continuous",
        paddingHorizontal: 10,
        paddingVertical: 6,
    },
    goalSugCard: {
        padding: 18,
        borderRadius: 24,
        borderCurve: "continuous",
        borderWidth: 0,
        gap: 10,
    },
    goalSugHeader: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
    },
    placementRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingVertical: 6,
    },
    miniBtn: {
        paddingHorizontal: 10,
        height: 32,
        borderRadius: 999,
        alignItems: "center",
        justifyContent: "center",
    },
});
