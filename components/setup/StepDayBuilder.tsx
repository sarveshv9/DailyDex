import React, { useMemo, useRef, useState } from "react";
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
import Animated, { FadeIn } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { getCategoryColor, getSoftTint } from "../../constants/categoryColors";
import { themeTokens } from "../../constants/themeTokens";
import * as Haptics from "../../utils/haptics";
import { parseToMinutes } from "../../utils/setupRoutines";
import {
    formatDurationLabel,
    inferImageKeyAndDuration,
    ParsedDayBlock,
} from "../../utils/routineParser";
import { getRoutineIcon } from "../../utils/utils";
import {
    ActivityShortcut,
    computeDurationBetween,
    computeEndTime,
    getWakingWindowMinutes,
    MAJOR_ACTIVITY_SHORTCUTS,
    OPTIONAL_ACTIVITY_SHORTCUTS,
    suggestDefaultRange,
} from "./dayCanvasUtils";
import { DayCanvasTimeline } from "./dayCanvas/DayCanvasTimeline";
import { ActivityEditorDraft, ActivityEditorSheet } from "./dayCanvas/ActivityEditorSheet";
import { NaturalLanguageSheet } from "./dayCanvas/NaturalLanguageSheet";

if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
    const isNewArch =
        Boolean((globalThis as any).nativeFabricUIManager) ||
        Boolean((globalThis as any).__turboModuleProxy);
    if (!isNewArch) {
        UIManager.setLayoutAnimationEnabledExperimental(true);
    }
}

interface StepDayBuilderProps {
    wakeTime: string;
    sleepTime: string;
    initialBlocks: ParsedDayBlock[];
    onComplete: (blocks: ParsedDayBlock[]) => void;
    onBack: () => void;
    onSkip: () => void;
}

