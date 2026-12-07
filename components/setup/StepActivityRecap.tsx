import React from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { themeTokens } from "../../constants/themeTokens";
import * as Haptics from "../../utils/haptics";
import {
    DayIndex,
    DraftActivity,
    minutesToTime12h,
} from "../../utils/setupDraft";

const DAY_SHORT: Record<DayIndex, string> = {
    0: "Sun",
    1: "Mon",
    2: "Tue",
    3: "Wed",
    4: "Thu",
    5: "Fri",
    6: "Sat",
};

function formatDaysList(days: DayIndex[]): string {
    const sorted = [...days].sort((a, b) => a - b);
    if (sorted.length === 7) return "Every day";
    if (
        sorted.length === 5 &&
        sorted[0] === 1 &&
        sorted[1] === 2 &&
        sorted[2] === 3 &&
        sorted[3] === 4 &&
        sorted[4] === 5
    ) {
        return "Mon–Fri";
    }
    if (sorted.length === 2 && sorted[0] === 0 && sorted[1] === 6) return "Sat–Sun";
    return sorted.map((d) => DAY_SHORT[d]).join(", ");
}

export function formatActivitySummaryLine(act: DraftActivity): string {
    return act.slots
        .map((s) => {
            const end = (s.start + s.duration) % 1440;
            return `${formatDaysList(s.days)} ${minutesToTime12h(s.start)}–${minutesToTime12h(end)}`;
        })
        .join(" · ");
}

interface StepActivityRecapProps {
    activity: DraftActivity;
    activityIndex: number;
    totalActivities: number;
    onUpdateActivity: (updated: DraftActivity) => void;
    onEditField: (field: "days" | "time" | "variation") => void;
    onConfirm: (confirmed: DraftActivity) => void;
    onBack: () => void;
    onSkipAll: () => void;
}

