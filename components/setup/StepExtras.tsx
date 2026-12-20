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
import { getTaskAccent } from "../../constants/categoryColors";
import { themeTokens } from "../../constants/themeTokens";
import * as Haptics from "../../utils/haptics";
import { inferImageKeyAndDuration, ParsedDayBlock } from "../../utils/routineParser";
import { getRoutineIcon } from "../../utils/utils";
import {
    ALL_DAYS,
    DraftActivity,
    expandToDay,
    mergeParsedIntoDraft,
    minutesToTime12h,
    normalizeActivityTitle,
    ParsedActivityInput,
    SetupDraft,
    timeStrToMinutes,
} from "../../utils/setupDraft";
import { Button } from "../ui/Button";
import { ModalSheet } from "../ui/ModalSheet";
import { TimePicker } from "../ui/TimePicker";
import {
    ActivityShortcut,
    OPTIONAL_ACTIVITY_SHORTCUTS,
} from "./dayCanvasUtils";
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

const QUICK_DURATIONS = [15, 30, 45, 60];

interface StepExtrasProps {
    draft: SetupDraft;
    onChangeDraft: (next: SetupDraft) => void;
    onContinue: () => void;
    onBack: () => void;
    onSkipAll: () => void;
}

interface QuickPickerState {
    existingId: string | null;
    isCustom: boolean;
    task: string;
    imageKey: string;
    startMin: number;
    duration: number;
}

