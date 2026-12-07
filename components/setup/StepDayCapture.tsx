import React, { useMemo, useState } from "react";
import {
    KeyboardAvoidingView,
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
import { getCategoryColor, getSoftTint } from "../../constants/categoryColors";
import { themeTokens } from "../../constants/themeTokens";
import * as Haptics from "../../utils/haptics";
import { inferImageKeyAndDuration, ParsedDayBlock } from "../../utils/routineParser";
import { getRoutineIcon } from "../../utils/utils";
import {
    ALL_DAYS,
    DraftActivity,
    expandToDay,
    getDefaultFlexibility,
    mergeParsedIntoDraft,
    minutesToTime12h,
    normalizeActivityTitle,
    ParsedActivityInput,
    SetupDraft,
    timeStrToMinutes,
    WEEKDAYS,
} from "../../utils/setupDraft";
import { ModalSheet } from "../ui/ModalSheet";
import { InteractiveTimeCard } from "../SetupTimeSteps";
import { ActivityShortcut, MAJOR_ACTIVITY_SHORTCUTS } from "./dayCanvasUtils";
import { DayComposer } from "./DayComposer";
import { MiniTimelineStrip } from "./MiniTimelineStrip";

if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
    const isNewArch =
        Boolean((globalThis as any).nativeFabricUIManager) ||
        Boolean((globalThis as any).__turboModuleProxy);
    if (!isNewArch) {
        UIManager.setLayoutAnimationEnabledExperimental(true);
    }
}

interface StepDayCaptureProps {
    draft: SetupDraft;
    onChangeDraft: (next: SetupDraft) => void;
    onContinue: (updatedDraft?: SetupDraft) => void;
    onBack: () => void;
    onSkipAll: () => void;
}

