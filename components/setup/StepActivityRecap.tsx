import React from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../../context/ThemeContext";
import { themeTokens } from "../../constants/themeTokens";
import * as Haptics from "../../utils/haptics";
import {
    DayIndex,
    DraftActivity,
    minutesToTime12h,
} from "../../utils/setupDraft";
import { AppSwitch } from "../ui/AppSwitch";
import { SetupBottomBar } from "./SetupBottomBar";
import { SetupStepHeader } from "./SetupStepHeader";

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

    const primarySlot = activity.slots[0];
    const primaryDaysLabel = primarySlot ? formatDaysList(primarySlot.days) : "—";
    const primaryStart = primarySlot?.start ?? 9 * 60;
    const primaryEnd = (primaryStart + (primarySlot?.duration ?? 60)) % 1440;
    const primaryTimeLabel = `${minutesToTime12h(primaryStart)} – ${minutesToTime12h(primaryEnd)}`;
    const extraSlotsCount = Math.max(0, activity.slots.length - 1);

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

    const cardElevation = Platform.select({
        ios: {
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: theme.isDarkMode ? 0.22 : 0.04,
            shadowRadius: 8,
        },
        android: { elevation: 2 },
        web: { boxShadow: "0 2px 10px rgba(0,0,0,0.04)" },
    });

    return (
        <View style={styles.container}>
            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                <SetupStepHeader
                    eyebrow={`${activity.title} · ${activityIndex + 1} of ${totalActivities}`}
                    title="Does this look right?"
                    icon="checkmark-circle-outline"
                    gradientHero={false}
                    onSkip={() => {
                        Haptics.softAsync();
                        onSkipAll();
                    }}
                    skipLabel="Skip All"
                />

                <View
                    style={[
                        styles.recapCard,
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.divider,
                        },
                        cardElevation,
                    ]}
                >
                    <LinearGradient
                        colors={[theme.colors.primarySoft, theme.colors.surface]}
                        start={{ x: 0.1, y: 0 }}
                        end={{ x: 0.2, y: 0.95 }}
                        style={styles.recapGradient}
                    >
                        <View style={styles.recapHeader}>
                            <Text
                                style={[
                                    styles.recapTitle,
                                    { color: theme.colors.text, fontFamily: theme.fonts.bold },
                                ]}
                            >
                                {activity.title}
                            </Text>
                            {activity.updatedFromSpeech && (
                                <View
                                    style={[
                                        styles.speechBadge,
                                        { backgroundColor: theme.colors.surface },
                                    ]}
                                >
                                    <Ionicons name="mic-outline" size={12} color={theme.colors.primaryText} />
                                    <Text
                                        style={{
                                            color: theme.colors.primaryText,
                                            fontFamily: theme.fonts.bold,
                                            fontSize: 11,
                                        }}
                                    >
                                        Updated from speech
                                    </Text>
                                </View>
                            )}
                        </View>

                        {/* 2-Column Metadata Grid */}
                        <View style={styles.metaGrid}>
                            <View
                                style={[
                                    styles.metaTile,
                                    {
                                        backgroundColor: theme.colors.surface,
                                        borderColor: theme.colors.divider,
                                    },
                                ]}
                            >
                                <View style={styles.metaTileTop}>
                                    <View
                                        style={[
                                            styles.metaIconBadge,
                                            { backgroundColor: theme.colors.primarySoft },
                                        ]}
                                    >
                                        <Ionicons
                                            name="calendar-outline"
                                            size={13}
                                            color={theme.colors.primaryText}
                                        />
                                    </View>
                                    <Text
                                        style={[
                                            styles.metaTileLabel,
                                            { color: theme.colors.textSecondary, fontFamily: theme.fonts.bold },
                                        ]}
                                    >
                                        Days
                                    </Text>
                                </View>
                                <Text
                                    style={[
                                        styles.metaTileValue,
                                        { color: theme.colors.text, fontFamily: theme.fonts.bold },
                                    ]}
                                    numberOfLines={2}
                                >
                                    {primaryDaysLabel}
                                </Text>
                            </View>

                            <View
                                style={[
                                    styles.metaTile,
                                    {
                                        backgroundColor: theme.colors.surface,
                                        borderColor: theme.colors.divider,
                                    },
                                ]}
                            >
                                <View style={styles.metaTileTop}>
                                    <View
                                        style={[
                                            styles.metaIconBadge,
                                            { backgroundColor: theme.colors.primarySoft },
                                        ]}
                                    >
                                        <Ionicons
                                            name="time-outline"
                                            size={13}
                                            color={theme.colors.primaryText}
                                        />
                                    </View>
                                    <Text
                                        style={[
                                            styles.metaTileLabel,
                                            { color: theme.colors.textSecondary, fontFamily: theme.fonts.bold },
                                        ]}
                                    >
                                        Time
                                    </Text>
                                </View>
                                <Text
                                    style={[
                                        styles.metaTileValue,
                                        {
                                            color: theme.colors.text,
                                            fontFamily: theme.fonts.bold,
                                            fontVariant: ["tabular-nums"],
                                        },
                                    ]}
                                    numberOfLines={2}
                                >
                                    {primaryTimeLabel}
                                    {extraSlotsCount > 0 ? ` (+${extraSlotsCount})` : ""}
                                </Text>
                            </View>
                        </View>

                        {uncertainFields.length > 0 && (
                            <View
                                style={[
                                    styles.uncertainBox,
                                    {
                                        backgroundColor: theme.colors.surfaceMuted,
                                        borderLeftColor: theme.colors.warning,
                                    },
                                ]}
                            >
                                <Ionicons
                                    name="alert-circle-outline"
                                    size={15}
                                    color={theme.colors.warning}
                                />
                                <Text
                                    style={{
                                        flex: 1,
                                        color: theme.colors.warningText,
                                        fontFamily: theme.fonts.medium,
                                        fontSize: 12,
                                    }}
                                >
                                    Please check {uncertainFields.join(" & ")} before confirming.
                                </Text>
                            </View>
                        )}
                    </LinearGradient>
                </View>

                {/* Grouped Settings-Style Card: Flexibility + Edit Links */}
                <View
                    style={[
                        styles.groupedCard,
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.divider,
                        },
                        cardElevation,
                    ]}
                >
                    <View
                        style={[
                            styles.settingsRow,
                            {
                                borderBottomWidth: StyleSheet.hairlineWidth,
                                borderBottomColor: theme.colors.divider,
                            },
                        ]}
                    >
                        <View
                            style={[
                                styles.iconTile,
                                { backgroundColor: theme.colors.primarySoft },
                            ]}
                        >
                            <Ionicons
                                name="swap-horizontal-outline"
                                size={18}
                                color={theme.colors.primaryText}
                            />
                        </View>
                        <View style={{ flex: 1, gap: 2 }}>
                            <Text
                                style={{
                                    color: theme.colors.text,
                                    fontFamily: theme.fonts.bold,
                                    fontSize: 14,
                                }}
                            >
                                Can this move if something clashes?
                            </Text>
                            <Text
                                style={{
                                    color: theme.colors.textSecondary,
                                    fontFamily: theme.fonts.regular,
                                    fontSize: 12,
                                }}
                            >
                                {isFlexible
                                    ? "Flexible — we can shift it around fixed events"
                                    : "Fixed — we'll protect this time slot"}
                            </Text>
                        </View>
                        <AppSwitch
                            value={isFlexible}
                            onValueChange={(val) => {
                                onUpdateActivity({
                                    ...activity,
                                    flexibility: val ? "flexible" : "fixed",
                                });
                            }}
                        />
                    </View>

                    <Pressable
                        onPress={() => onEditField("days")}
                        style={({ pressed }) => [
                            styles.settingsRow,
                            {
                                borderBottomWidth: StyleSheet.hairlineWidth,
                                borderBottomColor: theme.colors.divider,
                                opacity: pressed ? 0.7 : 1,
                            },
                        ]}
                    >
                        <View
                            style={[
                                styles.iconTile,
                                { backgroundColor: theme.colors.primarySoft },
                            ]}
                        >
                            <Ionicons
                                name="calendar-outline"
                                size={18}
                                color={theme.colors.primaryText}
                            />
                        </View>
                        <Text
                            style={[
                                styles.rowLabel,
                                { color: theme.colors.text, fontFamily: theme.fonts.medium },
                            ]}
                        >
                            Edit days
                        </Text>
                        <Text
                            style={[
                                styles.rowValue,
                                { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium },
                            ]}
                            numberOfLines={1}
                        >
                            {primaryDaysLabel}
                        </Text>
                        <Ionicons
                            name="chevron-forward"
                            size={16}
                            color={theme.colors.textSecondary}
                        />
                    </Pressable>

                    <Pressable
                        onPress={() => onEditField("time")}
                        style={({ pressed }) => [
                            styles.settingsRow,
                            {
                                borderBottomWidth: StyleSheet.hairlineWidth,
                                borderBottomColor: theme.colors.divider,
                                opacity: pressed ? 0.7 : 1,
                            },
                        ]}
                    >
                        <View
                            style={[
                                styles.iconTile,
                                { backgroundColor: theme.colors.primarySoft },
                            ]}
                        >
                            <Ionicons
                                name="time-outline"
                                size={18}
                                color={theme.colors.primaryText}
                            />
                        </View>
                        <Text
                            style={[
                                styles.rowLabel,
                                { color: theme.colors.text, fontFamily: theme.fonts.medium },
                            ]}
                        >
                            Edit time
                        </Text>
                        <Text
                            style={[
                                styles.rowValue,
                                {
                                    color: theme.colors.textSecondary,
                                    fontFamily: theme.fonts.medium,
                                    fontVariant: ["tabular-nums"],
                                },
                            ]}
                            numberOfLines={1}
                        >
                            {primaryTimeLabel}
                        </Text>
                        <Ionicons
                            name="chevron-forward"
                            size={16}
                            color={theme.colors.textSecondary}
                        />
                    </Pressable>

                    <Pressable
                        onPress={() => onEditField("variation")}
                        style={({ pressed }) => [
                            styles.settingsRow,
                            { opacity: pressed ? 0.7 : 1 },
                        ]}
                    >
                        <View
                            style={[
                                styles.iconTile,
                                { backgroundColor: theme.colors.primarySoft },
                            ]}
                        >
                            <Ionicons
                                name="options-outline"
                                size={18}
                                color={theme.colors.primaryText}
                            />
                        </View>
                        <Text
                            style={[
                                styles.rowLabel,
                                { color: theme.colors.text, fontFamily: theme.fonts.medium },
                            ]}
                        >
                            Edit day differences
                        </Text>
                        <Ionicons
                            name="chevron-forward"
                            size={16}
                            color={theme.colors.textSecondary}
                        />
                    </Pressable>
                </View>
            </ScrollView>

            <SetupBottomBar
                onBack={onBack}
                onNext={handleConfirm}
                nextLabel="Looks right"
                nextIcon={<Ionicons name="checkmark" size={18} color={theme.colors.onPrimary} />}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    scrollContent: { paddingHorizontal: 22, paddingTop: 12, paddingBottom: 24, gap: 14 },
    recapCard: {
        borderRadius: 24,
        borderWidth: 1.5,
        borderBottomWidth: 4,
        overflow: "hidden",
    },
    recapGradient: {
        padding: 20,
        gap: 14,
    },
    recapHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
        flexWrap: "wrap",
    },
    recapTitle: { fontSize: 20 },
    speechBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 999,
    },
    metaGrid: {
        flexDirection: "row",
        gap: 10,
    },
    metaTile: {
        flex: 1,
        borderRadius: 18,
        borderWidth: 1.5,
        padding: 12,
        gap: 6,
    },
    metaTileTop: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    metaIconBadge: {
        width: 24,
        height: 24,
        borderRadius: 8,
        alignItems: "center",
        justifyContent: "center",
    },
    metaTileLabel: {
        fontSize: 12,
    },
    metaTileValue: {
        fontSize: 14,
        lineHeight: 19,
    },
    uncertainBox: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        padding: 10,
        borderRadius: themeTokens.borderRadius.md,
        borderLeftWidth: 3,
    },
    groupedCard: {
        borderRadius: 24,
        borderWidth: 1.5,
        borderBottomWidth: 4,
        overflow: "hidden",
    },
    settingsRow: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 18,
        paddingVertical: 14,
        gap: 12,
    },
    iconTile: {
        width: 36,
        height: 36,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
    },
    rowLabel: {
        flex: 1,
        fontSize: 14,
    },
    rowValue: {
        fontSize: 13,
        maxWidth: 150,
    },
});
