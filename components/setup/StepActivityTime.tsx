import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { themeTokens } from "../../constants/themeTokens";
import * as Haptics from "../../utils/haptics";
import {
    DraftActivity,
    minutesToTime12h,
    timeStrToMinutes,
} from "../../utils/setupDraft";
import { formatDuration } from "../../utils/timeMath";
import { InteractiveTimeCard } from "../SetupTimeSteps";

interface StepActivityTimeProps {
    activity: DraftActivity;
    activityIndex: number;
    totalActivities: number;
    onUpdateActivity: (updated: DraftActivity) => void;
    onContinue: (updated: DraftActivity) => void;
    onBack: () => void;
    onSkipAll: () => void;
}

export function StepActivityTime({
    activity,
    activityIndex,
    totalActivities,
    onUpdateActivity,
    onContinue,
    onBack,
    onSkipAll,
}: StepActivityTimeProps) {
    const { theme } = useTheme();
    const [activeTab, setActiveTab] = useState<"start" | "end">("start");

    const primarySlot = activity.slots[0];
    const startMin = primarySlot?.start ?? 9 * 60;
    const durationMin = primarySlot?.duration ?? 60;
    const endMin = (startMin + durationMin) % 1440;
    const crossesMidnight = startMin + durationMin > 1440;

    const updateTime = (nextStart: number, nextDuration: number): DraftActivity => {
        const clampedDur = Math.max(15, Math.min(23 * 60 + 45, nextDuration));
        const updated: DraftActivity = {
            ...activity,
            slots: activity.slots.map((s, idx) =>
                idx === 0 ? { ...s, start: nextStart, duration: clampedDur } : s
            ),
            fieldStatus: {
                ...activity.fieldStatus,
                time: "user-confirmed",
            },
        };
        onUpdateActivity(updated);
        return updated;
    };

    const handleStartChange = (val: string) => {
        const nextStart = timeStrToMinutes(val);
        updateTime(nextStart, durationMin);
    };

    const handleEndChange = (val: string) => {
        const nextEnd = timeStrToMinutes(val);
        let diff = (nextEnd - startMin + 1440) % 1440;
        if (diff === 0) diff = 60; // avoid 0-duration
        updateTime(startMin, diff);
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
                    When do you usually do {activity.title} on those days?
                </Text>
                <Text
                    style={[
                        styles.subtitle,
                        { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular },
                    ]}
                >
                    {formatDuration(durationMin)}
                    {crossesMidnight ? " · ends next day" : ""}
                </Text>
            </View>

            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                <View style={styles.timeToggleRow}>
                    <Pressable
                        onPress={() => {
                            Haptics.selectionAsync();
                            setActiveTab("start");
                        }}
                        style={[
                            styles.timeTab,
                            {
                                backgroundColor:
                                    activeTab === "start"
                                        ? theme.colors.primarySoft
                                        : theme.colors.surfaceMuted,
                                borderColor:
                                    activeTab === "start"
                                        ? theme.colors.primary
                                        : theme.colors.border,
                            },
                        ]}
                    >
                        <Text
                            style={[
                                styles.timeTabLabel,
                                {
                                    color:
                                        activeTab === "start"
                                            ? theme.colors.primaryText
                                            : theme.colors.textSecondary,
                                    fontFamily: theme.fonts.medium,
                                },
                            ]}
                        >
                            Starts
                        </Text>
                        <Text
                            style={[
                                styles.timeTabVal,
                                {
                                    color:
                                        activeTab === "start"
                                            ? theme.colors.primaryText
                                            : theme.colors.text,
                                    fontFamily: theme.fonts.bold,
                                },
                            ]}
                        >
                            {minutesToTime12h(startMin)}
                        </Text>
                    </Pressable>

                    <Ionicons name="arrow-forward" size={16} color={theme.colors.textSecondary} />

                    <Pressable
                        onPress={() => {
                            Haptics.selectionAsync();
                            setActiveTab("end");
                        }}
                        style={[
                            styles.timeTab,
                            {
                                backgroundColor:
                                    activeTab === "end"
                                        ? theme.colors.primarySoft
                                        : theme.colors.surfaceMuted,
                                borderColor:
                                    activeTab === "end"
                                        ? theme.colors.primary
                                        : theme.colors.border,
                            },
                        ]}
                    >
                        <Text
                            style={[
                                styles.timeTabLabel,
                                {
                                    color:
                                        activeTab === "end"
                                            ? theme.colors.primaryText
                                            : theme.colors.textSecondary,
                                    fontFamily: theme.fonts.medium,
                                },
                            ]}
                        >
                            Ends{crossesMidnight ? " (next day)" : ""}
                        </Text>
                        <Text
                            style={[
                                styles.timeTabVal,
                                {
                                    color:
                                        activeTab === "end"
                                            ? theme.colors.primaryText
                                            : theme.colors.text,
                                    fontFamily: theme.fonts.bold,
                                },
                            ]}
                        >
                            {minutesToTime12h(endMin)}
                        </Text>
                    </Pressable>
                </View>

                <View
                    style={[
                        styles.pickerWrap,
                        { backgroundColor: theme.colors.surfaceMuted },
                    ]}
                >
                    <InteractiveTimeCard
                        time={minutesToTime12h(activeTab === "start" ? startMin : endMin)}
                        onChange={activeTab === "start" ? handleStartChange : handleEndChange}
                        isSleepStep={false}
                        isEmbedded={true}
                    />
                </View>
            </ScrollView>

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
                        { borderColor: theme.colors.border, backgroundColor: theme.colors.surface },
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
                        const confirmed = updateTime(startMin, durationMin);
                        onContinue(confirmed);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Looks good"
                >
                    <Text
                        style={[
                            styles.nextBtnText,
                            { color: theme.colors.onPrimary, fontFamily: theme.fonts.bold },
                        ]}
                    >
                        Looks good
                    </Text>
                    <Ionicons name="arrow-forward" size={18} color={theme.colors.onPrimary} />
                </Pressable>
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
    subtitle: { fontSize: 14 },
    scrollContent: { paddingHorizontal: 22, paddingTop: 10, paddingBottom: 24, gap: 14 },
    timeToggleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    timeTab: {
        flex: 1,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: themeTokens.borderRadius.md,
        borderWidth: 1.5,
    },
    timeTabLabel: { fontSize: 11 },
    timeTabVal: { fontSize: 16, marginTop: 2 },
    pickerWrap: { alignItems: "center", borderRadius: themeTokens.borderRadius.lg, paddingVertical: 10 },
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