export function StepDayBuilder({
    wakeTime,
    sleepTime,
    initialBlocks,
    onComplete,
    onBack,
    onSkip,
}: StepDayBuilderProps) {
    const { theme } = useTheme();
    const mode = theme.isDarkMode ? "dark" : "light";

    const [blocks, setBlocks] = useState<ParsedDayBlock[]>(initialBlocks);
    const [screenMode, setScreenMode] = useState<"intro" | "builder">(
        initialBlocks.length > 0 ? "builder" : "intro"
    );

    // Activity Editor Bottom Sheet state
    const [editorVisible, setEditorVisible] = useState(false);
    const [editorDraft, setEditorDraft] = useState<ActivityEditorDraft | null>(null);

    // Natural Language Bottom Sheet state
    const [nlSheetVisible, setNlSheetVisible] = useState(false);
    const pendingNlEditRef = useRef<((updated: ParsedDayBlock) => void) | null>(null);

    const sortedBlocks = useMemo(() => {
        const wakeMin = parseToMinutes(wakeTime);
        return [...blocks].sort(
            (a, b) =>
                (parseToMinutes(a.time) - wakeMin + 1440) % 1440 -
                (parseToMinutes(b.time) - wakeMin + 1440) % 1440
        );
    }, [blocks, wakeTime]);

    const totalWakingMinutes = useMemo(
        () => getWakingWindowMinutes(wakeTime, sleepTime),
        [wakeTime, sleepTime]
    );

    const openShortcutEditor = (shortcut: ActivityShortcut) => {
        Haptics.selectionAsync();
        const { startTime, endTime } = suggestDefaultRange(
            shortcut,
            blocks,
            wakeTime,
            sleepTime
        );
        setEditorDraft({
            id: null,
            task: shortcut.isCustom ? "" : shortcut.task,
            startTime,
            endTime,
            notes: "",
            isMajor: shortcut.isMajor,
            imageKey: shortcut.imageKey,
        });
        setEditorVisible(true);
    };

    const openGapEditor = (startTime: string, endTime: string) => {
        Haptics.selectionAsync();
        const gapDuration = computeDurationBetween(startTime, endTime);
        const defaultDur = Math.min(60, gapDuration);
        setEditorDraft({
            id: null,
            task: "",
            startTime,
            endTime: computeEndTime(startTime, defaultDur),
            notes: "",
            isMajor: defaultDur >= 45,
            imageKey: "star",
        });
        setEditorVisible(true);
    };

    const openEditBlock = (block: ParsedDayBlock) => {
        Haptics.selectionAsync();
        const endTime = computeEndTime(block.time, block.duration);
        const normDesc = block.description.replace(/\s+/g, "").toLowerCase();
        const expectedRange = `${block.time}–${endTime}`.replace(/\s+/g, "").toLowerCase();
        const notes = normDesc === expectedRange ? "" : block.description;

        setEditorDraft({
            id: block.id,
            task: block.task,
            startTime: block.time,
            endTime,
            notes,
            isMajor: block.isMajor ?? block.duration >= 45,
            imageKey: block.imageKey,
        });
        setEditorVisible(true);
    };

    const handleSaveEditor = (saved: ActivityEditorDraft & { duration: number }) => {
        const inferred = inferImageKeyAndDuration(saved.task);
        const imageKey =
            saved.imageKey && saved.imageKey !== "star" && saved.imageKey !== "sparkles"
                ? saved.imageKey
                : inferred.imageKey;

        const nextBlock: ParsedDayBlock = {
            id:
                saved.id ??
                `block-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            task: saved.task,
            time: saved.startTime,
            duration: saved.duration,
            imageKey,
            description: saved.notes,
            isMajor: saved.isMajor || saved.duration >= 60,
        };

        // If editing a preview item from Natural Language Sheet, return to NL sheet
        if (pendingNlEditRef.current) {
            const cb = pendingNlEditRef.current;
            pendingNlEditRef.current = null;
            setEditorVisible(false);
            cb(nextBlock);
            setNlSheetVisible(true);
            return;
        }

        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        if (saved.id) {
            setBlocks((prev) => prev.map((b) => (b.id === saved.id ? nextBlock : b)));
        } else {
            setBlocks((prev) => [...prev, nextBlock]);
            if (screenMode === "intro") {
                setScreenMode("builder");
            }
        }
        setEditorVisible(false);
    };

    const handleDeleteBlock = (id: string) => {
        if (pendingNlEditRef.current) {
            pendingNlEditRef.current = null;
            setEditorVisible(false);
            setNlSheetVisible(true);
            return;
        }
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setBlocks((prev) => prev.filter((b) => b.id !== id));
        setEditorVisible(false);
    };

    const handleCloseEditor = () => {
        setEditorVisible(false);
        if (pendingNlEditRef.current) {
            pendingNlEditRef.current = null;
            setNlSheetVisible(true);
        }
    };

    const handleConfirmNaturalLanguage = (parsedBlocks: ParsedDayBlock[]) => {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setBlocks((prev) => [...prev, ...parsedBlocks]);
        setNlSheetVisible(false);
        setScreenMode("builder");
    };

    const handleEditNlDraftBlock = (
        block: ParsedDayBlock,
        onUpdated: (updated: ParsedDayBlock) => void
    ) => {
        pendingNlEditRef.current = onUpdated;
        setNlSheetVisible(false);
        const endTime = computeEndTime(block.time, block.duration);
        setEditorDraft({
            id: block.id,
            task: block.task,
            startTime: block.time,
            endTime,
            notes: "",
            isMajor: block.isMajor ?? block.duration >= 45,
            imageKey: block.imageKey,
        });
        setEditorVisible(true);
    };

    const wakeColor = getCategoryColor("wakeup", theme.isDarkMode) ?? theme.colors.warning;
    const sleepColor = getCategoryColor("sleep", theme.isDarkMode) ?? theme.colors.primary;

    return (
        <View style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <View style={styles.headerTop}>
                    <Text
                        style={[
                            styles.stepEyebrow,
                            { color: theme.colors.primaryText, fontFamily: theme.fonts.bold },
                        ]}
                    >
                        Step 3 of 4 · Day Canvas
                    </Text>
                    <Pressable
                        onPress={() => {
                            Haptics.softAsync();
                            onSkip();
                        }}
                        style={styles.skipBtn}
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

                {screenMode === "intro" ? (
                    <>
                        <Text
                            style={[
                                styles.title,
                                { color: theme.colors.text, fontFamily: theme.fonts.bold },
                            ]}
                        >
                            What does your typical day look like?
                        </Text>
                        <Text
                            style={[
                                styles.subtitle,
                                { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular },
                            ]}
                        >
                            Let&apos;s add the important parts first. We&apos;ll take care of organizing everything.
                        </Text>
                    </>
                ) : (
                    <View style={styles.builderTitleRow}>
                        <View style={{ flex: 1 }}>
                            <Text
                                style={[
                                    styles.title,
                                    { color: theme.colors.text, fontFamily: theme.fonts.bold },
                                ]}
                            >
                                What takes up most of your day?
                            </Text>
                            <Text
                                style={[
                                    styles.subtitle,
                                    {
                                        color: theme.colors.textSecondary,
                                        fontFamily: theme.fonts.regular,
                                    },
                                ]}
                            >
                                Add your major commitments first. Free time stays open automatically.
                            </Text>
                        </View>
                    </View>
                )}
            </View>

            {/* Body */}
            {screenMode === "intro" ? (
                <ScrollView
                    style={{ flex: 1 }}
                    contentContainerStyle={styles.introScrollContent}
                    showsVerticalScrollIndicator={false}
                >
                    {/* Calm Anchored Day Preview */}
                    <Animated.View
                        entering={FadeIn.duration(260)}
                        style={[
                            styles.introCanvasCard,
                            {
                                backgroundColor: theme.colors.surface,
                                borderColor: theme.colors.border,
                            },
                        ]}
                    >
                        <View style={styles.introAnchorRow}>
                            <View
                                style={[
                                    styles.introAnchorIcon,
                                    { backgroundColor: getSoftTint(wakeColor, mode) },
                                ]}
                            >
                                <Ionicons name="sunny-outline" size={16} color={wakeColor} />
                            </View>
                            <Text
                                style={[
                                    styles.introAnchorLabel,
                                    { color: theme.colors.text, fontFamily: theme.fonts.bold },
                                ]}
                            >
                                Wake Up
                            </Text>
                            <Text
                                style={[
                                    styles.introAnchorTime,
                                    { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium },
                                ]}
                            >
                                {wakeTime}
                            </Text>
                        </View>

                        <View style={styles.introSpanRow}>
                            <View
                                style={[
                                    styles.introDashedLine,
                                    { borderColor: theme.colors.divider },
                                ]}
                            />
                            <View
                                style={[
                                    styles.introOpenPill,
                                    {
                                        backgroundColor: theme.colors.surfaceMuted,
                                        borderColor: theme.colors.border,
                                    },
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.introOpenText,
                                        {
                                            color: theme.colors.textSecondary,
                                            fontFamily: theme.fonts.medium,
                                        },
                                    ]}
                                >
                                    {formatDurationLabel(totalWakingMinutes)} open canvas
                                </Text>
                            </View>
                        </View>

                        <View style={styles.introAnchorRow}>
                            <View
                                style={[
                                    styles.introAnchorIcon,
                                    { backgroundColor: getSoftTint(sleepColor, mode) },
                                ]}
                            >
                                <Ionicons name="moon-outline" size={16} color={sleepColor} />
                            </View>
                            <Text
                                style={[
                                    styles.introAnchorLabel,
                                    { color: theme.colors.text, fontFamily: theme.fonts.bold },
                                ]}
                            >
                                Sleep
                            </Text>
                            <Text
                                style={[
                                    styles.introAnchorTime,
                                    { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium },
                                ]}
                            >
                                {sleepTime}
                            </Text>
                        </View>
                    </Animated.View>

                    {/* Primary & Secondary Entry Actions */}
                    <View style={styles.introActions}>
                        <Pressable
                            onPress={() => {
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                                LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                                setScreenMode("builder");
                            }}
                            style={({ pressed }) => [
                                styles.primaryCta,
                                {
                                    backgroundColor: theme.colors.primary,
                                    opacity: pressed ? 0.9 : 1,
                                },
                            ]}
                            accessibilityRole="button"
                            accessibilityLabel="Build my day"
                        >
                            <Ionicons name="layers-outline" size={19} color={theme.colors.onPrimary} />
                            <Text
                                style={[
                                    styles.primaryCtaText,
                                    { color: theme.colors.onPrimary, fontFamily: theme.fonts.bold },
                                ]}
                            >
                                Build my day
                            </Text>
                        </Pressable>

                        <Pressable
                            onPress={() => {
                                Haptics.selectionAsync();
                                setNlSheetVisible(true);
                            }}
                            style={({ pressed }) => [
                                styles.secondaryCta,
                                {
                                    backgroundColor: theme.colors.surface,
                                    borderColor: theme.colors.border,
                                    opacity: pressed ? 0.85 : 1,
                                },
                            ]}
                            accessibilityRole="button"
                            accessibilityLabel="Describe my day"
                        >
                            <Ionicons
                                name="chatbubble-ellipses-outline"
                                size={18}
                                color={theme.colors.primary}
                            />
                            <Text
                                style={[
                                    styles.secondaryCtaText,
                                    { color: theme.colors.text, fontFamily: theme.fonts.bold },
                                ]}
                            >
                                Describe my day
                            </Text>
                        </Pressable>
                    </View>
                </ScrollView>
            ) : (
                <ScrollView
                    style={{ flex: 1 }}
                    contentContainerStyle={styles.builderScrollContent}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    {/* Section B: Major Activities ("Big Rocks") */}
                    <View style={styles.sectionBlock}>
                        <View style={styles.sectionHeaderRow}>
                            <Text
                                style={[
                                    styles.sectionTitle,
                                    { color: theme.colors.text, fontFamily: theme.fonts.bold },
                                ]}
                            >
                                Major activities
                            </Text>
                            <Pressable
                                onPress={() => {
                                    Haptics.selectionAsync();
                                    setNlSheetVisible(true);
                                }}
                                style={[
                                    styles.describePill,
                                    {
                                        backgroundColor: theme.colors.primarySoft,
                                    },
                                ]}
                                accessibilityRole="button"
                                accessibilityLabel="Describe my day with text"
                            >
                                <Ionicons
                                    name="chatbubble-ellipses-outline"
                                    size={13}
                                    color={theme.colors.primaryText}
                                />
                                <Text
                                    style={[
                                        styles.describePillText,
                                        {
                                            color: theme.colors.primaryText,
                                            fontFamily: theme.fonts.bold,
                                        },
                                    ]}
                                >
                                    Describe my day
                                </Text>
                            </Pressable>
                        </View>

                        <View style={styles.majorGrid}>
                            {MAJOR_ACTIVITY_SHORTCUTS.map((shortcut) => {
                                const accentColor =
                                    getCategoryColor(shortcut.imageKey, theme.isDarkMode) ??
                                    theme.colors.primary;
                                const softTint = getSoftTint(accentColor, mode);
                                const iconName = getRoutineIcon(shortcut.imageKey);

                                return (
                                    <Pressable
                                        key={shortcut.id}
                                        onPress={() => openShortcutEditor(shortcut)}
                                        style={({ pressed }) => [
                                            styles.majorChip,
                                            {
                                                backgroundColor: theme.colors.surface,
                                                borderColor: shortcut.isCustom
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
                                                styles.majorChipIcon,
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
                                                    shortcut.isCustom
                                                        ? theme.colors.primary
                                                        : accentColor
                                                }
                                            />
                                        </View>
                                        <Text
                                            style={[
                                                styles.majorChipLabel,
                                                {
                                                    color: shortcut.isCustom
                                                        ? theme.colors.primaryText
                                                        : theme.colors.text,
                                                    fontFamily: shortcut.isCustom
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
                    </View>

                    {/* Section C: Live Day Canvas */}
                    <DayCanvasTimeline
                        wakeTime={wakeTime}
                        sleepTime={sleepTime}
                        blocks={sortedBlocks}
                        onEditBlock={openEditBlock}
                        onTapGap={openGapEditor}
                        onAddCustom={() =>
                            openShortcutEditor(
                                MAJOR_ACTIVITY_SHORTCUTS[MAJOR_ACTIVITY_SHORTCUTS.length - 1]
                            )
                        }
                    />

                    {/* Section D: Optional Smaller Activities */}
                    <View style={styles.optionalSection}>
                        <Text
                            style={[
                                styles.optionalTitle,
                                { color: theme.colors.textSecondary, fontFamily: theme.fonts.bold },
                            ]}
                        >
                            Anything else you&apos;d like to include?
                        </Text>
                        <View style={styles.optionalGrid}>
                            {OPTIONAL_ACTIVITY_SHORTCUTS.map((shortcut) => {
                                const iconName = getRoutineIcon(shortcut.imageKey);
                                return (
                                    <Pressable
                                        key={shortcut.id}
                                        onPress={() => openShortcutEditor(shortcut)}
                                        style={({ pressed }) => [
                                            styles.optionalChip,
                                            {
                                                backgroundColor: theme.colors.surfaceMuted,
                                                borderColor: theme.colors.border,
                                                opacity: pressed ? 0.8 : 1,
                                            },
                                        ]}
                                        accessibilityRole="button"
                                        accessibilityLabel={`Add optional activity ${shortcut.label}`}
                                    >
                                        <Ionicons
                                            name={shortcut.isCustom ? "add" : iconName}
                                            size={13}
                                            color={theme.colors.textSecondary}
                                        />
                                        <Text
                                            style={[
                                                styles.optionalChipText,
                                                {
                                                    color: theme.colors.textSecondary,
                                                    fontFamily: theme.fonts.medium,
                                                },
                                            ]}
                                        >
                                            {shortcut.label}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </View>
                    </View>
                </ScrollView>
            )}

            {/* Bottom Navigation Bar */}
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
                        onComplete(sortedBlocks);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Continue to schedule"
                >
                    <Text
                        style={[
                            styles.nextBtnText,
                            { color: theme.colors.onPrimary, fontFamily: theme.fonts.bold },
                        ]}
                    >
                        {sortedBlocks.length > 0
                            ? `Continue (${sortedBlocks.length})`
                            : "Continue"}
                    </Text>
                    <Ionicons name="arrow-forward" size={18} color={theme.colors.onPrimary} />
                </Pressable>
            </View>

            {/* Activity Editor Bottom Sheet */}
            <ActivityEditorSheet
                visible={editorVisible}
                initialDraft={editorDraft}
                onClose={handleCloseEditor}
                onSave={handleSaveEditor}
                onDelete={handleDeleteBlock}
            />

            {/* Natural Language Input & Review Bottom Sheet */}
            <NaturalLanguageSheet
                visible={nlSheetVisible}
                wakeTime={wakeTime}
                sleepTime={sleepTime}
                onClose={() => setNlSheetVisible(false)}
                onConfirmBlocks={handleConfirmNaturalLanguage}
                onEditDraftBlock={handleEditNlDraftBlock}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: {
        paddingHorizontal: 20,
        paddingTop: 12,
        paddingBottom: 12,
    },
    headerTop: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 10,
    },
    stepEyebrow: {
        fontSize: 12,
        letterSpacing: 0.6,
        textTransform: "uppercase",
    },
    skipBtn: { paddingVertical: 4, paddingHorizontal: 6 },
    skipText: { fontSize: 13 },
    builderTitleRow: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: 10,
    },
    title: { fontSize: 24, lineHeight: 30, marginBottom: 6 },
    subtitle: { fontSize: 14, lineHeight: 20 },

    // Intro Mode
    introScrollContent: {
        paddingHorizontal: 20,
        paddingTop: 8,
        paddingBottom: 28,
        gap: 22,
        flexGrow: 1,
        justifyContent: "center",
    },
    introCanvasCard: {
        borderRadius: themeTokens.borderRadius.xl,
        borderWidth: 1,
        padding: 18,
        gap: 8,
    },
    introAnchorRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
    },
    introAnchorIcon: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: "center",
        justifyContent: "center",
    },
    introAnchorLabel: {
        fontSize: 15,
        flex: 1,
    },
    introAnchorTime: {
        fontSize: 14,
    },
    introSpanRow: {
        flexDirection: "row",
        alignItems: "center",
        paddingLeft: 15,
        gap: 14,
        minHeight: 54,
    },
    introDashedLine: {
        width: 0,
        height: "100%",
        borderLeftWidth: 1.5,
        borderStyle: "dashed",
    },
    introOpenPill: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: themeTokens.borderRadius.full,
        borderWidth: 1,
    },
    introOpenText: {
        fontSize: 12,
    },
    introActions: {
        gap: 12,
    },
    primaryCta: {
        height: 54,
        borderRadius: themeTokens.borderRadius.lg,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
    },
    primaryCtaText: {
        fontSize: 16,
    },
    secondaryCta: {
        height: 50,
        borderRadius: themeTokens.borderRadius.lg,
        borderWidth: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
    },
    secondaryCtaText: {
        fontSize: 15,
    },

    // Builder Mode
    builderScrollContent: {
        paddingHorizontal: 20,
        paddingBottom: 28,
        gap: 20,
    },
    sectionBlock: {
        gap: 10,
    },
    sectionHeaderRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
    },
    sectionTitle: {
        fontSize: 15,
    },
    describePill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: themeTokens.borderRadius.full,
    },
    describePillText: {
        fontSize: 12,
    },
    majorGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
    },
    majorChip: {
        flexDirection: "row",
        alignItems: "center",
        gap: 7,
        paddingLeft: 6,
        paddingRight: 12,
        paddingVertical: 6,
        borderRadius: themeTokens.borderRadius.full,
        borderWidth: 1,
    },
    majorChipIcon: {
        width: 26,
        height: 26,
        borderRadius: 13,
        alignItems: "center",
        justifyContent: "center",
    },
    majorChipLabel: {
        fontSize: 13,
    },

    // Optional Smaller Activities
    optionalSection: {
        gap: 10,
        paddingTop: 4,
    },
    optionalTitle: {
        fontSize: 13,
    },
    optionalGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
    },
    optionalChip: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        paddingHorizontal: 11,
        paddingVertical: 7,
        borderRadius: themeTokens.borderRadius.full,
        borderWidth: 1,
    },
    optionalChipText: {
        fontSize: 12,
    },

    // Bottom Bar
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
