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
import { G2View } from "../ui/G2View";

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

    const cardElevation = Platform.select({
        ios: {
            shadowColor: themeTokens.colors.shadow,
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
                    title={`When do you usually do ${activity.title} on those days?`}
                    subtitle={`${formatDuration(durationMin)}${crossesMidnight ? " · ends next day" : ""}`}
                    icon="time-outline"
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
                        { borderColor: theme.colors.divider },
                        cardElevation,
                    ]}
                >
                    <LinearGradient
                        colors={theme.gradients.hero}
                        locations={theme.gradients.heroLocations}
                        start={theme.gradients.direction.start}
                        end={theme.gradients.direction.end}
                        style={styles.heroGradient}
                    >
                        <View style={styles.heroEndpoint}>
                            <Text
                                style={[
                                    styles.heroLabel,
                                    { color: theme.colors.primaryText, fontFamily: theme.fonts.bold },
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
                            <View style={[styles.heroLine, { backgroundColor: theme.colors.border }]} />
                            <View
                                style={[
                                    styles.durationPill,
                                    {
                                        backgroundColor: theme.colors.surface,
                                        borderColor: theme.colors.primary,
                                    },
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.durationPillText,
                                        { color: theme.colors.primaryText, fontFamily: theme.fonts.bold },
                                    ]}
                                >
                                    {formatDuration(durationMin)}
                                </Text>
                            </View>
                            <View style={[styles.heroLine, { backgroundColor: theme.colors.border }]} />
                            <Ionicons name="caret-forward" size={11} color={theme.colors.primaryText} />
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
                    </LinearGradient>
                </G2View>

                <G2View
                    style={[
                        styles.sectionCard,
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.divider,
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
                                        backgroundColor: theme.colors.primary,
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
                                                ? theme.colors.onPrimary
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
                                                ? theme.colors.onPrimary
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
                </G2View>
            </ScrollView>

            <SetupBottomBar
                onBack={onBack}
                onNext={() => {
                    const confirmed = updateTime(startMin, durationMin);
                    onContinue(confirmed);
                }}
                nextLabel="Looks good"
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
        borderWidth: 1.5,
        borderBottomWidth: 4,
        overflow: "hidden",
    },
    heroGradient: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 16,
        paddingVertical: 18,
        gap: 6,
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
        borderWidth: 1.5,
    },
    durationPillText: {
        fontSize: 12,
    },
    sectionCard: {
        borderRadius: 24,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderBottomWidth: 4,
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
});