export function StepExtras({
    draft,
    onChangeDraft,
    onContinue,
    onBack,
    onSkipAll,
}: StepExtrasProps) {
    const { theme } = useTheme();
    const mode = theme.isDarkMode ? "dark" : "light";

    const [picker, setPicker] = useState<QuickPickerState | null>(null);
    const [describeOpen, setDescribeOpen] = useState(false);

    const wakeStr = minutesToTime12h(draft.dayProfile.default.wake);
    const sleepStr = minutesToTime12h(draft.dayProfile.default.sleep);

    const extraActivities = useMemo(
        () => draft.activities.filter((a) => a.source === "extra"),
        [draft.activities]
    );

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

    const openQuickPicker = (shortcut: ActivityShortcut) => {
        Haptics.selectionAsync();
        if (!shortcut.isCustom) {
            const norm = normalizeActivityTitle(shortcut.task);
            const existing = draft.activities.find(
                (a) => normalizeActivityTitle(a.title) === norm
            );
            if (existing) {
                const s0 = existing.slots[0];
                setPicker({
                    existingId: existing.id,
                    isCustom: false,
                    task: existing.title,
                    imageKey: existing.imageKey,
                    startMin: s0?.start ?? 20 * 60,
                    duration: s0?.duration ?? shortcut.defaultDuration,
                });
                return;
            }
        }

        const startMin =
            shortcut.preferredStartHour24 !== undefined
                ? shortcut.preferredStartHour24 * 60
                : (draft.dayProfile.default.wake + 60) % 1440;

        setPicker({
            existingId: null,
            isCustom: Boolean(shortcut.isCustom),
            task: shortcut.isCustom ? "" : shortcut.task,
            imageKey: shortcut.imageKey,
            startMin,
            duration: shortcut.defaultDuration,
        });
    };

    const handleSaveQuickPicker = () => {
        if (!picker) return;
        const cleanTask = picker.task.trim() || "Personal Time";
        const inferred = inferImageKeyAndDuration(cleanTask);
        const imageKey =
            picker.imageKey && picker.imageKey !== "sparkles" && picker.imageKey !== "star"
                ? picker.imageKey
                : inferred.imageKey;

        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

        if (picker.existingId) {
            onChangeDraft({
                ...draft,
                activities: draft.activities.map((a) =>
                    a.id === picker.existingId
                        ? {
                              ...a,
                              title: cleanTask,
                              imageKey,
                              slots: a.slots.map((s, idx) =>
                                  idx === 0
                                      ? { ...s, start: picker.startMin, duration: picker.duration }
                                      : s
                              ),
                          }
                        : a
                ),
            });
        } else {
            const newAct: DraftActivity = {
                id: `extra-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                title: cleanTask,
                kind: picker.isCustom ? "custom" : "preset",
                source: "extra",
                flexibility: "flexible",
                imageKey,
                slots: [
                    {
                        id: `slot-ex-${Date.now()}`,
                        days: [...ALL_DAYS],
                        start: picker.startMin,
                        duration: picker.duration,
                        repeat: { everyNWeeks: 1 },
                    },
                ],
                fieldStatus: {
                    days: "user-confirmed",
                    time: "user-confirmed",
                    variation: "user-confirmed",
                },
            };
            onChangeDraft({
                ...draft,
                activities: [...draft.activities, newAct],
            });
        }
        setPicker(null);
    };

    const handleRemoveQuickPicker = () => {
        if (!picker?.existingId) return;
        Haptics.selectionAsync();
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        onChangeDraft({
            ...draft,
            activities: draft.activities.filter((a) => a.id !== picker.existingId),
        });
        setPicker(null);
    };

    const handleParsed = (items: ParsedActivityInput[]) => {
        const tagged = items.map((i) => ({ ...i }));
        const { draft: nextDraft } = mergeParsedIntoDraft(draft, tagged);
        const prevIds = new Set(draft.activities.map((a) => a.id));
        const updatedActivities = nextDraft.activities.map((a) =>
            prevIds.has(a.id) ? a : { ...a, source: "extra" as const, flexibility: "flexible" as const }
        );
        onChangeDraft({ ...nextDraft, activities: updatedActivities });
        setDescribeOpen(false);
    };

    const cardShadow = getSetupCardShadow(theme.isDarkMode, theme.colors.shadow, "md");

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <SetupStepHeader
                    gradientHero={false}
                    icon="sparkles-outline"
                    eyebrow="YOUR ROUTINE · OPTIONAL"
                    title="Anything else you'd like to include?"
                    subtitle="Smaller daily rituals. Tap any to set a quick time, or continue as is."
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
                <Pressable
                    onPress={() => {
                        Haptics.selectionAsync();
                        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                        setDescribeOpen((p) => !p);
                    }}
                    style={[
                        styles.describeToggleTop,
                        { backgroundColor: theme.colors.surface },
                        cardShadow,
                    ]}
                >
                    <Ionicons
                        name="chatbubble-ellipses-outline"
                        size={16}
                        color={theme.colors.textSecondary}
                    />
                    <Text
                        style={{
                            color: theme.colors.text,
                            fontFamily: theme.fonts.bold,
                            fontSize: 13.5,
                            flex: 1,
                        }}
                    >
                        {describeOpen ? "Hide description" : "Describe it instead"}
                    </Text>
                    <Ionicons
                        name={describeOpen ? "chevron-up" : "chevron-down"}
                        size={16}
                        color={theme.colors.textSecondary}
                    />
                </Pressable>

                {describeOpen && (
                    <DayComposer
                        wakeTime={wakeStr}
                        sleepTime={sleepStr}
                        placeholder='e.g. "Meditation 15 min at 7 AM, reading 30 min before sleep"'
                        onParsed={handleParsed}
                    />
                )}

                <View style={{ gap: 10 }}>
                    <Text
                        style={[
                            styles.sectionLabel,
                            { color: theme.colors.textSecondary, fontFamily: theme.fonts.bold },
                        ]}
                    >
                        Quick rituals
                    </Text>
                    <View style={styles.ritualGrid}>
                        {OPTIONAL_ACTIVITY_SHORTCUTS.map((shortcut) => {
                            const norm = normalizeActivityTitle(shortcut.task);
                            const existing = !shortcut.isCustom
                                ? draft.activities.find((a) => normalizeActivityTitle(a.title) === norm)
                                : undefined;
                            const isSelected = Boolean(existing);
                            const taskAccent = getTaskAccent(theme, shortcut.imageKey || shortcut.task);
                            const accentColor = taskAccent.text;
                            const softTint = taskAccent.soft;
                            const iconName = getRoutineIcon(shortcut.imageKey);
                            const durationMins = existing?.slots[0]?.duration ?? shortcut.defaultDuration;

                            return (
                                <PressableScale
                                    key={shortcut.id}
                                    scaleTo={0.96}
                                    onPress={() => openQuickPicker(shortcut)}
                                    style={[
                                        styles.ritualTileWrap,
                                        getSetupCardShadow(
                                            theme.isDarkMode,
                                            isSelected ? accentColor : theme.colors.shadow,
                                            "sm"
                                        ),
                                    ]}
                                    contentStyle={[
                                        styles.ritualTile,
                                        {
                                            backgroundColor: isSelected
                                                ? softTint
                                                : theme.isDarkMode
                                                ? theme.colors.surfaceElevated
                                                : theme.colors.surface,
                                        },
                                    ]}
                                >
                                    <View style={styles.ritualTopRow}>
                                        <G2View
                                            style={[
                                                styles.ritualIcon,
                                                {
                                                    backgroundColor: isSelected
                                                        ? accentColor
                                                        : shortcut.isCustom
                                                        ? theme.colors.primarySoft
                                                        : softTint,
                                                },
                                            ]}
                                        >
                                            <Ionicons
                                                name={
                                                    isSelected
                                                        ? "checkmark"
                                                        : shortcut.isCustom
                                                        ? "add"
                                                        : iconName
                                                }
                                                size={16}
                                                color={
                                                    isSelected
                                                        ? "#FFFFFF"
                                                        : shortcut.isCustom
                                                        ? theme.colors.primary
                                                        : accentColor
                                                }
                                            />
                                        </G2View>
                                        <View
                                            style={[
                                                styles.durationBadge,
                                                {
                                                    backgroundColor: isSelected
                                                        ? theme.colors.primary
                                                        : theme.colors.surfaceMuted,
                                                },
                                            ]}
                                        >
                                            <Text
                                                style={[
                                                    styles.durationBadgeText,
                                                    {
                                                        color: isSelected
                                                            ? theme.colors.onPrimary
                                                            : theme.colors.textSecondary,
                                                        fontFamily: theme.fonts.bold,
                                                    },
                                                ]}
                                            >
                                                {shortcut.isCustom ? "Custom" : `${durationMins}m`}
                                            </Text>
                                        </View>
                                    </View>

                                    <View style={styles.ritualBody}>
                                        <Text
                                            numberOfLines={1}
                                            style={[
                                                styles.ritualTitle,
                                                {
                                                    color: isSelected
                                                        ? theme.colors.primaryText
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
                                                styles.ritualMeta,
                                                {
                                                    color: isSelected
                                                        ? theme.colors.primaryText
                                                        : theme.colors.textSecondary,
                                                    fontFamily: isSelected
                                                        ? theme.fonts.medium
                                                        : theme.fonts.regular,
                                                },
                                            ]}
                                        >
                                            {existing && existing.slots[0]
                                                ? minutesToTime12h(existing.slots[0].start)
                                                : shortcut.isCustom
                                                ? "Add your own"
                                                : "Tap to set"}
                                        </Text>
                                    </View>
                                </PressableScale>
                            );
                        })}
                    </View>
                </View>
            </ScrollView>

            <View style={styles.stripWrap}>
                <MiniTimelineStrip wakeTime={wakeStr} sleepTime={sleepStr} blocks={previewBlocks} />
            </View>

            <SetupBottomBar
                onBack={onBack}
                onNext={onContinue}
                nextLabel={
                    extraActivities.length === 0
                        ? "Nothing else, continue"
                        : "Continue"
                }
                nextBadgeCount={extraActivities.length > 0 ? extraActivities.length : undefined}
            />

            <ModalSheet
                visible={picker !== null}
                onClose={() => setPicker(null)}
                title={picker?.isCustom ? "Add Ritual" : picker?.task || "Set Time"}
                subtitle={
                    picker ? `${minutesToTime12h(picker.startMin)} · ${picker.duration}m` : undefined
                }
            >
                {picker && (
                    <View style={{ gap: 14, paddingBottom: 6 }}>
                        {picker.isCustom && (
                            <TextInput
                                style={[
                                    styles.sheetInput,
                                    {
                                        color: theme.colors.text,
                                        backgroundColor: theme.colors.surfaceMuted,
                                        fontFamily: theme.fonts.medium,
                                    },
                                ]}
                                placeholder="e.g. Tea break, Stretch, Walk..."
                                placeholderTextColor={theme.colors.textSecondary}
                                value={picker.task}
                                onChangeText={(t) =>
                                    setPicker((prev) => (prev ? { ...prev, task: t } : null))
                                }
                                autoFocus
                            />
                        )}
                        <G2View
                            style={{
                                alignItems: "center",
                                backgroundColor: theme.colors.surfaceMuted,
                                borderRadius: 14,
                                borderCurve: "continuous",
                                paddingVertical: 8,
                            }}
                        >
                            <TimePicker
                                value={minutesToTime12h(picker.startMin)}
                                onChange={(val: string) =>
                                    setPicker((prev) =>
                                        prev ? { ...prev, startMin: timeStrToMinutes(val) } : null
                                    )
                                }
                                showQuickChips={false}
                                showPreviewBadge={false}
                            />
                        </G2View>
                        <View style={{ flexDirection: "row", gap: 8 }}>
                            {QUICK_DURATIONS.map((mins) => {
                                const active = picker.duration === mins;
                                return (
                                    <Pressable
                                        key={mins}
                                        onPress={() => {
                                            Haptics.selectionAsync();
                                            setPicker((prev) =>
                                                prev ? { ...prev, duration: mins } : null
                                            );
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
                                                color: active
                                                    ? theme.colors.primaryText
                                                    : theme.colors.textSecondary,
                                                fontFamily: theme.fonts.bold,
                                                fontSize: 13,
                                            }}
                                        >
                                            {mins < 60 ? `${mins}m` : "1h"}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </View>
                        <View style={{ flexDirection: "row", gap: 10 }}>
                            {picker.existingId && (
                                <Button
                                    variant="destructive"
                                    size="lg"
                                    onPress={handleRemoveQuickPicker}
                                    icon={<Ionicons name="trash-outline" size={18} color={theme.colors.danger} />}
                                    style={{ width: 54, paddingHorizontal: 0 }}
                                />
                            )}
                            <View style={{ flex: 1 }}>
                                <Button
                                    title={picker.existingId ? "Update" : "Add to My Day"}
                                    variant="primary"
                                    size="lg"
                                    onPress={handleSaveQuickPicker}
                                    fullWidth
                                />
                            </View>
                        </View>
                    </View>
                )}
            </ModalSheet>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { paddingHorizontal: 22, paddingTop: 12 },
    scrollContent: { paddingHorizontal: 22, paddingTop: 4, paddingBottom: 20, gap: 14 },
    sectionCard: {
        borderRadius: 24,
        borderCurve: "continuous",
        padding: 18,
        gap: 12,
    },
    sectionLabel: {
        fontSize: 13.5,
    },
    ritualGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
        rowGap: 10,
    },
    ritualTileWrap: {
        width: "48%",
        borderRadius: 20,
        borderCurve: "continuous",
    },
    ritualTile: {
        width: "100%",
        borderRadius: 20,
        borderCurve: "continuous",
        padding: 14,
        gap: 12,
        justifyContent: "space-between",
    },
    ritualTopRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
    },
    ritualIcon: {
        width: 34,
        height: 34,
        borderRadius: 11,
        borderCurve: "continuous",
        alignItems: "center",
        justifyContent: "center",
    },
    durationBadge: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 999,
    },
    durationBadgeText: {
        fontSize: 11,
    },
    ritualBody: {
        gap: 2,
    },
    ritualTitle: {
        fontSize: 14.5,
    },
    ritualMeta: {
        fontSize: 11.5,
    },
    describeToggleTop: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderRadius: 18,
        borderCurve: "continuous",
    },
    stripWrap: { paddingHorizontal: 20, paddingBottom: 10 },
    sheetInput: {
        minHeight: 48,
        borderRadius: 18,
        borderCurve: "continuous",
        borderWidth: 0,
        paddingHorizontal: 16,
        fontSize: 15,
    },
    durChip: {
        flex: 1,
        height: 40,
        borderRadius: 999,
        alignItems: "center",
        justifyContent: "center",
    },
});
