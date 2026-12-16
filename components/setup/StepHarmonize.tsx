import React, { useMemo, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../../context/ThemeContext";
import { themeTokens } from "../../constants/themeTokens";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "../../utils/haptics";
import { Button } from "../ui/Button";
import { SetupStepHeader } from "./SetupStepHeader";
import {
    DayIndex,
    detectDraftConflicts,
    expandToDay,
    harmonizeDraft,
    minutesToTime12h,
    SetupDraft,
} from "../../utils/setupDraft";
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

interface StepHarmonizeProps {
    draft: SetupDraft;
    onChangeDraft: (next: SetupDraft) => void;
    onResolvedContinue: (updatedDraft: SetupDraft) => void;
    onAdjustMyself: (day: DayIndex) => void;
    onSkipAll: () => void;
}

export function StepHarmonize({
    draft,
    onChangeDraft,
    onResolvedContinue,
    onAdjustMyself,
    onSkipAll,
}: StepHarmonizeProps) {
    const { theme } = useTheme();
    const insets = useSafeAreaInsets();
    const [undoSnapshot, setUndoSnapshot] = useState<SetupDraft | null>(null);
    const [fixedNotice, setFixedNotice] = useState<string | null>(null);

    const conflicts = useMemo(() => detectDraftConflicts(draft), [draft]);
    const currentConflict = conflicts[0];

    const harmonizePreview = useMemo(() => harmonizeDraft(draft), [draft]);

    const comparisonRows = useMemo(() => {
        return conflicts.map((c) => {
            const beforeDay = expandToDay(draft, c.day);
            const afterDay = expandToDay(harmonizePreview.draft, c.day);

            const beforeA = beforeDay.blocks.find((b) => b.id === c.blockAId);
            const beforeB = c.blockBId
                ? beforeDay.blocks.find((b) => b.id === c.blockBId)
                : undefined;

            // Identify which block is flexible & moves in the preview
            const movingBefore =
                beforeA && beforeA.flexibility === "flexible"
                    ? beforeA
                    : beforeB && beforeB.flexibility === "flexible"
                    ? beforeB
                    : beforeA;

            const movingAfter = movingBefore
                ? afterDay.blocks.find(
                      (b) =>
                          b.activityId === movingBefore.activityId &&
                          b.title === movingBefore.title &&
                          !b.isSpilloverFromPrevDay
                  )
                : undefined;

            const beforeTime = movingBefore
                ? `${minutesToTime12h(movingBefore.start)} – ${minutesToTime12h(
                      movingBefore.start + movingBefore.duration
                  )}`
                : "Scheduled";

            const hasAutoMove =
                Boolean(movingBefore && movingAfter && movingAfter.start !== movingBefore.start) &&
                !c.isFixedVsFixed;

            const afterTime =
                hasAutoMove && movingAfter
                    ? `${minutesToTime12h(movingAfter.start)} – ${minutesToTime12h(
                          movingAfter.start + movingAfter.duration
                      )}`
                    : c.isFixedVsFixed
                    ? "Manual move"
                    : "Adjust manually";

            return {
                conflict: c,
                dayLabel: DAY_SHORT[c.day],
                targetTitle: movingBefore?.title ?? c.blockATitle,
                beforeTime,
                afterTime,
                hasAutoMove,
            };
        });
    }, [conflicts, draft, harmonizePreview.draft]);

    const autoMoveCount = comparisonRows.filter((r) => r.hasAutoMove).length;

    const handleFixForMe = () => {
        if (!currentConflict) {
            onResolvedContinue(draft);
            return;
        }
        if (currentConflict.isFixedVsFixed) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            setFixedNotice(
                `Both ${currentConflict.blockATitle} and ${currentConflict.blockBTitle ?? "this block"} are marked fixed. Tap "I'll adjust it myself" to move one.`
            );
            return;
        }

        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setUndoSnapshot(draft);
        const result = harmonizeDraft(draft);
        onChangeDraft(result.draft);

        if (result.remainingConflicts.length === 0) {
            onResolvedContinue(result.draft);
        } else if (result.remainingConflicts[0].isFixedVsFixed) {
            setFixedNotice(
                `Moved flexible items, but ${result.remainingConflicts[0].message} Please adjust one fixed block.`
            );
        }
    };

    const handleUndo = () => {
        if (!undoSnapshot) return;
        Haptics.selectionAsync();
        onChangeDraft(undoSnapshot);
        setUndoSnapshot(null);
        setFixedNotice(null);
    };

    const handleAllowOverlap = () => {
        if (!currentConflict) return;
        Haptics.selectionAsync();
        // Mark the second (or first) involved activity as allowOverlap so it's permitted
        const targetId = currentConflict.blockBId ?? currentConflict.blockAId;
        const activityId = targetId.split("::")[0];
        const nextDraft: SetupDraft = {
            ...draft,
            activities: draft.activities.map((a) =>
                a.id === activityId ? { ...a, allowOverlap: true } : a
            ),
        };
        onChangeDraft(nextDraft);
        if (detectDraftConflicts(nextDraft).length === 0) {
            onResolvedContinue(nextDraft);
        }
    };

    if (!currentConflict) {
        return null;
    }

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <SetupStepHeader
                    gradientHero={false}
                    icon="git-merge-outline"
                    eyebrow="REVIEW · CHECK"
                    title={
                        conflicts.length === 1
                            ? "One overlap to sort out"
                            : `${conflicts.length} overlaps to sort out`
                    }
                    subtitle="Fixed blocks stay protected; flexible items can gently shift into free time."
                    skipLabel="Skip All"
                    onSkip={() => {
                        Haptics.softAsync();
                        onSkipAll();
                    }}
                />
            </View>

            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {/* Focal Summary Banner */}
                <G2View
                    style={[
                        styles.bannerCard,
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.primary,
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
                        style={styles.bannerGradient}
                    >
                        <G2View
                            style={[
                                styles.bannerIconTile,
                                {
                                    backgroundColor: theme.isDarkMode
                                        ? "rgba(255, 255, 255, 0.12)"
                                        : "rgba(255, 255, 255, 0.85)",
                                },
                            ]}
                        >
                            <Ionicons
                                name="git-merge-outline"
                                size={20}
                                color={theme.colors.primaryText}
                            />
                        </G2View>
                        <View style={{ flex: 1, gap: 2 }}>
                            <Text
                                style={[
                                    styles.bannerEyebrow,
                                    { color: theme.colors.primaryText, fontFamily: theme.fonts.bold },
                                ]}
                            >
                                Schedule harmony
                            </Text>
                            <Text
                                style={[
                                    styles.bannerTitle,
                                    { color: theme.colors.text, fontFamily: theme.fonts.bold },
                                ]}
                            >
                                {conflicts.length} {conflicts.length === 1 ? "overlap" : "overlaps"} ·{" "}
                                {autoMoveCount > 0
                                    ? `${autoMoveCount} auto-shift${autoMoveCount === 1 ? "" : "s"} ready`
                                    : "manual review"}
                            </Text>
                            <Text
                                style={{
                                    color: theme.colors.textSecondary,
                                    fontFamily: theme.fonts.regular,
                                    fontSize: 12.5,
                                    lineHeight: 17,
                                }}
                            >
                                {currentConflict.isFixedVsFixed
                                    ? "Fixed blocks stay protected. Pick a new slot below."
                                    : "Preview how flexible items gently shift into open gaps."}
                            </Text>
                        </View>
                    </LinearGradient>
                </G2View>

                {/* Structured Before -> After Time Comparison Cards */}
                <View style={styles.issuesList}>
                    {comparisonRows.map((row) => (
                        <G2View
                            key={row.conflict.id}
                            style={[
                                styles.issueCard,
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
                            <View style={styles.issueHeaderRow}>
                                <View
                                    style={[
                                        styles.dayBadge,
                                        { backgroundColor: theme.colors.primarySoft },
                                    ]}
                                >
                                    <Text
                                        style={{
                                            color: theme.colors.primaryText,
                                            fontFamily: theme.fonts.bold,
                                            fontSize: 11,
                                        }}
                                    >
                                        {row.dayLabel}
                                    </Text>
                                </View>
                                <Text
                                    style={[
                                        styles.issueTitle,
                                        { color: theme.colors.text, fontFamily: theme.fonts.bold },
                                    ]}
                                    numberOfLines={1}
                                >
                                    {row.targetTitle}
                                </Text>
                                <View
                                    style={[
                                        styles.statusBadge,
                                        {
                                            backgroundColor: row.hasAutoMove
                                                ? theme.colors.primarySoft
                                                : theme.colors.surfaceMuted,
                                        },
                                    ]}
                                >
                                    <Text
                                        style={{
                                            color: row.hasAutoMove
                                                ? theme.colors.primaryText
                                                : theme.colors.warningText,
                                            fontFamily: theme.fonts.bold,
                                            fontSize: 10.5,
                                        }}
                                    >
                                        {row.hasAutoMove ? "Flexible" : "Fixed"}
                                    </Text>
                                </View>
                            </View>

                            <G2View
                                style={[
                                    styles.timeCompareStrip,
                                    { backgroundColor: theme.colors.surfaceMuted },
                                ]}
                            >
                                <View style={styles.timeCol}>
                                    <Text
                                        style={[
                                            styles.timeColLabel,
                                            { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium },
                                        ]}
                                    >
                                        Before
                                    </Text>
                                    <Text
                                        style={[
                                            styles.timeColValue,
                                            {
                                                color: theme.colors.textSecondary,
                                                fontFamily: theme.fonts.medium,
                                                textDecorationLine: row.hasAutoMove ? "line-through" : "none",
                                            },
                                        ]}
                                        numberOfLines={1}
                                    >
                                        {row.beforeTime}
                                    </Text>
                                </View>

                                <Ionicons
                                    name="arrow-forward"
                                    size={15}
                                    color={
                                        row.hasAutoMove
                                            ? theme.colors.primaryText
                                            : theme.colors.textSecondary
                                    }
                                />

                                <View style={[styles.timeCol, { alignItems: "flex-end" }]}>
                                    <Text
                                        style={[
                                            styles.timeColLabel,
                                            {
                                                color: row.hasAutoMove
                                                    ? theme.colors.primaryText
                                                    : theme.colors.warningText,
                                                fontFamily: theme.fonts.medium,
                                            },
                                        ]}
                                    >
                                        After
                                    </Text>
                                    <Text
                                        style={[
                                            styles.timeColValue,
                                            {
                                                color: row.hasAutoMove
                                                    ? theme.colors.primaryText
                                                    : theme.colors.warningText,
                                                fontFamily: theme.fonts.bold,
                                            },
                                        ]}
                                        numberOfLines={1}
                                    >
                                        {row.afterTime}
                                    </Text>
                                </View>
                            </G2View>

                            <Text
                                style={{
                                    color: theme.colors.textSecondary,
                                    fontFamily: theme.fonts.regular,
                                    fontSize: 12.5,
                                    lineHeight: 17,
                                }}
                            >
                                {row.conflict.message}
                            </Text>
                        </G2View>
                    ))}
                </View>

                {fixedNotice && (
                    <G2View
                        style={[
                            styles.noticeBox,
                            {
                                backgroundColor: theme.colors.surface,
                                borderLeftColor: theme.colors.warning,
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
                        <Text style={{ color: theme.colors.warningText, fontFamily: theme.fonts.medium, fontSize: 13 }}>
                            {fixedNotice}
                        </Text>
                    </G2View>
                )}

                {undoSnapshot && (
                    <Pressable onPress={handleUndo} style={styles.undoLink}>
                        <Text style={{ color: theme.colors.primaryText, fontFamily: theme.fonts.bold, fontSize: 13 }}>
                            Undo automatic changes
                        </Text>
                    </Pressable>
                )}
            </ScrollView>

            <View
                style={[
                    styles.bottomActions,
                    {
                        backgroundColor: theme.colors.surface,
                        borderTopColor: theme.colors.divider,
                        paddingBottom: Math.max(insets.bottom, 16),
                    },
                ]}
            >
                {!currentConflict.isFixedVsFixed && (
                    <Button
                        title="Fix it for me"
                        variant="primary"
                        size="lg"
                        fullWidth
                        icon={<Ionicons name="sparkles" size={18} color={theme.colors.onPrimary} />}
                        onPress={handleFixForMe}
                    />
                )}

                <Button
                    title="I'll fix it myself"
                    variant={currentConflict.isFixedVsFixed ? "primary" : "secondary"}
                    size="lg"
                    fullWidth
                    onPress={() => {
                        onAdjustMyself(currentConflict.day);
                    }}
                />

                {currentConflict.type === "overlap" && (
                    <Pressable
                        onPress={handleAllowOverlap}
                        style={{ alignItems: "center", paddingVertical: 8 }}
                        accessibilityRole="button"
                        accessibilityLabel="Keep both as is and allow overlap"
                    >
                        <Text
                            style={{
                                color: theme.colors.textSecondary,
                                fontFamily: theme.fonts.medium,
                                fontSize: 13,
                                textDecorationLine: "underline",
                            }}
                        >
                            It&apos;s okay, keep both
                        </Text>
                    </Pressable>
                )}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { paddingHorizontal: 20, paddingTop: 12 },
    scrollContent: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 24, gap: 14 },
    bannerCard: {
        borderRadius: 24,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderBottomWidth: 3.5,
        overflow: "hidden",
    },
    bannerGradient: {
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        padding: 16,
    },
    bannerIconTile: {
        width: 44,
        height: 44,
        borderRadius: 14,
        borderCurve: "continuous",
        alignItems: "center",
        justifyContent: "center",
    },
    bannerEyebrow: {
        fontSize: 12,
    },
    bannerTitle: {
        fontSize: 16,
        lineHeight: 21,
    },
    issuesList: {
        gap: 12,
    },
    issueCard: {
        borderRadius: 20,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderBottomWidth: 3.5,
        padding: 16,
        gap: 10,
    },
    issueHeaderRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    dayBadge: {
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: 999,
    },
    issueTitle: {
        flex: 1,
        fontSize: 15,
        lineHeight: 20,
    },
    statusBadge: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 999,
    },
    timeCompareStrip: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        borderRadius: 14,
        borderCurve: "continuous",
        paddingHorizontal: 12,
        paddingVertical: 10,
        gap: 8,
    },
    timeCol: {
        flex: 1,
        gap: 2,
    },
    timeColLabel: {
        fontSize: 11,
    },
    timeColValue: {
        fontSize: 12.5,
        fontVariant: ["tabular-nums"],
    },
    noticeBox: {
        padding: 14,
        borderRadius: 20,
        borderCurve: "continuous",
        borderLeftWidth: 3,
    },
    undoLink: { alignSelf: "center", paddingVertical: 8 },
    bottomActions: {
        paddingHorizontal: 20,
        paddingTop: 14,
        gap: 10,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
});
