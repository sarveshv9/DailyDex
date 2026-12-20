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
import { getTaskAccent } from "../../constants/categoryColors";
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
import { Button } from "../ui/Button";
import { ModalSheet } from "../ui/ModalSheet";
import { TimePicker } from "../ui/TimePicker";
import { ActivityShortcut, MAJOR_ACTIVITY_SHORTCUTS } from "./dayCanvasUtils";
import { DayComposer } from "./DayComposer";
import { MiniTimelineStrip } from "./MiniTimelineStrip";
import { SetupBottomBar } from "./SetupBottomBar";
import { SetupStepHeader } from "./SetupStepHeader";
import { getSetupCardShadow } from "./setupStyles";
import { G2View } from "../ui/G2View";
import { PressableScale } from "../ui/PressableScale";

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

    const latestWake = Math.max(
        draft.dayProfile.default.wake,
        ...draft.dayProfile.overrides.map((o) => o.wake)
    );
    const defaultBreakfastStart = Math.max(8 * 60 + 30, (latestWake + 30) % 1440);

    const [mealsModalOpen, setMealsModalOpen] = useState(false);
    const [mealChoices, setMealChoices] = useState([
        { id: "breakfast", title: "Breakfast", imageKey: "breakfast", start: defaultBreakfastStart, duration: 30, enabled: true },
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

    const cardShadow = getSetupCardShadow(theme.isDarkMode, theme.colors.shadow, "md");

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
            <View style={styles.header}>
                <SetupStepHeader
                    gradientHero={false}
                    icon="sunny-outline"
                    eyebrow="YOUR ROUTINE"
                    title="What does your day usually include?"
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
                {/* a. Combined Voice/Text Composer */}
                <DayComposer
                    wakeTime={wakeStr}
                    sleepTime={sleepStr}
                    onParsed={handleParsed}
                />

                {unparsedItems.length > 0 && (
                    <G2View
                        style={[
                            styles.unparsedBox,
                            {
                                backgroundColor: theme.colors.surfaceMuted,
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
                    </G2View>
                )}

                {/* b. Major Activity Quick-Pick Bento Grid (directly on canvas) */}
                <View style={styles.section}>
                    <View style={styles.sectionHeaderRow}>
                        <Text
                            style={[
                                styles.sectionLabel,
                                { color: theme.colors.textSecondary, fontFamily: theme.fonts.bold },
                            ]}
                        >
                            Tap to add
                        </Text>
                        {draft.activities.length > 0 ? (
                            <View style={[styles.liveCountPill, { backgroundColor: theme.colors.surfaceMuted }]}>
                                <Text style={[styles.liveCountText, { color: theme.colors.text, fontFamily: theme.fonts.bold }]}>
                                    {(() => {
                                        const totalMins = draft.activities.reduce(
                                            (acc, a) => acc + (a.slots[0]?.duration ?? 0),
                                            0
                                        );
                                        const h = Math.floor(totalMins / 60);
                                        const m = totalMins % 60;
                                        const timeStr = h > 0 ? (m > 0 ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
                                        return `${draft.activities.length} added · ${timeStr}`;
                                    })()}
                                </Text>
                            </View>
                        ) : null}
                    </View>
                    <View style={styles.quickPickGrid}>
                        {MAJOR_ACTIVITY_SHORTCUTS.map((shortcut) => {
                            const taskAccent = getTaskAccent(theme, shortcut.imageKey || shortcut.task);
                            const accentColor = taskAccent.text;
                            const softTint = taskAccent.soft;
                            const iconName = getRoutineIcon(shortcut.imageKey);
                            const existingAct = !shortcut.isCustom
                                ? draft.activities.find(
                                      (a) =>
                                          normalizeActivityTitle(a.title) ===
                                          normalizeActivityTitle(shortcut.task)
                                  )
                                : undefined;
                            const alreadyAdded = Boolean(existingAct);
                            const hrs = shortcut.defaultDuration >= 60
                                ? `${Math.round((shortcut.defaultDuration / 60) * 10) / 10}h`
                                : `${shortcut.defaultDuration}m`;
                            const startHour = shortcut.preferredStartHour24 ?? 9;
                            const timeOfDay =
                                startHour < 12
                                    ? "Morning"
                                    : startHour < 17
                                    ? "Afternoon"
                                    : "Evening";
                            const metaLine = shortcut.isCustom
                                ? "Create your own"
                                : shortcut.id === "meals"
                                ? "Breakfast · Lunch · Dinner"
                                : `${hrs} · ${timeOfDay}`;

                            return (
                                <PressableScale
                                    key={shortcut.id}
                                    scaleTo={0.96}
                                    onPress={() => {
                                        if (shortcut.isCustom) {
                                            Haptics.selectionAsync();
                                            setCustomOpen((prev) => !prev);
                                        } else if (shortcut.id === "meals") {
                                            Haptics.selectionAsync();
                                            setMealsModalOpen(true);
                                        } else if (existingAct) {
                                            handleRemoveActivity(existingAct);
                                        } else {
                                            addChipActivity(shortcut);
                                        }
                                    }}
                                    style={[
                                        styles.quickPickTileWrap,
                                        getSetupCardShadow(
                                            theme.isDarkMode,
                                            alreadyAdded ? accentColor : theme.colors.shadow,
                                            "sm"
                                        ),
                                    ]}
                                    contentStyle={[
                                        styles.quickPickTile,
                                        {
                                            backgroundColor: alreadyAdded
                                                ? softTint
                                                : theme.isDarkMode
                                                ? theme.colors.surfaceElevated
                                                : theme.colors.surface,
                                        },
                                    ]}
                                    accessibilityRole="button"
                                    accessibilityLabel={
                                        alreadyAdded ? `Remove ${shortcut.label}` : `Add ${shortcut.label}`
                                    }
                                >
                                    <View style={styles.quickPickTopRow}>
                                        <G2View
                                            style={[
                                                styles.quickPickIcon,
                                                {
                                                    backgroundColor: alreadyAdded
                                                        ? accentColor
                                                        : shortcut.isCustom
                                                        ? theme.colors.primarySoft
                                                        : softTint,
                                                },
                                            ]}
                                        >
                                            <Ionicons
                                                name={shortcut.isCustom ? "add" : iconName}
                                                size={18}
                                                color={
                                                    alreadyAdded
                                                        ? "#FFFFFF"
                                                        : shortcut.isCustom
                                                        ? theme.colors.primary
                                                        : accentColor
                                                }
                                            />
                                        </G2View>
                                        <View
                                            style={[
                                                styles.plusBadge,
                                                {
                                                    backgroundColor: alreadyAdded
                                                        ? accentColor
                                                        : theme.colors.surfaceMuted,
                                                },
                                            ]}
                                        >
                                            <Ionicons
                                                name={alreadyAdded ? "checkmark" : "add"}
                                                size={13}
                                                color={
                                                    alreadyAdded
                                                        ? "#FFFFFF"
                                                        : theme.colors.textSecondary
                                                }
                                            />
                                        </View>
                                    </View>
                                    <View style={styles.quickPickTextCol}>
                                        <Text
                                            numberOfLines={1}
                                            style={[
                                                styles.quickPickLabel,
                                                {
                                                    color: alreadyAdded
                                                        ? accentColor
                                                        : theme.colors.text,
                                                    fontFamily: theme.fonts.bold,
                                                },
                                            ]}
                                        >
                                            {shortcut.label}
                                        </Text>
                                        <Text
                                            numberOfLines={1}
                                            style={[
                                                styles.quickPickMeta,
                                                {
                                                    color: alreadyAdded
                                                        ? accentColor
                                                        : theme.colors.textSecondary,
                                                    fontFamily: theme.fonts.medium,
                                                    opacity: alreadyAdded ? 0.85 : 1,
                                                },
                                            ]}
                                        >
                                            {metaLine}
                                        </Text>
                                    </View>
                                </PressableScale>
                            );
                        })}
                    </View>

                    {customOpen && (
                        <G2View
                            style={[
                                styles.customRow,
                                {
                                    backgroundColor: theme.colors.surfaceMuted,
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
                        </G2View>
                    )}
                </View>

                {/* c. Added so far grouped routine list */}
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
                        <G2View
                            style={[
                                styles.groupedListCard,
                                cardShadow,
                                { backgroundColor: theme.colors.surface },
                            ]}
                        >
                            {draft.activities.map((act, index) => {
                                const needsCheck =
                                    act.fieldStatus.days === "parsed-uncertain" ||
                                    act.fieldStatus.time === "parsed-uncertain" ||
                                    act.fieldStatus.variation === "parsed-uncertain";
                                const isHighlighted = highlightedId === act.id;
                                const firstSlot = act.slots[0];
                                const taskAccent = getTaskAccent(theme, act.imageKey || act.title);
                                const accentColor = taskAccent.text;
                                const softTint = taskAccent.soft;
                                const iconName = getRoutineIcon(act.imageKey);

                                return (
                                    <React.Fragment key={act.id}>
                                        {index > 0 && (
                                            <View
                                                style={[
                                                    styles.rowDivider,
                                                    { backgroundColor: theme.colors.divider },
                                                ]}
                                            />
                                        )}
                                        <View
                                            style={[
                                                styles.groupedRow,
                                                isHighlighted && {
                                                    backgroundColor: theme.colors.primarySoft,
                                                },
                                            ]}
                                        >
                                            <G2View
                                                style={[
                                                    styles.groupedRowIcon,
                                                    { backgroundColor: softTint },
                                                ]}
                                            >
                                                <Ionicons
                                                    name={iconName}
                                                    size={16}
                                                    color={accentColor}
                                                />
                                            </G2View>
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
                                                        <G2View
                                                            style={[
                                                                styles.checkBadge,
                                                                {
                                                                    backgroundColor: theme.colors.warningSoft,
                                                                },
                                                            ]}
                                                        >
                                                            <Text
                                                                style={[
                                                                    styles.checkBadgeText,
                                                                    {
                                                                        color: theme.colors.warningText,
                                                                        fontFamily: theme.fonts.bold,
                                                                    },
                                                                ]}
                                                            >
                                                                Check this
                                                            </Text>
                                                        </G2View>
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
                                    </React.Fragment>
                                );
                            })}
                        </G2View>
                    </View>
                )}

                {lastRemoved && (
                    <Pressable
                        onPress={handleUndoRemove}
                        style={[
                            styles.undoBanner,
                            {
                                backgroundColor: theme.colors.surfaceMuted,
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

            <SetupBottomBar
                onBack={onBack}
                onNext={() => onContinue(draft)}
                nextLabel={
                    draft.activities.length === 0
                        ? "Skip for now"
                        : "Continue"
                }
                nextBadgeCount={draft.activities.length > 0 ? draft.activities.length : undefined}
            />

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
                            <G2View
                                key={m.id}
                                style={{
                                    borderRadius: 18,
                                    borderCurve: "continuous",
                                    borderWidth: 1.5,
                                    borderBottomWidth: 3.5,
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
                                            <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.regular, fontSize: 12 }}>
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
                                        <TimePicker
                                            value={minutesToTime12h(m.start)}
                                            onChange={(val: string) => {
                                                const mins = timeStrToMinutes(val);
                                                setMealChoices((prev) =>
                                                    prev.map((x) =>
                                                        x.id === m.id ? { ...x, start: mins } : x
                                                    )
                                                );
                                            }}
                                            showQuickChips={false}
                                            showPreviewBadge={false}
                                        />
                                    </View>
                                )}
                            </G2View>
                        );
                    })}

                    <Button
                        title="Save Meals"
                        variant="primary"
                        size="lg"
                        onPress={handleSaveMeals}
                        fullWidth
                        style={{ marginTop: 4 }}
                    />
                </View>
            </ModalSheet>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { paddingHorizontal: 22, paddingTop: 12 },
    scrollContent: {
        paddingHorizontal: 22,
        paddingTop: 2,
        paddingBottom: 18,
        gap: 16,
    },
    sectionCard: {
        borderRadius: 24,
        borderCurve: "continuous",
        padding: 18,
        gap: 12,
    },
    unparsedBox: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        padding: 12,
        borderRadius: 16,
        borderCurve: "continuous",
        borderWidth: 0,
        gap: 8,
    },
    unparsedText: { flex: 1, fontSize: 12 },
    unparsedAction: { fontSize: 12 },
    section: { gap: 10 },
    sectionHeaderRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    liveCountPill: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 999,
    },
    liveCountText: {
        fontSize: 11.5,
        fontVariant: ["tabular-nums"],
    },
    sectionLabel: {
        fontSize: 13.5,
    },
    quickPickGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
        rowGap: 10,
    },
    quickPickTileWrap: {
        width: "48%",
        borderRadius: 20,
        borderCurve: "continuous",
    },
    quickPickTile: {
        width: "100%",
        padding: 14,
        gap: 12,
        justifyContent: "space-between",
        borderRadius: 20,
        borderCurve: "continuous",
    },
    quickPickTopRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    quickPickIcon: {
        width: 38,
        height: 38,
        borderRadius: 12,
        borderCurve: "continuous",
        alignItems: "center",
        justifyContent: "center",
    },
    quickPickTextCol: {
        gap: 2,
    },
    quickPickLabel: {
        fontSize: 15,
    },
    quickPickMeta: {
        fontSize: 11.5,
    },
    plusBadge: {
        width: 24,
        height: 24,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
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
        marginTop: 4,
    },
    customInput: { flex: 1, height: 38, fontSize: 15 },
    customAddBtn: {
        paddingHorizontal: 14,
        height: 36,
        borderRadius: 999,
        alignItems: "center",
        justifyContent: "center",
    },
    customAddText: { fontSize: 13 },
    groupedListCard: {
        borderRadius: 24,
        borderCurve: "continuous",
        overflow: "hidden",
    },
    groupedRow: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 14,
        paddingVertical: 12,
        gap: 12,
    },
    groupedRowIcon: {
        width: 34,
        height: 34,
        borderRadius: 10,
        borderCurve: "continuous",
        alignItems: "center",
        justifyContent: "center",
    },
    rowDivider: {
        height: StyleSheet.hairlineWidth,
        marginLeft: 60,
    },
    addedTop: { flexDirection: "row", alignItems: "center", gap: 8 },
    addedTitle: { fontSize: 14 },
    checkBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 , borderCurve: "continuous",},
    checkBadgeText: { fontSize: 12 },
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
        borderRadius: 16,
        borderCurve: "continuous",
        borderWidth: 0,
    },
    undoText: { fontSize: 13 },
    undoAction: { fontSize: 13 },
    stripWrap: { paddingHorizontal: 20, paddingBottom: 10 },
});
