import React, { useEffect, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
    useAnimatedStyle,
    useSharedValue,
    withSpring,
} from "react-native-reanimated";
import { useTheme } from "../../context/ThemeContext";
import { themeTokens } from "../../constants/themeTokens";
import * as Haptics from "../../utils/haptics";
import {
    DraftActivity,
    minutesToTime12h,
    timeStrToMinutes,
} from "../../utils/setupDraft";
import { formatDuration } from "../../utils/timeMath";
import { TimePicker } from "../ui/TimePicker";
import { SetupBottomBar } from "./SetupBottomBar";
import { SetupStepHeader } from "./SetupStepHeader";
import { getSetupCardShadow, getSetupTaskAccent } from "./setupStyles";
import { G2View } from "../ui/G2View";
import { getRoutineIcon } from "../../utils/utils";
import { hexToRgba } from "../../utils/color";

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
    const [toggleWidth, setToggleWidth] = useState(0);
    const slideProgress = useSharedValue(0);

    useEffect(() => {
        slideProgress.value = withSpring(activeTab === "start" ? 0 : 1, {
            damping: 22,
            stiffness: 260,
            mass: 0.7,
        });
    }, [activeTab, slideProgress]);

    const pillWidth = toggleWidth > 8 ? (toggleWidth - 8) / 2 : 0;

    const slidingPillStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: slideProgress.value * pillWidth }],
    }));

    const primarySlot = activity.slots[0];
    const startMin = primarySlot?.start ?? 9 * 60;
    const durationMin = primarySlot?.duration ?? 60;
    const endMin = (startMin + durationMin) % 1440;
    const crossesMidnight = startMin + durationMin > 1440;

    const updateTime = (nextStart: number, nextDuration: number): DraftActivity => {
        const clampedDur = Math.max(5, Math.min(23 * 60 + 45, nextDuration));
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

    const taskAccent = getSetupTaskAccent(theme, activity.imageKey, activity.title);
    const actColor = taskAccent.text;
    const actSoftBg = taskAccent.soft;
    const actIcon = getRoutineIcon(activity.imageKey || "time-outline");
    const cardElevation = getSetupCardShadow(theme.isDarkMode, theme.colors.shadow, "md");

    return (
        <View style={styles.container}>
            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                <SetupStepHeader
                    eyebrow={`${activity.title} · ${activityIndex + 1} of ${totalActivities}`}
                    title={`When do you usually do ${activity.title} on those days?`}
                    subtitle={(() => {
                        const tod =
                            startMin < 12 * 60
                                ? "Morning block"
                                : startMin < 17 * 60
                                ? "Afternoon block"
                                : startMin < 21 * 60
                                ? "Evening block"
                                : "Late night";
                        return `${tod} · ${formatDuration(durationMin)}${crossesMidnight ? " · ends next day" : ""}`;
                    })()}
                    icon={actIcon}
                    accentColor={actColor}
                    accentSoftColor={actSoftBg}
                    gradientHero={true}
                    onSkip={() => {
                        Haptics.softAsync();
                        onSkipAll();
                    }}
                    skipLabel="Skip All"
                />

                {/* Visual Time Range Hero Card */}
                <G2View
                    style={[
                        styles.heroCard,
                        { backgroundColor: theme.colors.surface },
                        cardElevation,
                    ]}
                >
                    <LinearGradient
                        colors={[actSoftBg, theme.colors.surface]}
                        locations={[0, 1]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.heroGradient}
                    >
                        <View style={styles.heroTopRow}>
                            <View style={styles.heroEndpoint}>
                                <Text
                                    style={[
                                        styles.heroLabel,
                                        { color: actColor, fontFamily: theme.fonts.bold },
                                    ]}
                                >
                                    Starts
                                </Text>
                                <Text
                                    numberOfLines={1}
                                    adjustsFontSizeToFit
                                    minimumFontScale={0.75}
                                    style={[
                                        styles.heroTime,
                                        { color: theme.colors.text, fontFamily: theme.fonts.bold },
                                    ]}
                                >
                                    {minutesToTime12h(startMin)}
                                </Text>
                            </View>

                            <View style={styles.heroConnector}>
                                <View style={[styles.heroLine, { backgroundColor: hexToRgba(actColor, 0.3) }]} />
                                <View
                                    style={[
                                        styles.durationPill,
                                        {
                                            backgroundColor: theme.colors.surface,
                                        },
                                        getSetupCardShadow(theme.isDarkMode, actColor, "sm"),
                                    ]}
                                >
                                    <Text
                                        style={[
                                            styles.durationPillText,
                                            { color: actColor, fontFamily: theme.fonts.bold },
                                        ]}
                                    >
                                        {formatDuration(durationMin)}
                                    </Text>
                                </View>
                                <View style={[styles.heroLine, { backgroundColor: hexToRgba(actColor, 0.3) }]} />
                                <Ionicons name="caret-forward" size={11} color={actColor} />
                            </View>

                            <View style={[styles.heroEndpoint, { alignItems: "flex-end" }]}>
                                <Text
                                    style={[
                                        styles.heroLabel,
                                        { color: theme.colors.textSecondary, fontFamily: theme.fonts.bold },
                                    ]}
                                >
                                    Ends{crossesMidnight ? " (+1d)" : ""}
                                </Text>
                                <Text
                                    numberOfLines={1}
                                    adjustsFontSizeToFit
                                    minimumFontScale={0.75}
                                    style={[
                                        styles.heroTime,
                                        { color: theme.colors.text, fontFamily: theme.fonts.bold },
                                    ]}
                                >
                                    {minutesToTime12h(endMin)}
                                </Text>
                            </View>
                        </View>

                        {/* 24-hour visual day-span bar */}
                        <View style={styles.dayBarWrap}>
                            <View style={[styles.dayBarTrack, { backgroundColor: theme.colors.surfaceMuted }]}>
                                <View
                                    style={[
                                        styles.dayBarFill,
                                        {
                                            backgroundColor: actColor,
                                            left: `${(startMin / 1440) * 100}%`,
                                            width: `${Math.min(
                                                100 - (startMin / 1440) * 100,
                                                Math.max(4, (durationMin / 1440) * 100)
                                            )}%`,
                                        },
                                    ]}
                                />
                            </View>
                            <View style={styles.dayBarTicks}>
                                {["12a", "6a", "12p", "6p", "12a"].map((t, i) => (
                                    <Text
                                        key={i}
                                        style={[
                                            styles.dayBarTickText,
                                            { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium },
                                        ]}
                                    >
                                        {t}
                                    </Text>
                                ))}
                            </View>
                        </View>
                    </LinearGradient>
                </G2View>

                <G2View
                    style={[
                        styles.sectionCard,
                        {
                            backgroundColor: theme.colors.surface,
                        },
                        cardElevation,
                    ]}
                >
                    <View
                        style={[styles.timeToggleRow, { backgroundColor: theme.colors.surfaceMuted }]}
                        onLayout={(e) => setToggleWidth(e.nativeEvent.layout.width)}
                    >
                        {pillWidth > 0 && (
                            <Animated.View
                                pointerEvents="none"
                                style={[
                                    styles.slidingPill,
                                    {
                                        width: pillWidth,
                                        backgroundColor: taskAccent.fill,
                                    },
                                    slidingPillStyle,
                                ]}
                            />
                        )}
                        <Pressable
                            onPress={() => {
                                Haptics.selectionAsync();
                                setActiveTab("start");
                            }}
                            style={({ pressed }) => [
                                styles.timeTab,
                                pressed && { opacity: 0.85 },
                            ]}
                        >
                            <Text
                                style={[
                                    styles.timeTabLabel,
                                    {
                                        color:
                                            activeTab === "start"
                                                ? taskAccent.onFill
                                                : theme.colors.textSecondary,
                                        fontFamily: theme.fonts.bold,
                                    },
                                ]}
                            >
                                Starts
                            </Text>
                        </Pressable>

                        <Pressable
                            onPress={() => {
                                Haptics.selectionAsync();
                                setActiveTab("end");
                            }}
                            style={({ pressed }) => [
                                styles.timeTab,
                                pressed && { opacity: 0.85 },
                            ]}
                        >
                            <Text
                                style={[
                                    styles.timeTabLabel,
                                    {
                                        color:
                                            activeTab === "end"
                                                ? taskAccent.onFill
                                                : theme.colors.textSecondary,
                                        fontFamily: theme.fonts.bold,
                                    },
                                ]}
                            >
                                Ends{crossesMidnight ? " (next day)" : ""}
                            </Text>
                        </Pressable>
                    </View>

                    <G2View
                        style={[
                            styles.pickerWrap,
                            { backgroundColor: theme.colors.surfaceMuted },
                        ]}
                    >
                        <TimePicker
                            value={minutesToTime12h(activeTab === "start" ? startMin : endMin)}
                            onChange={activeTab === "start" ? handleStartChange : handleEndChange}
                            showQuickChips={false}
                            showPreviewBadge={false}
                        />
                    </G2View>

                    {/* 1-tap quick duration chips */}
                    <View style={styles.durChipsRow}>
                        {[
                            { mins: 15, label: "15m" },
                            { mins: 30, label: "30m" },
                            { mins: 45, label: "45m" },
                            { mins: 60, label: "1h" },
                            { mins: 90, label: "1.5h" },
                            { mins: 120, label: "2h" },
                        ].map((chip) => {
                            const active = durationMin === chip.mins;
                            return (
                                <Pressable
                                    key={chip.mins}
                                    onPress={() => {
                                        Haptics.selectionAsync();
                                        updateTime(startMin, chip.mins);
                                    }}
                                    style={({ pressed }) => [
                                        styles.durChip,
                                        {
                                            backgroundColor: active
                                                ? actSoftBg
                                                : theme.colors.surfaceMuted,
                                            transform: pressed ? [{ scale: 0.94 }] : [],
                                        },
                                    ]}
                                >
                                    <Text
                                        style={[
                                            styles.durChipText,
                                            {
                                                color: active
                                                    ? actColor
                                                    : theme.colors.textSecondary,
                                                fontFamily: active
                                                    ? theme.fonts.bold
                                                    : theme.fonts.medium,
                                            },
                                        ]}
                                    >
                                        {chip.label}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>
                </G2View>
            </ScrollView>

            <SetupBottomBar
                onBack={onBack}
                onNext={() => {
                    const confirmed = updateTime(startMin, durationMin);
                    onContinue(confirmed);
                }}
                nextLabel="Looks good"
                accentColor={taskAccent.fill}
                accentTextColor={taskAccent.onFill}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    scrollContent: { paddingHorizontal: 22, paddingTop: 12, paddingBottom: 24, gap: 14 },
    heroCard: {
        borderRadius: 24,
        borderCurve: "continuous",
    },
    heroGradient: {
        paddingHorizontal: 18,
        paddingVertical: 18,
        gap: 14,
        borderRadius: 24,
        borderCurve: "continuous",
        overflow: "hidden",
    },
    heroTopRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 6,
    },
    dayBarWrap: {
        gap: 5,
    },
    dayBarTrack: {
        height: 8,
        borderRadius: 999,
        overflow: "hidden",
        position: "relative",
    },
    dayBarFill: {
        position: "absolute",
        top: 0,
        bottom: 0,
        borderRadius: 999,
    },
    dayBarTicks: {
        flexDirection: "row",
        justifyContent: "space-between",
    },
    dayBarTickText: {
        fontSize: 10,
        opacity: 0.75,
    },
    heroEndpoint: {
        flex: 1,
        gap: 4,
    },
    heroLabel: {
        fontSize: 12,
    },
    heroTime: {
        fontSize: 17,
        fontVariant: ["tabular-nums"],
    },
    heroConnector: {
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
        flexShrink: 0,
    },
    heroLine: {
        width: 6,
        height: 1.5,
    },
    durationPill: {
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 999,
    },
    durationPillText: {
        fontSize: 12,
    },
    sectionCard: {
        borderRadius: 24,
        borderCurve: "continuous",
        padding: 18,
        gap: 14,
    },
    timeToggleRow: {
        position: "relative",
        flexDirection: "row",
        alignItems: "center",
        padding: 4,
        borderRadius: 999,
    },
    slidingPill: {
        position: "absolute",
        top: 4,
        bottom: 4,
        left: 4,
        borderRadius: 999,
    },
    timeTab: {
        flex: 1,
        height: 40,
        borderRadius: 999,
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1,
    },
    timeTabLabel: { fontSize: 13 },
    pickerWrap: { alignItems: "center", borderRadius: themeTokens.borderRadius.lg, borderCurve: "continuous", paddingVertical: 10 },
    durChipsRow: {
        flexDirection: "row",
        gap: 6,
    },
    durChip: {
        flex: 1,
        height: 36,
        borderRadius: 999,
        alignItems: "center",
        justifyContent: "center",
    },
    durChipText: {
        fontSize: 12,
        fontVariant: ["tabular-nums"],
    },
});
