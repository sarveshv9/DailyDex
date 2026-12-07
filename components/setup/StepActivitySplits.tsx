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
import { InteractiveTimeCard } from "../SetupTimeSteps";
import { ModalSheet } from "../ui/ModalSheet";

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

    const handleSaveSheet = () => {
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
                    Any breaks or a second session?
                </Text>
                <Text
                    style={[
                        styles.subtitle,
                        { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular },
                    ]}
                >
                    Optional—like a lunch break inside {activity.title} or an evening session.
                </Text>
            </View>

            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                <Pressable
                    onPress={() => {
                        Haptics.selectionAsync();
                        setPickStart(13 * 60);
                        setPickDur(60);
                        setSheetKind("break");
                    }}
                    style={[
                        styles.actionCard,
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.border,
                        },
                    ]}
                >
                    <View style={[styles.iconWrap, { backgroundColor: theme.colors.primarySoft }]}>
                        <Ionicons name="cafe-outline" size={20} color={theme.colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.cardTitle, { color: theme.colors.text, fontFamily: theme.fonts.bold }]}>
                            Add a break inside it
                        </Text>
                        <Text style={[styles.cardDesc, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
                            e.g. Lunch 1:00 PM to 2:00 PM
                        </Text>
                    </View>
                    <Ionicons name="add" size={20} color={theme.colors.primary} />
                </Pressable>

                <Pressable
                    onPress={() => {
                        Haptics.selectionAsync();
                        setPickStart(19 * 60);
                        setPickDur(60);
                        setSheetKind("second");
                    }}
                    style={[
                        styles.actionCard,
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.border,
                        },
                    ]}
                >
                    <View style={[styles.iconWrap, { backgroundColor: theme.colors.primarySoft }]}>
                        <Ionicons name="repeat-outline" size={20} color={theme.colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.cardTitle, { color: theme.colors.text, fontFamily: theme.fonts.bold }]}>
                            I do it twice a day
                        </Text>
                        <Text style={[styles.cardDesc, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
                            Add a second session on the same days
                        </Text>
                    </View>
                    <Ionicons name="add" size={20} color={theme.colors.primary} />
                </Pressable>

                {existingBreaks.map((brk) => (
                    <View
                        key={brk.id}
                        style={[
                            styles.addedItem,
                            { backgroundColor: theme.colors.surfaceMuted, borderColor: theme.colors.border },
                        ]}
                    >
                        <Text style={{ color: theme.colors.text, fontFamily: theme.fonts.medium, fontSize: 13 }}>
                            Break: {minutesToTime12h(brk.start)} ({brk.duration}m)
                        </Text>
                    </View>
                ))}

                {activity.slots.slice(1).map((s) => (
                    <View
                        key={s.id}
                        style={[
                            styles.addedItem,
                            { backgroundColor: theme.colors.surfaceMuted, borderColor: theme.colors.border },
                        ]}
                    >
                        <Text style={{ color: theme.colors.text, fontFamily: theme.fonts.medium, fontSize: 13 }}>
                            Second session: {minutesToTime12h(s.start)} ({s.duration}m)
                        </Text>
                    </View>
                ))}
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
                    onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        onContinue();
                    }}
                >
                    <Text style={[styles.nextBtnText, { color: theme.colors.onPrimary, fontFamily: theme.fonts.bold }]}>
                        {hasSplits ? "Continue" : "No, that's it"}
                    </Text>
                    <Ionicons name="arrow-forward" size={18} color={theme.colors.onPrimary} />
                </Pressable>
            </View>

            <ModalSheet
                visible={sheetKind !== null}
                onClose={() => setSheetKind(null)}
                title={sheetKind === "break" ? "Add Break" : "Second Session"}
                subtitle={`${minutesToTime12h(pickStart)} · ${pickDur}m`}
            >
                <View style={{ gap: 14, paddingBottom: 8 }}>
                    <View style={{ alignItems: "center", backgroundColor: theme.colors.surfaceMuted, borderRadius: 14, paddingVertical: 8 }}>
                        <InteractiveTimeCard
                            time={minutesToTime12h(pickStart)}
                            onChange={(val: string) => setPickStart(timeStrToMinutes(val))}
                            isSleepStep={false}
                            isEmbedded={true}
                        />
                    </View>
                    <View style={{ flexDirection: "row", gap: 8 }}>
                        {[30, 45, 60, 90].map((m) => (
                            <Pressable
                                key={m}
                                onPress={() => setPickDur(m)}
                                style={{
                                    flex: 1,
                                    height: 38,
                                    borderRadius: 19,
                                    borderWidth: 1,
                                    alignItems: "center",
                                    justifyContent: "center",
                                    backgroundColor:
                                        pickDur === m ? theme.colors.primarySoft : theme.colors.surfaceMuted,
                                    borderColor:
                                        pickDur === m ? theme.colors.primary : theme.colors.border,
                                }}
                            >
                                <Text
                                    style={{
                                        color: pickDur === m ? theme.colors.primaryText : theme.colors.textSecondary,
                                        fontFamily: theme.fonts.bold,
                                        fontSize: 12.5,
                                    }}
                                >
                                    {m}m
                                </Text>
                            </Pressable>
                        ))}
                    </View>
                    <Pressable
                        onPress={handleSaveSheet}
                        style={{
                            height: 48,
                            borderRadius: themeTokens.borderRadius.md,
                            backgroundColor: theme.colors.primary,
                            alignItems: "center",
                            justifyContent: "center",
                        }}
                    >
                        <Text style={{ color: theme.colors.onPrimary, fontFamily: theme.fonts.bold, fontSize: 15 }}>
                            Save
                        </Text>
                    </Pressable>
                </View>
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
    scrollContent: { paddingHorizontal: 22, paddingTop: 10, paddingBottom: 24, gap: 12 },
    actionCard: {
        flexDirection: "row",
        alignItems: "center",
        padding: 16,
        borderRadius: themeTokens.borderRadius.xl,
        borderWidth: 1.5,
        gap: 12,
    },
    iconWrap: {
        width: 40,
        height: 40,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
    },
    cardTitle: { fontSize: 15.5 },
    cardDesc: { fontSize: 12.5, marginTop: 2 },
    addedItem: {
        padding: 12,
        borderRadius: themeTokens.borderRadius.md,
        borderWidth: 1,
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
