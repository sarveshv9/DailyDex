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
import { getCategoryColor, getSoftTint } from "../../constants/categoryColors";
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
import { ModalSheet } from "../ui/ModalSheet";
import { InteractiveTimeCard } from "../SetupTimeSteps";
import {
    ActivityShortcut,
    OPTIONAL_ACTIVITY_SHORTCUTS,
} from "./dayCanvasUtils";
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
                        YOUR ROUTINE · OPTIONAL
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
                    Anything else you&apos;d like to include?
                </Text>
                <Text
                    style={[
                        styles.subtitle,
                        { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular },
                    ]}
                >
                    Smaller daily rituals—tap any to set a quick time, or continue as is.
                </Text>
            </View>

            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
            >
                <View style={styles.chipGrid}>
                    {OPTIONAL_ACTIVITY_SHORTCUTS.map((shortcut) => {
                        const norm = normalizeActivityTitle(shortcut.task);
                        const existing = !shortcut.isCustom
                            ? draft.activities.find((a) => normalizeActivityTitle(a.title) === norm)
                            : undefined;
                        const isSelected = Boolean(existing);
                        const accentColor =
                            getCategoryColor(shortcut.imageKey, theme.isDarkMode) ??
                            theme.colors.primary;
                        const softTint = getSoftTint(accentColor, mode);
                        const iconName = getRoutineIcon(shortcut.imageKey);

                        return (
                            <Pressable
                                key={shortcut.id}
                                onPress={() => openQuickPicker(shortcut)}
                                style={({ pressed }) => [
                                    styles.chip,
                                    {
                                        backgroundColor: isSelected
                                            ? theme.colors.primarySoft
                                            : theme.colors.surface,
                                        borderColor: isSelected
                                            ? theme.colors.primary
                                            : shortcut.isCustom
                                            ? theme.colors.primary
                                            : theme.colors.border,
                                        opacity: pressed ? 0.85 : 1,
                                    },
                                ]}
                            >
                                <View
                                    style={[
                                        styles.chipIcon,
                                        {
                                            backgroundColor: isSelected
                                                ? theme.colors.primary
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
                                        size={15}
                                        color={
                                            isSelected
                                                ? theme.colors.onPrimary
                                                : shortcut.isCustom
                                                ? theme.colors.primary
                                                : accentColor
                                        }
                                    />
                                </View>
                                <View>
                                    <Text
                                        style={[
                                            styles.chipLabel,
                                            {
                                                color: isSelected
                                                    ? theme.colors.primaryText
                                                    : theme.colors.text,
                                                fontFamily: isSelected
                                                    ? theme.fonts.bold
                                                    : theme.fonts.medium,
                                            },
                                        ]}
                                    >
                                        {shortcut.label}
                                    </Text>
                                    {existing && existing.slots[0] && (
                                        <Text
                                            style={{
                                                fontSize: 11,
                                                color: theme.colors.primaryText,
                                                fontFamily: theme.fonts.regular,
                                            }}
                                        >
                                            {minutesToTime12h(existing.slots[0].start)} ·{" "}
                                            {existing.slots[0].duration}m
                                        </Text>
                                    )}
                                </View>
                            </Pressable>
                        );
                    })}
                </View>

                <Pressable
                    onPress={() => {
                        Haptics.selectionAsync();
                        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                        setDescribeOpen((p) => !p);
                    }}
                    style={styles.describeToggle}
                >
                    <Ionicons
                        name="chatbubble-ellipses-outline"
                        size={15}
                        color={theme.colors.primaryText}
                    />
                    <Text
                        style={{
                            color: theme.colors.primaryText,
                            fontFamily: theme.fonts.bold,
                            fontSize: 13,
                        }}
                    >
                        {describeOpen ? "Hide description" : "Describe it instead"}
                    </Text>
                </Pressable>

                {describeOpen && (
                    <DayComposer
                        wakeTime={wakeStr}
                        sleepTime={sleepStr}
                        placeholder='e.g. "Meditation 15 min at 7 AM, reading 30 min before sleep"'
                        onParsed={handleParsed}
                    />
                )}
            </ScrollView>

            <View style={styles.stripWrap}>
                <MiniTimelineStrip wakeTime={wakeStr} sleepTime={sleepStr} blocks={previewBlocks} />
            </View>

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
                        {extraActivities.length === 0
                            ? "Nothing else, continue"
                            : `Continue (${extraActivities.length} added)`}
                    </Text>
                    <Ionicons name="arrow-forward" size={18} color={theme.colors.onPrimary} />
                </Pressable>
            </View>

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
                                        borderColor: theme.colors.border,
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
                        <View
                            style={{
                                alignItems: "center",
                                backgroundColor: theme.colors.surfaceMuted,
                                borderRadius: 14,
                                paddingVertical: 8,
                            }}
                        >
                            <InteractiveTimeCard
                                time={minutesToTime12h(picker.startMin)}
                                onChange={(val: string) =>
                                    setPicker((prev) =>
                                        prev ? { ...prev, startMin: timeStrToMinutes(val) } : null
                                    )
                                }
                                isSleepStep={false}
                                isEmbedded={true}
                            />
                        </View>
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
                                        style={[
                                            styles.durChip,
                                            {
                                                backgroundColor: active
                                                    ? theme.colors.primarySoft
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
                                <Pressable
                                    onPress={handleRemoveQuickPicker}
                                    style={[
                                        styles.sheetDeleteBtn,
                                        {
                                            backgroundColor: theme.colors.dangerSoft,
                                            borderColor: theme.colors.danger,
                                        },
                                    ]}
                                >
                                    <Ionicons name="trash-outline" size={18} color={theme.colors.dangerText} />
                                </Pressable>
                            )}
                            <Pressable
                                onPress={handleSaveQuickPicker}
                                style={[
                                    styles.sheetSaveBtn,
                                    { backgroundColor: theme.colors.primary },
                                ]}
                            >
                                <Text
                                    style={{
                                        color: theme.colors.onPrimary,
                                        fontFamily: theme.fonts.bold,
                                        fontSize: 15,
                                    }}
                                >
                                    {picker.existingId ? "Update" : "Add to My Day"}
                                </Text>
                            </Pressable>
                        </View>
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
    title: { fontSize: 24, lineHeight: 30, marginBottom: 4 },
    subtitle: { fontSize: 14, lineHeight: 20 },
    scrollContent: { paddingHorizontal: 22, paddingTop: 10, paddingBottom: 20, gap: 14 },
    chipGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
    chip: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingLeft: 8,
        paddingRight: 14,
        paddingVertical: 10,
        minHeight: 46,
        borderRadius: themeTokens.borderRadius.full,
        borderWidth: 1.5,
    },
    chipIcon: {
        width: 28,
        height: 28,
        borderRadius: 14,
        alignItems: "center",
        justifyContent: "center",
    },
    chipLabel: { fontSize: 14 },
    describeToggle: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        paddingVertical: 8,
    },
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
    sheetInput: {
        height: 44,
        borderRadius: themeTokens.borderRadius.md,
        borderWidth: 1,
        paddingHorizontal: 12,
        fontSize: 15,
    },
    durChip: {
        flex: 1,
        height: 38,
        borderRadius: themeTokens.borderRadius.full,
        borderWidth: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    sheetDeleteBtn: {
        width: 48,
        height: 48,
        borderRadius: themeTokens.borderRadius.md,
        borderWidth: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    sheetSaveBtn: {
        flex: 1,
        height: 48,
        borderRadius: themeTokens.borderRadius.md,
        alignItems: "center",
        justifyContent: "center",
    },
});
