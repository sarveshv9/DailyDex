import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { themeTokens } from "../../constants/themeTokens";
import * as Haptics from "../../utils/haptics";
import {
    DayIndex,
    detectDraftConflicts,
    harmonizeDraft,
    SetupDraft,
} from "../../utils/setupDraft";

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
    const [undoSnapshot, setUndoSnapshot] = useState<SetupDraft | null>(null);
    const [fixedNotice, setFixedNotice] = useState<string | null>(null);

    const conflicts = useMemo(() => detectDraftConflicts(draft), [draft]);
    const currentConflict = conflicts[0];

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
                <View style={styles.headerTop}>
                    <Text
                        style={[
                            styles.eyebrow,
                            { color: theme.colors.primaryText, fontFamily: theme.fonts.bold },
                        ]}
                    >
                        REVIEW · CHECK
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
                    {conflicts.length === 1
                        ? "One overlap to sort out"
                        : `${conflicts.length} overlaps to sort out`}
                </Text>
                <Text
                    style={[
                        styles.subtitle,
                        { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular },
                    ]}
                >
                    Fixed blocks stay protected; flexible items can gently shift into free time.
                </Text>
            </View>

            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                <View
                    style={[
                        styles.issueCard,
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.isDarkMode ? "#78350F" : "#FCD34D",
                        },
                    ]}
                >
                    <View
                        style={[
                            styles.issueIcon,
                            { backgroundColor: theme.isDarkMode ? "#2D1E0F" : "#FEF3C7" },
                        ]}
                    >
                        <Ionicons
                            name="alert-circle-outline"
                            size={20}
                            color={theme.isDarkMode ? "#FCD34D" : "#D97706"}
                        />
                    </View>
                    <View style={{ flex: 1, gap: 4 }}>
                        <Text
                            style={[
                                styles.issueTitle,
                                { color: theme.colors.text, fontFamily: theme.fonts.bold },
                            ]}
                        >
                            {currentConflict.message}
                        </Text>
                        <Text
                            style={{
                                color: theme.colors.textSecondary,
                                fontFamily: theme.fonts.regular,
                                fontSize: 12.5,
                            }}
                        >
                            {currentConflict.isFixedVsFixed
                                ? "Both activities are marked Fixed, so we won't move them automatically."
                                : "We can move the flexible activity to an open gap on that day."}
                        </Text>
                    </View>
                </View>

                {fixedNotice && (
                    <View
                        style={[
                            styles.noticeBox,
                            { backgroundColor: theme.colors.surfaceMuted, borderColor: theme.colors.border },
                        ]}
                    >
                        <Text style={{ color: theme.colors.text, fontFamily: theme.fonts.medium, fontSize: 13 }}>
                            {fixedNotice}
                        </Text>
                    </View>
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
                    { backgroundColor: theme.colors.surface, borderTopColor: theme.colors.divider },
                ]}
            >
                {!currentConflict.isFixedVsFixed && (
                    <Pressable
                        onPress={handleFixForMe}
                        style={[
                            styles.primaryBtn,
                            { backgroundColor: theme.colors.primary, shadowColor: theme.colors.primary },
                        ]}
                    >
                        <Ionicons name="sparkles" size={18} color={theme.colors.onPrimary} />
                        <Text style={[styles.primaryBtnText, { color: theme.colors.onPrimary, fontFamily: theme.fonts.bold }]}>
                            Fix it for me
                        </Text>
                    </Pressable>
                )}

                <Pressable
                    onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        onAdjustMyself(currentConflict.day);
                    }}
                    style={[
                        styles.secondaryBtn,
                        {
                            backgroundColor: currentConflict.isFixedVsFixed
                                ? theme.colors.primary
                                : theme.colors.surfaceMuted,
                            borderColor: currentConflict.isFixedVsFixed
                                ? theme.colors.primary
                                : theme.colors.border,
                        },
                    ]}
                >
                    <Text
                        style={[
                            styles.secondaryBtnText,
                            {
                                color: currentConflict.isFixedVsFixed
                                    ? theme.colors.onPrimary
                                    : theme.colors.text,
                                fontFamily: theme.fonts.bold,
                            },
                        ]}
                    >
                        I&apos;ll fix it myself
                    </Text>
                </Pressable>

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
    header: { paddingHorizontal: 22, paddingTop: 12, paddingBottom: 12 },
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
    scrollContent: { paddingHorizontal: 22, paddingTop: 10, paddingBottom: 24, gap: 12 },
    issueCard: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: 12,
        padding: 16,
        borderRadius: themeTokens.borderRadius.lg,
        borderWidth: 1.5,
    },
    issueIcon: {
        width: 36,
        height: 36,
        borderRadius: 10,
        alignItems: "center",
        justifyContent: "center",
    },
    issueTitle: { fontSize: 15, lineHeight: 21 },
    noticeBox: {
        padding: 12,
        borderRadius: themeTokens.borderRadius.md,
        borderWidth: 1,
    },
    undoLink: { alignSelf: "center", paddingVertical: 8 },
    bottomActions: {
        paddingHorizontal: 20,
        paddingVertical: 14,
        gap: 10,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
    primaryBtn: {
        height: 52,
        borderRadius: themeTokens.borderRadius.md,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 3,
    },
    primaryBtnText: { fontSize: 16 },
    secondaryBtn: {
        height: 48,
        borderRadius: themeTokens.borderRadius.md,
        borderWidth: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    secondaryBtnText: { fontSize: 14 },
});