export function StepActivityRecap({
    activity,
    activityIndex,
    totalActivities,
    onUpdateActivity,
    onEditField,
    onConfirm,
    onBack,
    onSkipAll,
}: StepActivityRecapProps) {
    const { theme } = useTheme();
    const isFlexible = activity.flexibility === "flexible";

    const uncertainFields: string[] = [];
    if (activity.fieldStatus.days === "parsed-uncertain") uncertainFields.push("days");
    if (activity.fieldStatus.time === "parsed-uncertain") uncertainFields.push("times");
    if (activity.fieldStatus.variation === "parsed-uncertain") uncertainFields.push("day differences");

    const handleConfirm = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        const confirmed: DraftActivity = {
            ...activity,
            updatedFromSpeech: false,
            speechConflictNote: undefined,
            fieldStatus: {
                days: "user-confirmed",
                time: "user-confirmed",
                variation: "user-confirmed",
            },
        };
        onUpdateActivity(confirmed);
        onConfirm(confirmed);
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
                        {activity.title} · {activityIndex + 1} of {totalActivities}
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
                    Does this look right?
                </Text>
            </View>

            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                <View
                    style={[
                        styles.recapCard,
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.border,
                        },
                    ]}
                >
                    <Text
                        style={[
                            styles.recapTitle,
                            { color: theme.colors.text, fontFamily: theme.fonts.bold },
                        ]}
                    >
                        {activity.title}
                    </Text>
                    <Text
                        style={[
                            styles.recapSummary,
                            { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium },
                        ]}
                    >
                        {formatActivitySummaryLine(activity)}
                    </Text>

                    {activity.updatedFromSpeech && (
                        <Text
                            style={{
                                color: theme.colors.primaryText,
                                fontFamily: theme.fonts.medium,
                                fontSize: 12,
                            }}
                        >
                            Updated from what you said
                        </Text>
                    )}

                    {uncertainFields.length > 0 && (
                        <View
                            style={[
                                styles.uncertainBox,
                                { backgroundColor: theme.isDarkMode ? "#2D1E0F" : "#FEF3C7" },
                            ]}
                        >
                            <Ionicons
                                name="alert-circle-outline"
                                size={15}
                                color={theme.isDarkMode ? "#FCD34D" : "#92400E"}
                            />
                            <Text
                                style={{
                                    flex: 1,
                                    color: theme.isDarkMode ? "#FCD34D" : "#92400E",
                                    fontFamily: theme.fonts.medium,
                                    fontSize: 12.5,
                                }}
                            >
                                Please check {uncertainFields.join(" & ")} before confirming.
                            </Text>
                        </View>
                    )}

                    <View style={styles.editLinksRow}>
                        <Pressable
                            onPress={() => onEditField("days")}
                            style={[styles.editChip, { backgroundColor: theme.colors.surfaceMuted }]}
                        >
                            <Text style={[styles.editChipText, { color: theme.colors.primaryText, fontFamily: theme.fonts.bold }]}>
                                Edit days
                            </Text>
                        </Pressable>
                        <Pressable
                            onPress={() => onEditField("time")}
                            style={[styles.editChip, { backgroundColor: theme.colors.surfaceMuted }]}
                        >
                            <Text style={[styles.editChipText, { color: theme.colors.primaryText, fontFamily: theme.fonts.bold }]}>
                                Edit time
                            </Text>
                        </Pressable>
                        <Pressable
                            onPress={() => onEditField("variation")}
                            style={[styles.editChip, { backgroundColor: theme.colors.surfaceMuted }]}
                        >
                            <Text style={[styles.editChipText, { color: theme.colors.primaryText, fontFamily: theme.fonts.bold }]}>
                                Edit day differences
                            </Text>
                        </Pressable>
                    </View>
                </View>

                <View
                    style={[
                        styles.flexCard,
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.border,
                        },
                    ]}
                >
                    <View style={{ flex: 1, gap: 2 }}>
                        <Text
                            style={{
                                color: theme.colors.text,
                                fontFamily: theme.fonts.bold,
                                fontSize: 14.5,
                            }}
                        >
                            Can this move if something clashes?
                        </Text>
                        <Text
                            style={{
                                color: theme.colors.textSecondary,
                                fontFamily: theme.fonts.regular,
                                fontSize: 12.5,
                            }}
                        >
                            {isFlexible
                                ? "Flexible — we can shift it around fixed events"
                                : "Fixed — we'll protect this time slot"}
                        </Text>
                    </View>
                    <Switch
                        value={isFlexible}
                        onValueChange={(val) => {
                            Haptics.selectionAsync();
                            onUpdateActivity({
                                ...activity,
                                flexibility: val ? "flexible" : "fixed",
                            });
                        }}
                    />
                </View>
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
                    onPress={handleConfirm}
                >
                    <Text style={[styles.nextBtnText, { color: theme.colors.onPrimary, fontFamily: theme.fonts.bold }]}>
                        Looks right
                    </Text>
                    <Ionicons name="checkmark" size={18} color={theme.colors.onPrimary} />
                </Pressable>
            </View>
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
    scrollContent: { paddingHorizontal: 22, paddingTop: 10, paddingBottom: 24, gap: 14 },
    recapCard: {
        borderRadius: themeTokens.borderRadius.xl,
        borderWidth: 1.5,
        padding: 18,
        gap: 10,
    },
    recapTitle: { fontSize: 18 },
    recapSummary: { fontSize: 14.5, lineHeight: 21 },
    uncertainBox: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        padding: 10,
        borderRadius: themeTokens.borderRadius.md,
    },
    editLinksRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
    editChip: {
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: themeTokens.borderRadius.full,
    },
    editChipText: { fontSize: 12 },
    flexCard: {
        flexDirection: "row",
        alignItems: "center",
        padding: 16,
        borderRadius: themeTokens.borderRadius.lg,
        borderWidth: 1,
        gap: 12,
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
