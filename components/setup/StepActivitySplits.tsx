import React, { useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../../context/ThemeContext";
import { themeTokens } from "../../constants/themeTokens";
import * as Haptics from "../../utils/haptics";
import {
    DraftActivity,
    minutesToTime12h,
    timeStrToMinutes,
} from "../../utils/setupDraft";
import { TimePicker } from "../ui/TimePicker";
import { ModalSheet } from "../ui/ModalSheet";
import { Button } from "../ui/Button";
import { SetupBottomBar } from "./SetupBottomBar";
import { SetupStepHeader } from "./SetupStepHeader";
import { G2View } from "../ui/G2View";

interface StepActivitySplitsProps {
    activity: DraftActivity;
    activityIndex: number;
    totalActivities: number;
    onUpdateActivity: (updated: DraftActivity) => void;
    onContinue: () => void;
    onBack: () => void;
    onSkipAll: () => void;
}

export function StepActivitySplits({
    activity,
    activityIndex,
    totalActivities,
    onUpdateActivity,
    onContinue,
    onBack,
    onSkipAll,
}: StepActivitySplitsProps) {
    const { theme } = useTheme();
    const [sheetKind, setSheetKind] = useState<"break" | "second" | null>(null);
    const [pickStart, setPickStart] = useState(13 * 60);
    const [pickDur, setPickDur] = useState(60);

    const existingBreaks = activity.slots[0]?.breaks ?? [];
    const hasSecondSession = activity.slots.length > 1;
    const primarySlot = activity.slots[0];
    const startMin = primarySlot?.start ?? 9 * 60;
    const durationMin = primarySlot?.duration ?? 60;
    const endMin = (startMin + durationMin) % 1440;

    const breakValidationError = (() => {
        if (sheetKind !== "break") return null;
        const relStart = (pickStart - startMin + 1440) % 1440;
        if (relStart >= durationMin) {
            return `Pick a break time inside ${minutesToTime12h(startMin)} – ${minutesToTime12h(endMin)}.`;
        }
        if (relStart === 0 && pickDur >= durationMin) {
            return "Break must be shorter than the session itself.";
        }
        return null;
    })();

    const handleSaveSheet = () => {
        if (breakValidationError) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            return;
        }
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        if (sheetKind === "break") {
            const nextBreaks = [
                ...existingBreaks,
                {
                    id: `brk-${Date.now()}`,
                    start: pickStart,
                    duration: pickDur,
                },
            ];
            onUpdateActivity({
                ...activity,
                slots: activity.slots.map((s, idx) =>
                    idx === 0 ? { ...s, breaks: nextBreaks } : s
                ),
            });
        } else if (sheetKind === "second") {
            const baseDays = activity.slots[0]?.days ?? [1, 2, 3, 4, 5];
            onUpdateActivity({
                ...activity,
                slots: [
                    ...activity.slots,
                    {
                        id: `slot-2nd-${Date.now()}`,
                        days: [...baseDays],
                        start: pickStart,
                        duration: pickDur,
                        repeat: activity.slots[0]?.repeat ?? { everyNWeeks: 1 },
                    },
                ],
            });
        }
        setSheetKind(null);
    };

    const hasSplits = existingBreaks.length > 0 || hasSecondSession;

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
                    title="Any breaks or a second session?"
                    subtitle={`Optional, like a lunch break inside ${activity.title} or an evening session.`}
                    icon="cut-outline"
                    gradientHero={true}
                    onSkip={() => {
                        Haptics.softAsync();
                        onSkipAll();
                    }}
                    skipLabel="Skip All"
                />

                {/* Visual Session Block Bar Card */}
                <G2View
                    style={[
                        styles.blockCard,
                        { borderColor: theme.colors.divider },
                        cardElevation,
                    ]}
                >
                    <LinearGradient
                        colors={theme.gradients.hero}
                        locations={theme.gradients.heroLocations}
                        start={theme.gradients.direction.start}
                        end={theme.gradients.direction.end}
                        style={styles.blockGradient}
                    >
                        <Text
                            style={[
                                styles.blockEyebrow,
                                { color: theme.colors.primaryText, fontFamily: theme.fonts.bold },
                            ]}
                        >
                            Session flow
                        </Text>

                        <G2View
                            style={[
                                styles.blockBar,
                                { backgroundColor: theme.colors.surface },
                            ]}
                        >
                            <Text
                                style={[
                                    styles.blockTime,
                                    { color: theme.colors.text, fontFamily: theme.fonts.bold },
                                ]}
                            >
                                {minutesToTime12h(startMin)}
                            </Text>

                            <View style={styles.blockMiddle}>
                                <View style={[styles.blockLine, { backgroundColor: theme.colors.border }]} />
                                {!hasSplits ? (
                                    <View
                                        style={[
                                            styles.blockBadge,
                                            { backgroundColor: theme.colors.surfaceMuted },
                                        ]}
                                    >
                                        <Text
                                            style={[
                                                styles.blockBadgeText,
                                                { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium },
                                            ]}
                                        >
                                            Continuous
                                        </Text>
                                    </View>
                                ) : (
                                    <View style={styles.badgesWrap}>
                                        {existingBreaks.map((brk) => (
                                            <View
                                                key={brk.id}
                                                style={[
                                                    styles.blockBadge,
                                                    { backgroundColor: theme.colors.primarySoft },
                                                ]}
                                            >
                                                <Ionicons name="cafe-outline" size={11} color={theme.colors.primaryText} />
                                                <Text
                                                    style={[
                                                        styles.blockBadgeText,
                                                        { color: theme.colors.primaryText, fontFamily: theme.fonts.bold },
                                                    ]}
                                                >
                                                    {minutesToTime12h(brk.start)} · {brk.duration}m
                                                </Text>
                                            </View>
                                        ))}
                                        {activity.slots.slice(1).map((s) => (
                                            <View
                                                key={s.id}
                                                style={[
                                                    styles.blockBadge,
                                                    { backgroundColor: theme.colors.primarySoft },
                                                ]}
                                            >
                                                <Ionicons name="repeat-outline" size={11} color={theme.colors.primaryText} />
                                                <Text
                                                    style={[
                                                        styles.blockBadgeText,
                                                        { color: theme.colors.primaryText, fontFamily: theme.fonts.bold },
                                                    ]}
                                                >
                                                    +2nd {minutesToTime12h(s.start)}
                                                </Text>
                                            </View>
                                        ))}
                                    </View>
                                )}
                                <View style={[styles.blockLine, { backgroundColor: theme.colors.border }]} />
                                <Ionicons name="caret-forward" size={10} color={theme.colors.primaryText} />
                            </View>

                            <Text
                                style={[
                                    styles.blockTime,
                                    { color: theme.colors.text, fontFamily: theme.fonts.bold },
                                ]}
                            >
                                {minutesToTime12h(endMin)}
                            </Text>
                        </G2View>
                    </LinearGradient>
                </G2View>

                {/* 2-Column Side-by-Side Bento Grid */}
                <View style={styles.bentoGrid}>
                    <Pressable
                        onPress={() => {
                            Haptics.selectionAsync();
                            setPickStart(13 * 60);
                            setPickDur(60);
                            setSheetKind("break");
                        }}
                        style={({ pressed }) => [
                            styles.bentoCard,
                            {
                                backgroundColor:
                                    existingBreaks.length > 0
                                        ? theme.colors.primarySoft
                                        : theme.colors.surface,
                                borderColor:
                                    existingBreaks.length > 0
                                        ? theme.colors.primary
                                        : theme.colors.divider,
                            },
                            cardElevation,
                            pressed && { transform: [{ translateY: 2 }] },
                        ]}
                        accessibilityRole="button"
                    >
                        <View style={styles.bentoTop}>
                            <G2View
                                style={[
                                    styles.iconWrap,
                                    {
                                        backgroundColor:
                                            existingBreaks.length > 0
                                                ? theme.colors.primary
                                                : theme.colors.primarySoft,
                                    },
                                ]}
                            >
                                <Ionicons
                                    name="cafe-outline"
                                    size={20}
                                    color={
                                        existingBreaks.length > 0
                                            ? theme.colors.onPrimary
                                            : theme.colors.primaryText
                                    }
                                />
                            </G2View>
                            <View
                                style={[
                                    styles.addBadge,
                                    {
                                        backgroundColor:
                                            existingBreaks.length > 0
                                                ? theme.colors.primary
                                                : theme.colors.primarySoft,
                                    },
                                ]}
                            >
                                <Ionicons
                                    name={existingBreaks.length > 0 ? "checkmark" : "add"}
                                    size={16}
                                    color={
                                        existingBreaks.length > 0
                                            ? theme.colors.onPrimary
                                            : theme.colors.primaryText
                                    }
                                />
                            </View>
                        </View>
                        <View style={styles.bentoText}>
                            <Text style={[styles.cardTitle, { color: theme.colors.text, fontFamily: theme.fonts.bold }]}>
                                Add a break
                            </Text>
                            <Text style={[styles.cardDesc, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
                                e.g. Lunch 1:00 – 2:00 PM
                            </Text>
                        </View>
                    </Pressable>

                    <Pressable
                        onPress={() => {
                            Haptics.selectionAsync();
                            setPickStart(19 * 60);
                            setPickDur(60);
                            setSheetKind("second");
                        }}
                        style={({ pressed }) => [
                            styles.bentoCard,
                            {
                                backgroundColor: hasSecondSession
                                    ? theme.colors.primarySoft
                                    : theme.colors.surface,
                                borderColor: hasSecondSession
                                    ? theme.colors.primary
                                    : theme.colors.divider,
                            },
                            cardElevation,
                            pressed && { transform: [{ translateY: 2 }] },
                        ]}
                        accessibilityRole="button"
                    >
                        <View style={styles.bentoTop}>
                            <G2View
                                style={[
                                    styles.iconWrap,
                                    {
                                        backgroundColor: hasSecondSession
                                            ? theme.colors.primary
                                            : theme.colors.primarySoft,
                                    },
                                ]}
                            >
                                <Ionicons
                                    name="repeat-outline"
                                    size={20}
                                    color={
                                        hasSecondSession
                                            ? theme.colors.onPrimary
                                            : theme.colors.primaryText
                                    }
                                />
                            </G2View>
                            <View
                                style={[
                                    styles.addBadge,
                                    {
                                        backgroundColor: hasSecondSession
                                            ? theme.colors.primary
                                            : theme.colors.primarySoft,
                                    },
                                ]}
                            >
                                <Ionicons
                                    name={hasSecondSession ? "checkmark" : "add"}
                                    size={16}
                                    color={
                                        hasSecondSession
                                            ? theme.colors.onPrimary
                                            : theme.colors.primaryText
                                    }
                                />
                            </View>
                        </View>
                        <View style={styles.bentoText}>
                            <Text style={[styles.cardTitle, { color: theme.colors.text, fontFamily: theme.fonts.bold }]}>
                                Split into 2 sessions
                            </Text>
                            <Text style={[styles.cardDesc, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
                                Add a second session on the same days
                            </Text>
                        </View>
                    </Pressable>
                </View>
            </ScrollView>

            <SetupBottomBar
                onBack={onBack}
                onNext={onContinue}
                nextLabel={hasSplits ? "Continue" : "No, that's it"}
            />

            <ModalSheet
                visible={sheetKind !== null}
                onClose={() => setSheetKind(null)}
                title={sheetKind === "break" ? "Add Break" : "Second Session"}
                subtitle={`${minutesToTime12h(pickStart)} · ${pickDur}m`}
            >
                <View style={{ gap: 14, paddingBottom: 8 }}>
                    <G2View style={{ alignItems: "center", backgroundColor: theme.colors.surfaceMuted, borderRadius: 14, borderCurve: "continuous", paddingVertical: 8 }}>
                        <TimePicker
                            value={minutesToTime12h(pickStart)}
                            onChange={(val: string) => setPickStart(timeStrToMinutes(val))}
                            showQuickChips={false}
                            showPreviewBadge={false}
                        />
                    </G2View>
                    <View style={{ flexDirection: "row", gap: 8 }}>
                        {[30, 45, 60, 90].map((m) => (
                            <Pressable
                                key={m}
                                onPress={() => {
                                    Haptics.selectionAsync();
                                    setPickDur(m);
                                }}
                                style={({ pressed }) => [
                                    styles.durationPill,
                                    {
                                        backgroundColor:
                                            pickDur === m ? theme.colors.primarySoft : theme.colors.surface,
                                        borderColor:
                                            pickDur === m ? theme.colors.primary : theme.colors.divider,
                                    },
                                    pressed && { transform: [{ translateY: 1 }] },
                                ]}
                            >
                                <Text
                                    style={{
                                        color: pickDur === m ? theme.colors.primaryText : theme.colors.textSecondary,
                                        fontFamily: theme.fonts.bold,
                                        fontSize: 12,
                                    }}
                                >
                                    {m}m
                                </Text>
                            </Pressable>
                        ))}
                    </View>
                    {breakValidationError && (
                        <Text
                            style={{
                                color: theme.colors.dangerText,
                                fontFamily: theme.fonts.medium,
                                fontSize: 12.5,
                                textAlign: "center",
                            }}
                        >
                            {breakValidationError}
                        </Text>
                    )}
                    <Button
                        title="Save"
                        variant="primary"
                        size="lg"
                        fullWidth
                        disabled={Boolean(breakValidationError)}
                        onPress={handleSaveSheet}
                    />
                </View>
            </ModalSheet>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    scrollContent: { paddingHorizontal: 22, paddingTop: 12, paddingBottom: 24, gap: 14 },
    blockCard: {
        borderRadius: 24,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderBottomWidth: 4,
        overflow: "hidden",
    },
    blockGradient: {
        padding: 18,
        gap: 10,
    },
    blockEyebrow: {
        fontSize: 13,
    },
    blockBar: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderRadius: 16,
        borderCurve: "continuous",
        gap: 8,
    },
    blockTime: {
        fontSize: 13,
        fontVariant: ["tabular-nums"],
    },
    blockMiddle: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 4,
    },
    blockLine: {
        flex: 1,
        height: 1.5,
        minWidth: 6,
    },
    badgesWrap: {
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "center",
        gap: 4,
    },
    blockBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 999,
    },
    blockBadgeText: {
        fontSize: 11,
    },
    bentoGrid: {
        flexDirection: "row",
        gap: 12,
    },
    bentoCard: {
        flex: 1,
        minHeight: 144,
        borderRadius: 22,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderBottomWidth: 4,
        padding: 16,
        justifyContent: "space-between",
        gap: 14,
    },
    bentoTop: {
        flexDirection: "row",
        alignItems: "flex-start",
        justifyContent: "space-between",
    },
    iconWrap: {
        width: 40,
        height: 40,
        borderRadius: 12,
        borderCurve: "continuous",
        alignItems: "center",
        justifyContent: "center",
    },
    addBadge: {
        width: 28,
        height: 28,
        borderRadius: 999,
        alignItems: "center",
        justifyContent: "center",
    },
    bentoText: {
        gap: 4,
    },
    cardTitle: { fontSize: 15, lineHeight: 20 },
    cardDesc: { fontSize: 12, lineHeight: 16 },
    durationPill: {
        flex: 1,
        height: 40,
        borderRadius: themeTokens.borderRadius.full,
        borderWidth: 1.5,
        borderBottomWidth: 3,
        alignItems: "center",
        justifyContent: "center",
    },
});