export function StepDayCapture({
    draft,
    onChangeDraft,
    onContinue,
    onBack,
    onSkipAll,
}: StepDayCaptureProps) {
    const { theme } = useTheme();
    const mode = theme.isDarkMode ? "dark" : "light";

    const [customOpen, setCustomOpen] = useState(false);
    const [customName, setCustomName] = useState("");
    const [highlightedId, setHighlightedId] = useState<string | null>(null);
    const [lastRemoved, setLastRemoved] = useState<DraftActivity | null>(null);
    const [unparsedItems, setUnparsedItems] = useState<string[]>([]);

    const [mealsModalOpen, setMealsModalOpen] = useState(false);
    const [mealChoices, setMealChoices] = useState([
        { id: "breakfast", title: "Breakfast", imageKey: "breakfast", start: 8 * 60 + 30, duration: 30, enabled: true },
        { id: "lunch", title: "Lunch", imageKey: "lunch", start: 13 * 60, duration: 45, enabled: true },
        { id: "dinner", title: "Dinner", imageKey: "dinner", start: 19 * 60 + 30, duration: 45, enabled: true },
        { id: "snack", title: "Snack", imageKey: "snack", start: 16 * 60 + 30, duration: 15, enabled: false },
    ]);
    const [editingMealId, setEditingMealId] = useState<string | null>(null);

    const wakeStr = minutesToTime12h(draft.dayProfile.default.wake);
    const sleepStr = minutesToTime12h(draft.dayProfile.default.sleep);

    const previewBlocks: ParsedDayBlock[] = useMemo(() => {
        const mon = expandToDay(draft, 1);
        return mon.blocks.map((b) => ({
            id: b.id,
            task: b.title,
            time: minutesToTime12h(b.start),
            duration: b.duration,
            imageKey: b.imageKey,
            description: b.description,
            isMajor: b.flexibility === "fixed",
        }));
    }, [draft]);

    const handleParsed = (items: ParsedActivityInput[], unparsed: string[]) => {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        const { draft: nextDraft } = mergeParsedIntoDraft(draft, items);
        onChangeDraft(nextDraft);
        setUnparsedItems(unparsed);
        setLastRemoved(null);
    };

    const addChipActivity = (shortcut: ActivityShortcut, overrideTitle?: string) => {
        const title = (overrideTitle ?? shortcut.task).trim();
        if (!title) return;
        const norm = normalizeActivityTitle(title);

        const existing = draft.activities.find(
            (a) => normalizeActivityTitle(a.title) === norm
        );
        if (existing) {
            Haptics.selectionAsync();
            setHighlightedId(existing.id);
            setTimeout(() => setHighlightedId(null), 1200);
            return;
        }

        // Restore from session cache if user previously removed it
        const cached = draft.removedCache[norm];
        if (cached) {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            const nextCache = { ...draft.removedCache };
            delete nextCache[norm];
            onChangeDraft({
                ...draft,
                activities: [...draft.activities, cached],
                removedCache: nextCache,
            });
            return;
        }

        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        const inferred = inferImageKeyAndDuration(title);
        const imageKey =
            shortcut.imageKey && shortcut.imageKey !== "star"
                ? shortcut.imageKey
                : inferred.imageKey;

        const defaultStart =
            shortcut.preferredStartHour24 !== undefined
                ? shortcut.preferredStartHour24 * 60
                : (draft.dayProfile.default.wake + 60) % 1440;

        const isWeekdayDefault =
            norm === "work" || norm === "college" || norm === "study" || norm === "commute";

        const newAct: DraftActivity = {
            id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            title: title.slice(0, 48),
            kind: shortcut.isCustom ? "custom" : "preset",
            source: "chip",
            flexibility: getDefaultFlexibility(title, "chip"),
            imageKey,
            slots: [
                {
                    id: `slot-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                    days: isWeekdayDefault ? [...WEEKDAYS] : [...ALL_DAYS],
                    start: defaultStart,
                    duration: shortcut.defaultDuration,
                    repeat: { everyNWeeks: 1 },
                },
            ],
            fieldStatus: {
                days: "default",
                time: "default",
                variation: "default",
            },
        };

        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        onChangeDraft({
            ...draft,
            activities: [...draft.activities, newAct],
        });
        setLastRemoved(null);
    };

    const handleRemoveActivity = (act: DraftActivity) => {
        Haptics.selectionAsync();
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        const norm = normalizeActivityTitle(act.title);
        onChangeDraft({
            ...draft,
            activities: draft.activities.filter((a) => a.id !== act.id),
            removedCache: { ...draft.removedCache, [norm]: act },
        });
        setLastRemoved(act);
    };

    const handleUndoRemove = () => {
        if (!lastRemoved) return;
        Haptics.selectionAsync();
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        const norm = normalizeActivityTitle(lastRemoved.title);
        const nextCache = { ...draft.removedCache };
        delete nextCache[norm];
        onChangeDraft({
            ...draft,
            activities: [...draft.activities, lastRemoved],
            removedCache: nextCache,
        });
        setLastRemoved(null);
    };

    const handleAddCustom = () => {
        const trimmed = customName.trim();
        if (!trimmed) return;
        const customShortcut =
            MAJOR_ACTIVITY_SHORTCUTS.find((s) => s.isCustom) ?? MAJOR_ACTIVITY_SHORTCUTS[0];
        addChipActivity(customShortcut, trimmed);
        setCustomName("");
        setCustomOpen(false);
    };

    const handleSaveMeals = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

        let nextActivities = [...draft.activities];
        for (const m of mealChoices) {
            const norm = normalizeActivityTitle(m.title);
            const existingIdx = nextActivities.findIndex(
                (a) => normalizeActivityTitle(a.title) === norm
            );

            if (!m.enabled) {
                if (existingIdx >= 0) {
                    nextActivities.splice(existingIdx, 1);
                }
                continue;
            }

            const mealAct: DraftActivity = {
                id: existingIdx >= 0 ? nextActivities[existingIdx].id : `meal-${m.id}-${Date.now()}`,
                title: m.title,
                kind: "preset",
                source: "chip",
                flexibility: "flexible",
                allowOverlap: true,
                imageKey: m.imageKey,
                slots: [
                    {
                        id: `slot-${m.id}-${Date.now()}`,
                        days: [...ALL_DAYS],
                        start: m.start,
                        duration: m.duration,
                        repeat: { everyNWeeks: 1 },
                    },
                ],
                fieldStatus: {
                    days: "user-confirmed",
                    time: "user-confirmed",
                    variation: "user-confirmed",
                },
            };

            if (existingIdx >= 0) {
                nextActivities[existingIdx] = mealAct;
            } else {
                nextActivities.push(mealAct);
            }
        }

        onChangeDraft({ ...draft, activities: nextActivities });
        setEditingMealId(null);
        setMealsModalOpen(false);
    };

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
            <View style={styles.header}>
                <View style={styles.headerTop}>
                    <Text
                        style={[
                            styles.eyebrow,
                            { color: theme.colors.primaryText, fontFamily: theme.fonts.bold },
                        ]}
                    >
                        YOUR ROUTINE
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
                    What does your day usually include?
                </Text>
            </View>

            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
            >
                {/* a. Combined Voice/Text Composer */}
                <DayComposer
                    wakeTime={wakeStr}
                    sleepTime={sleepStr}
                    onParsed={handleParsed}
                />

                {unparsedItems.length > 0 && (
                    <View
                        style={[
                            styles.unparsedBox,
                            {
                                backgroundColor: theme.colors.surfaceMuted,
                                borderColor: theme.colors.border,
                            },
                        ]}
                    >
                        <Text
                            style={[
                                styles.unparsedText,
                                { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular },
                            ]}
                        >
                            We couldn&apos;t place: &quot;{unparsedItems[0]}&quot;
                        </Text>
                        <Pressable
                            onPress={() => {
                                setCustomName(unparsedItems[0]);
                                setCustomOpen(true);
                                setUnparsedItems([]);
                            }}
                        >
                            <Text
                                style={[
                                    styles.unparsedAction,
                                    { color: theme.colors.primaryText, fontFamily: theme.fonts.bold },
                                ]}
                            >
                                Add manually
                            </Text>
                        </Pressable>
                    </View>
                )}

                {/* b. Major Activity Chips */}
                <View style={styles.section}>
                    <Text
                        style={[
                            styles.sectionLabel,
                            { color: theme.colors.textSecondary, fontFamily: theme.fonts.bold },
                        ]}
                    >
                        or tap to add
                    </Text>
                    <View style={styles.chipGrid}>
                        {MAJOR_ACTIVITY_SHORTCUTS.map((shortcut) => {
                            const accentColor =
                                getCategoryColor(shortcut.imageKey, theme.isDarkMode) ??
                                theme.colors.primary;
                            const softTint = getSoftTint(accentColor, mode);
                            const iconName = getRoutineIcon(shortcut.imageKey);
                            const alreadyAdded =
                                !shortcut.isCustom &&
                                draft.activities.some(
                                    (a) =>
                                        normalizeActivityTitle(a.title) ===
                                        normalizeActivityTitle(shortcut.task)
                                );

                            return (
                                <Pressable
                                    key={shortcut.id}
                                    onPress={() => {
                                        if (shortcut.isCustom) {
                                            Haptics.selectionAsync();
                                            setCustomOpen((prev) => !prev);
                                        } else if (shortcut.id === "meals") {
                                            Haptics.selectionAsync();
                                            setMealsModalOpen(true);
                                        } else {
                                            addChipActivity(shortcut);
                                        }
                                    }}
                                    style={({ pressed }) => [
                                        styles.chip,
                                        {
                                            backgroundColor: alreadyAdded
                                                ? theme.colors.primarySoft
                                                : theme.colors.surface,
                                            borderColor: alreadyAdded
                                                ? theme.colors.primary
                                                : theme.colors.border,
                                            opacity: pressed ? 0.85 : 1,
                                        },
                                    ]}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Add ${shortcut.label}`}
                                >
                                    <View
                                        style={[
                                            styles.chipIcon,
                                            {
                                                backgroundColor: shortcut.isCustom
                                                    ? theme.colors.primarySoft
                                                    : softTint,
                                            },
                                        ]}
                                    >
                                        <Ionicons
                                            name={shortcut.isCustom ? "add" : iconName}
                                            size={15}
                                            color={
                                                shortcut.isCustom ? theme.colors.primary : accentColor
                                            }
                                        />
                                    </View>
                                    <Text
                                        style={[
                                            styles.chipLabel,
                                            {
                                                color: alreadyAdded
                                                    ? theme.colors.primaryText
                                                    : theme.colors.text,
                                                fontFamily: alreadyAdded
                                                    ? theme.fonts.bold
                                                    : theme.fonts.medium,
                                            },
                                        ]}
                                    >
                                        {shortcut.label}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>

                    {customOpen && (
                        <View
                            style={[
                                styles.customRow,
                                {
                                    backgroundColor: theme.colors.surface,
                                    borderColor: theme.colors.border,
                                },
                            ]}
                        >
                            <TextInput
                                style={[
                                    styles.customInput,
                                    { color: theme.colors.text, fontFamily: theme.fonts.medium },
                                ]}
                                placeholder="Activity name..."
                                placeholderTextColor={theme.colors.textSecondary}
                                value={customName}
                                onChangeText={setCustomName}
                                onSubmitEditing={handleAddCustom}
                                returnKeyType="done"
                                autoFocus
                            />
                            <Pressable
                                onPress={handleAddCustom}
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
                                    style={[
                                        styles.customAddText,
                                        {
                                            color: customName.trim()
                                                ? theme.colors.onPrimary
                                                : theme.colors.textSecondary,
                                            fontFamily: theme.fonts.bold,
                                        },
                                    ]}
                                >
                                    Add
                                </Text>
                            </Pressable>
                        </View>
                    )}
                </View>

                {/* c. Added so far list */}
                {draft.activities.length > 0 && (
                    <View style={styles.section}>
                        <Text
                            style={[
                                styles.sectionLabel,
                                { color: theme.colors.textSecondary, fontFamily: theme.fonts.bold },
                            ]}
                        >
                            Added so far ({draft.activities.length})
                        </Text>
                        <View style={styles.addedList}>
                            {draft.activities.map((act) => {
                                const needsCheck =
                                    act.fieldStatus.days === "parsed-uncertain" ||
                                    act.fieldStatus.time === "parsed-uncertain" ||
                                    act.fieldStatus.variation === "parsed-uncertain";
                                const isHighlighted = highlightedId === act.id;
                                const firstSlot = act.slots[0];

                                return (
                                    <View
                                        key={act.id}
                                        style={[
                                            styles.addedCard,
                                            {
                                                backgroundColor: isHighlighted
                                                    ? theme.colors.primarySoft
                                                    : theme.colors.surface,
                                                borderColor: isHighlighted
                                                    ? theme.colors.primary
                                                    : theme.colors.border,
                                            },
                                        ]}
                                    >
                                        <View style={{ flex: 1, gap: 2 }}>
                                            <View style={styles.addedTop}>
                                                <Text
                                                    style={[
                                                        styles.addedTitle,
                                                        {
                                                            color: theme.colors.text,
                                                            fontFamily: theme.fonts.bold,
                                                        },
                                                    ]}
                                                    numberOfLines={1}
                                                >
                                                    {act.title}
                                                </Text>
                                                {needsCheck && (
                                                    <View
                                                        style={[
                                                            styles.checkBadge,
                                                            {
                                                                backgroundColor: theme.isDarkMode
                                                                    ? "#2D1E0F"
                                                                    : "#FEF3C7",
                                                            },
                                                        ]}
                                                    >
                                                        <Text
                                                            style={[
                                                                styles.checkBadgeText,
                                                                {
                                                                    color: theme.isDarkMode
                                                                        ? "#FCD34D"
                                                                        : "#92400E",
                                                                    fontFamily: theme.fonts.bold,
                                                                },
                                                            ]}
                                                        >
                                                            Check this
                                                        </Text>
                                                    </View>
                                                )}
                                            </View>
                                            {firstSlot && (
                                                <Text
                                                    style={[
                                                        styles.addedMeta,
                                                        {
                                                            color: theme.colors.textSecondary,
                                                            fontFamily: theme.fonts.regular,
                                                        },
                                                    ]}
                                                    numberOfLines={1}
                                                >
                                                    {minutesToTime12h(firstSlot.start)} ·{" "}
                                                    {Math.round(firstSlot.duration)}m
                                                    {act.slots.length > 1
                                                        ? ` (+${act.slots.length - 1} more)`
                                                        : ""}
                                                </Text>
                                            )}
                                        </View>

                                        <Pressable
                                            onPress={() => handleRemoveActivity(act)}
                                            hitSlop={10}
                                            style={styles.removeBtn}
                                            accessibilityRole="button"
                                            accessibilityLabel={`Remove ${act.title}`}
                                        >
                                            <Ionicons
                                                name="close"
                                                size={18}
                                                color={theme.colors.textSecondary}
                                            />
                                        </Pressable>
                                    </View>
                                );
                            })}
                        </View>
                    </View>
                )}

                {lastRemoved && (
                    <Pressable
                        onPress={handleUndoRemove}
                        style={[
                            styles.undoBanner,
                            {
                                backgroundColor: theme.colors.surfaceMuted,
                                borderColor: theme.colors.border,
                            },
                        ]}
                    >
                        <Text
                            style={[
                                styles.undoText,
                                { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular },
                            ]}
                        >
                            Removed {lastRemoved.title}
                        </Text>
                        <Text
                            style={[
                                styles.undoAction,
                                { color: theme.colors.primaryText, fontFamily: theme.fonts.bold },
                            ]}
                        >
                            Undo
                        </Text>
                    </Pressable>
                )}
            </ScrollView>

            {/* d. Mini-timeline strip */}
            <View style={styles.stripWrap}>
                <MiniTimelineStrip
                    wakeTime={wakeStr}
                    sleepTime={sleepStr}
                    blocks={previewBlocks}
                />
            </View>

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
                        {
                            borderColor: theme.colors.border,
                            backgroundColor: theme.colors.surface,
                        },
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
                            backgroundColor: theme.colors.primary,
                            shadowColor: theme.colors.primary,
                        },
                    ]}
                    onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        onContinue(draft);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={
                        draft.activities.length === 0 ? "Nothing fixed, continue" : "Continue"
                    }
                >
                    <Text
                        style={[
                            styles.nextBtnText,
                            { color: theme.colors.onPrimary, fontFamily: theme.fonts.bold },
                        ]}
                    >
                        {draft.activities.length === 0
                            ? "Nothing fixed, continue"
                            : `Continue (${draft.activities.length})`}
                    </Text>
                    <Ionicons name="arrow-forward" size={18} color={theme.colors.onPrimary} />
                </Pressable>
            </View>

            <ModalSheet
                visible={mealsModalOpen}
                onClose={() => {
                    setEditingMealId(null);
                    setMealsModalOpen(false);
                }}
                title="Which meals do you want to include?"
                subtitle="Meals repeat every day and won't conflict with work or study."
            >
                <View style={{ gap: 10, paddingBottom: 8 }}>
                    {mealChoices.map((m) => {
                        const isEditing = editingMealId === m.id;
                        return (
                            <View
                                key={m.id}
                                style={{
                                    borderRadius: themeTokens.borderRadius.md,
                                    borderWidth: 1.5,
                                    borderColor: m.enabled ? theme.colors.primary : theme.colors.border,
                                    backgroundColor: m.enabled ? theme.colors.primarySoft : theme.colors.surface,
                                    overflow: "hidden",
                                }}
                            >
                                <View style={{ flexDirection: "row", alignItems: "center", padding: 12, gap: 10 }}>
                                    <Pressable
                                        onPress={() => {
                                            Haptics.selectionAsync();
                                            setMealChoices((prev) =>
                                                prev.map((x) =>
                                                    x.id === m.id ? { ...x, enabled: !x.enabled } : x
                                                )
                                            );
                                        }}
                                        style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}
                                    >
                                        <Ionicons
                                            name={m.enabled ? "checkbox" : "square-outline"}
                                            size={22}
                                            color={m.enabled ? theme.colors.primary : theme.colors.textSecondary}
                                        />
                                        <View>
                                            <Text style={{ color: theme.colors.text, fontFamily: theme.fonts.bold, fontSize: 15 }}>
                                                {m.title}
                                            </Text>
                                            <Text style={{ color: theme.colors.textSecondary, fontSize: 12 }}>
                                                {minutesToTime12h(m.start)} · {m.duration}m · Every day
                                            </Text>
                                        </View>
                                    </Pressable>

                                    {m.enabled && (
                                        <Pressable
                                            onPress={() => setEditingMealId(isEditing ? null : m.id)}
                                            style={{
                                                paddingHorizontal: 10,
                                                paddingVertical: 6,
                                                borderRadius: 999,
                                                backgroundColor: theme.colors.surface,
                                            }}
                                        >
                                            <Text style={{ color: theme.colors.primaryText, fontFamily: theme.fonts.bold, fontSize: 12 }}>
                                                {isEditing ? "Done" : "Time"}
                                            </Text>
                                        </Pressable>
                                    )}
                                </View>

                                {isEditing && m.enabled && (
                                    <View style={{ backgroundColor: theme.colors.surfaceMuted, paddingVertical: 8, alignItems: "center" }}>
                                        <InteractiveTimeCard
                                            time={minutesToTime12h(m.start)}
                                            onChange={(val: string) => {
                                                const mins = timeStrToMinutes(val);
                                                setMealChoices((prev) =>
                                                    prev.map((x) =>
                                                        x.id === m.id ? { ...x, start: mins } : x
                                                    )
                                                );
                                            }}
                                            isSleepStep={false}
                                            isEmbedded={true}
                                        />
                                    </View>
                                )}
                            </View>
                        );
                    })}

                    <Pressable
                        onPress={handleSaveMeals}
                        style={{
                            height: 48,
                            borderRadius: themeTokens.borderRadius.md,
                            backgroundColor: theme.colors.primary,
                            alignItems: "center",
                            justifyContent: "center",
                            marginTop: 4,
                        }}
                    >
                        <Text style={{ color: theme.colors.onPrimary, fontFamily: theme.fonts.bold, fontSize: 15 }}>
                            Save Meals
                        </Text>
                    </Pressable>
                </View>
            </ModalSheet>
        </KeyboardAvoidingView>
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
    title: { fontSize: 24, lineHeight: 30 },
    scrollContent: {
        paddingHorizontal: 22,
        paddingTop: 8,
        paddingBottom: 18,
        gap: 16,
    },
    unparsedBox: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        padding: 12,
        borderRadius: themeTokens.borderRadius.md,
        borderWidth: 1,
        gap: 8,
    },
    unparsedText: { flex: 1, fontSize: 12.5 },
    unparsedAction: { fontSize: 12.5 },
    section: { gap: 8 },
    sectionLabel: {
        fontSize: 11.5,
        textTransform: "uppercase",
        letterSpacing: 0.7,
    },
    chipGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    chip: {
        flexDirection: "row",
        alignItems: "center",
        gap: 7,
        paddingLeft: 6,
        paddingRight: 12,
        paddingVertical: 8,
        minHeight: 44,
        borderRadius: themeTokens.borderRadius.full,
        borderWidth: 1,
    },
    chipIcon: {
        width: 26,
        height: 26,
        borderRadius: 13,
        alignItems: "center",
        justifyContent: "center",
    },
    chipLabel: { fontSize: 13 },
    customRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        padding: 6,
        paddingLeft: 12,
        borderRadius: themeTokens.borderRadius.md,
        borderWidth: 1,
        marginTop: 4,
    },
    customInput: { flex: 1, height: 38, fontSize: 14 },
    customAddBtn: {
        paddingHorizontal: 14,
        height: 36,
        borderRadius: themeTokens.borderRadius.sm,
        alignItems: "center",
        justifyContent: "center",
    },
    customAddText: { fontSize: 13 },
    addedList: { gap: 8 },
    addedCard: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 14,
        paddingVertical: 11,
        borderRadius: themeTokens.borderRadius.md,
        borderWidth: 1.5,
        gap: 10,
    },
    addedTop: { flexDirection: "row", alignItems: "center", gap: 8 },
    addedTitle: { fontSize: 14.5 },
    checkBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
    checkBadgeText: { fontSize: 10.5 },
    addedMeta: { fontSize: 12 },
    removeBtn: {
        width: 36,
        height: 36,
        alignItems: "center",
        justifyContent: "center",
    },
    undoBanner: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: themeTokens.borderRadius.md,
        borderWidth: 1,
    },
    undoText: { fontSize: 13 },
    undoAction: { fontSize: 13 },
    stripWrap: { paddingHorizontal: 20, paddingBottom: 10 },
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
