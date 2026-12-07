import React, { useState } from "react";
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
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { themeTokens } from "../../constants/themeTokens";
import * as Haptics from "../../utils/haptics";
import {
    ALL_DAYS,
    DayIndex,
    DayOverride,
    DayProfile,
    minutesToTime12h,
    timeStrToMinutes,
    upsertDayOverride,
    WEEKDAYS,
    WEEKENDS,
} from "../../utils/setupDraft";
import { InteractiveTimeCard } from "../SetupTimeSteps";

if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
    const isNewArch =
        Boolean((globalThis as any).nativeFabricUIManager) ||
        Boolean((globalThis as any).__turboModuleProxy);
    if (!isNewArch) {
        UIManager.setLayoutAnimationEnabledExperimental(true);
    }
}

const DAY_CHIPS: Array<{ day: DayIndex; label: string }> = [
    { day: 1, label: "Mon" },
    { day: 2, label: "Tue" },
    { day: 3, label: "Wed" },
    { day: 4, label: "Thu" },
    { day: 5, label: "Fri" },
    { day: 6, label: "Sat" },
    { day: 0, label: "Sun" },
];

interface StepDayVariationProps {
    dayProfile: DayProfile;
    onChangeDayProfile: (next: DayProfile) => void;
    onContinue: () => void;
    onBack: () => void;
    onSkipAll: () => void;
}

export function StepDayVariation({
    dayProfile,
    onChangeDayProfile,
    onContinue,
    onBack,
    onSkipAll,
}: StepDayVariationProps) {
    const { theme } = useTheme();
    const [mode, setMode] = useState<"ask" | "edit">(
        dayProfile.overrides.length > 0 ? "edit" : "ask"
    );

    const defaultWakePlus1 = (dayProfile.default.wake + 60) % 1440;
    const defaultSleepPlus1 = (dayProfile.default.sleep + 60) % 1440;

    const [editingDays, setEditingDays] = useState<DayIndex[]>([...WEEKENDS]);
    const [editingWake, setEditingWake] = useState<number>(defaultWakePlus1);
    const [editingSleep, setEditingSleep] = useState<number>(defaultSleepPlus1);
    const [activeTimeTab, setActiveTimeTab] = useState<"wake" | "sleep">("wake");
    const [movedNotice, setMovedNotice] = useState<string | null>(null);

    const startNewOverride = (presetDays: DayIndex[] = [...WEEKENDS]) => {
        Haptics.selectionAsync();
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setEditingDays(presetDays);
        setEditingWake(defaultWakePlus1);
        setEditingSleep(defaultSleepPlus1);
        setActiveTimeTab("wake");
        setMovedNotice(null);
        setMode("edit");
    };

    const toggleDay = (d: DayIndex) => {
        Haptics.selectionAsync();
        setEditingDays((prev) =>
            prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]
        );
    };

    const saveCurrentOverride = (andAddAnother: boolean) => {
        if (editingDays.length === 0) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        const override: DayOverride = {
            id: `ov-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            days: editingDays,
            wake: editingWake,
            sleep: editingSleep,
        };
        const { profile, movedDays } = upsertDayOverride(dayProfile, override);
        onChangeDayProfile(profile);

        if (movedDays.length > 0) {
            const names = DAY_CHIPS.filter((c) => movedDays.includes(c.day))
                .map((c) => c.label)
                .join(", ");
            setMovedNotice(`Moved ${names} to this schedule.`);
        } else {
            setMovedNotice(null);
        }

        if (andAddAnother) {
            const taken = new Set(profile.overrides.flatMap((o) => o.days));
            const remaining = ALL_DAYS.filter((d) => !taken.has(d));
            setEditingDays(remaining.slice(0, 1));
            setEditingWake(defaultWakePlus1);
            setEditingSleep(defaultSleepPlus1);
        } else {
            onContinue();
        }
    };

    const removeOverride = (id: string) => {
        Haptics.selectionAsync();
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        const nextOverrides = dayProfile.overrides.filter((o) => o.id !== id);
        onChangeDayProfile({ ...dayProfile, overrides: nextOverrides });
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
                        YOUR DAY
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
                    {mode === "ask"
                        ? "Do you wake and sleep at the same times every day?"
                        : "Which days are different?"}
                </Text>
                <Text
                    style={[
                        styles.subtitle,
                        { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular },
                    ]}
                >
                    {mode === "ask"
                        ? `Currently ${minutesToTime12h(dayProfile.default.wake)} – ${minutesToTime12h(dayProfile.default.sleep)} every day.`
                        : "Pick the days and set their wake and sleep times."}
                </Text>
            </View>

            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {mode === "ask" ? (
                    <View style={styles.cardList}>
                        <Pressable
                            onPress={() => {
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                onChangeDayProfile({ ...dayProfile, overrides: [] });
                                onContinue();
                            }}
                            style={({ pressed }) => [
                                styles.choiceCard,
                                {
                                    backgroundColor: theme.colors.primarySoft,
                                    borderColor: theme.colors.primary,
                                    opacity: pressed ? 0.9 : 1,
                                },
                            ]}
                            accessibilityRole="button"
                            accessibilityLabel="Yes, same wake and sleep every day"
                        >
                            <View style={[styles.iconWrap, { backgroundColor: theme.colors.primary }]}>
                                <Ionicons name="checkmark" size={20} color={theme.colors.onPrimary} />
                            </View>
                            <View style={{ flex: 1, gap: 2 }}>
                                <Text
                                    style={[
                                        styles.choiceTitle,
                                        { color: theme.colors.text, fontFamily: theme.fonts.bold },
                                    ]}
                                >
                                    Yes, every day
                                </Text>
                                <Text
                                    style={[
                                        styles.choiceDesc,
                                        { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular },
                                    ]}
                                >
                                    Keep {minutesToTime12h(dayProfile.default.wake)} –{" "}
                                    {minutesToTime12h(dayProfile.default.sleep)} all week
                                </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={18} color={theme.colors.primaryText} />
                        </Pressable>

                        <Pressable
                            onPress={() => startNewOverride([...WEEKENDS])}
                            style={({ pressed }) => [
                                styles.choiceCard,
                                {
                                    backgroundColor: theme.colors.surface,
                                    borderColor: theme.colors.border,
                                    opacity: pressed ? 0.9 : 1,
                                },
                            ]}
                            accessibilityRole="button"
                            accessibilityLabel="Weekends or some days are different"
                        >
                            <View
                                style={[
                                    styles.iconWrap,
                                    { backgroundColor: theme.colors.surfaceMuted },
                                ]}
                            >
                                <Ionicons name="calendar-outline" size={20} color={theme.colors.text} />
                            </View>
                            <View style={{ flex: 1, gap: 2 }}>
                                <Text
                                    style={[
                                        styles.choiceTitle,
                                        { color: theme.colors.text, fontFamily: theme.fonts.bold },
                                    ]}
                                >
                                    Weekends are different
                                </Text>
                                <Text
                                    style={[
                                        styles.choiceDesc,
                                        { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular },
                                    ]}
                                >
                                    Set different wake or sleep times for specific days
                                </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={18} color={theme.colors.textSecondary} />
                        </Pressable>
                    </View>
                ) : (
                    <View style={styles.editWrap}>
                        {/* Existing overrides */}
                        {dayProfile.overrides.map((ov) => {
                            const labels = DAY_CHIPS.filter((c) => ov.days.includes(c.day))
                                .map((c) => c.label)
                                .join(", ");
                            return (
                                <View
                                    key={ov.id}
                                    style={[
                                        styles.savedOvRow,
                                        {
                                            backgroundColor: theme.colors.surfaceMuted,
                                            borderColor: theme.colors.border,
                                        },
                                    ]}
                                >
                                    <View style={{ flex: 1 }}>
                                        <Text
                                            style={[
                                                styles.savedOvDays,
                                                { color: theme.colors.text, fontFamily: theme.fonts.bold },
                                            ]}
                                        >
                                            {labels}
                                        </Text>
                                        <Text
                                            style={[
                                                styles.savedOvTimes,
                                                { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium },
                                            ]}
                                        >
                                            Wake {minutesToTime12h(ov.wake)} · Sleep {minutesToTime12h(ov.sleep)}
                                        </Text>
                                    </View>
                                    <Pressable
                                        onPress={() => removeOverride(ov.id)}
                                        hitSlop={8}
                                        accessibilityRole="button"
                                        accessibilityLabel={`Remove override for ${labels}`}
                                    >
                                        <Ionicons name="close-circle" size={20} color={theme.colors.textSecondary} />
                                    </Pressable>
                                </View>
                            );
                        })}

                        {/* Presets */}
                        <View style={styles.presetRow}>
                            {[
                                { label: "Weekends", days: [...WEEKENDS] },
                                { label: "Weekdays", days: [...WEEKDAYS] },
                            ].map((p) => (
                                <Pressable
                                    key={p.label}
                                    onPress={() => {
                                        Haptics.selectionAsync();
                                        setEditingDays(p.days);
                                    }}
                                    style={[
                                        styles.presetPill,
                                        {
                                            backgroundColor: theme.colors.surfaceMuted,
                                            borderColor: theme.colors.border,
                                        },
                                    ]}
                                >
                                    <Text
                                        style={[
                                            styles.presetText,
                                            { color: theme.colors.text, fontFamily: theme.fonts.medium },
                                        ]}
                                    >
                                        {p.label}
                                    </Text>
                                </Pressable>
                            ))}
                        </View>

                        {/* Day chips */}
                        <View style={styles.daysRow}>
                            {DAY_CHIPS.map((c) => {
                                const active = editingDays.includes(c.day);
                                return (
                                    <Pressable
                                        key={c.day}
                                        onPress={() => toggleDay(c.day)}
                                        style={[
                                            styles.dayChip,
                                            {
                                                backgroundColor: active
                                                    ? theme.colors.primary
                                                    : theme.colors.surface,
                                                borderColor: active
                                                    ? theme.colors.primary
                                                    : theme.colors.border,
                                            },
                                        ]}
                                        accessibilityRole="checkbox"
                                        accessibilityState={{ checked: active }}
                                        accessibilityLabel={c.label}
                                    >
                                        <Text
                                            style={[
                                                styles.dayChipText,
                                                {
                                                    color: active
                                                        ? theme.colors.onPrimary
                                                        : theme.colors.textSecondary,
                                                    fontFamily: theme.fonts.bold,
                                                },
                                            ]}
                                        >
                                            {c.label}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </View>

                        {/* Wake / Sleep toggle + picker */}
                        <View style={styles.timeTabRow}>
                            {(["wake", "sleep"] as const).map((tab) => {
                                const active = activeTimeTab === tab;
                                return (
                                    <Pressable
                                        key={tab}
                                        onPress={() => {
                                            Haptics.selectionAsync();
                                            setActiveTimeTab(tab);
                                        }}
                                        style={[
                                            styles.timeTab,
                                            {
                                                backgroundColor: active
                                                    ? theme.colors.primarySoft
                                                    : theme.colors.surfaceMuted,
                                                borderColor: active
                                                    ? theme.colors.primary
                                                    : theme.colors.border,
                                            },
                                        ]}
                                    >
                                        <Text
                                            style={[
                                                styles.timeTabLabel,
                                                {
                                                    color: active
                                                        ? theme.colors.primaryText
                                                        : theme.colors.textSecondary,
                                                    fontFamily: theme.fonts.medium,
                                                },
                                            ]}
                                        >
                                            {tab === "wake" ? "Wake Up" : "Sleep"}
                                        </Text>
                                        <Text
                                            style={[
                                                styles.timeTabVal,
                                                {
                                                    color: active
                                                        ? theme.colors.primaryText
                                                        : theme.colors.text,
                                                    fontFamily: theme.fonts.bold,
                                                },
                                            ]}
                                        >
                                            {minutesToTime12h(tab === "wake" ? editingWake : editingSleep)}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </View>

                        <View
                            style={[
                                styles.pickerWrap,
                                { backgroundColor: theme.colors.surfaceMuted },
                            ]}
                        >
                            <InteractiveTimeCard
                                time={minutesToTime12h(activeTimeTab === "wake" ? editingWake : editingSleep)}
                                onChange={(val: string) => {
                                    const mins = timeStrToMinutes(val);
                                    if (activeTimeTab === "wake") setEditingWake(mins);
                                    else setEditingSleep(mins);
                                }}
                                isSleepStep={activeTimeTab === "sleep"}
                                isEmbedded={true}
                            />
                        </View>

                        {movedNotice && (
                            <Text
                                style={[
                                    styles.movedNote,
                                    { color: theme.colors.primaryText, fontFamily: theme.fonts.medium },
                                ]}
                            >
                                {movedNotice}
                            </Text>
                        )}

                        <Pressable
                            onPress={() => saveCurrentOverride(true)}
                            disabled={editingDays.length === 0}
                            style={styles.addAnotherLink}
                        >
                            <Ionicons name="add-circle-outline" size={16} color={theme.colors.primary} />
                            <Text
                                style={[
                                    styles.addAnotherText,
                                    { color: theme.colors.primaryText, fontFamily: theme.fonts.bold },
                                ]}
                            >
                                Any other day that&apos;s different?
                            </Text>
                        </Pressable>
                    </View>
                )}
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
                        if (mode === "edit" && dayProfile.overrides.length === 0) {
                            setMode("ask");
                        } else {
                            onBack();
                        }
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Back"
                >
                    <Ionicons name="arrow-back" size={18} color={theme.colors.text} />
                    <Text style={[styles.backBtnText, { color: theme.colors.text, fontFamily: theme.fonts.bold }]}>
                        Back
                    </Text>
                </Pressable>

                {mode === "edit" && (
                    <Pressable
                        style={[
                            styles.nextBtn,
                            {
                                backgroundColor:
                                    editingDays.length > 0
                                        ? theme.colors.primary
                                        : theme.colors.surfaceMuted,
                                shadowColor: theme.colors.primary,
                            },
                        ]}
                        disabled={editingDays.length === 0}
                        onPress={() => saveCurrentOverride(false)}
                        accessibilityRole="button"
                        accessibilityLabel="Save day schedule and continue"
                    >
                        <Text
                            style={[
                                styles.nextBtnText,
                                {
                                    color:
                                        editingDays.length > 0
                                            ? theme.colors.onPrimary
                                            : theme.colors.textSecondary,
                                    fontFamily: theme.fonts.bold,
                                },
                            ]}
                        >
                            Looks good
                        </Text>
                        <Ionicons
                            name="arrow-forward"
                            size={18}
                            color={
                                editingDays.length > 0
                                    ? theme.colors.onPrimary
                                    : theme.colors.textSecondary
                            }
                        />
                    </Pressable>
                )}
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
    title: { fontSize: 24, lineHeight: 30, marginBottom: 4 },
    subtitle: { fontSize: 14, lineHeight: 20 },
    scrollContent: { paddingHorizontal: 22, paddingTop: 10, paddingBottom: 24 },
    cardList: { gap: 14 },
    choiceCard: {
        flexDirection: "row",
        alignItems: "center",
        padding: 18,
        borderRadius: themeTokens.borderRadius.xl,
        borderWidth: 1.5,
        gap: 14,
        minHeight: 88,
    },
    iconWrap: {
        width: 42,
        height: 42,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
    },
    choiceTitle: { fontSize: 16 },
    choiceDesc: { fontSize: 13, lineHeight: 18 },
    editWrap: { gap: 12 },
    savedOvRow: {
        flexDirection: "row",
        alignItems: "center",
        padding: 12,
        borderRadius: themeTokens.borderRadius.md,
        borderWidth: 1,
        gap: 10,
    },
    savedOvDays: { fontSize: 13 },
    savedOvTimes: { fontSize: 12, marginTop: 2 },
    presetRow: { flexDirection: "row", gap: 8 },
    presetPill: {
        paddingHorizontal: 14,
        paddingVertical: 7,
        borderRadius: themeTokens.borderRadius.full,
        borderWidth: 1,
    },
    presetText: { fontSize: 12 },
    daysRow: { flexDirection: "row", gap: 6 },
    dayChip: {
        flex: 1,
        height: 42,
        borderRadius: 10,
        borderWidth: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    dayChipText: { fontSize: 12 },
    timeTabRow: { flexDirection: "row", gap: 8 },
    timeTab: {
        flex: 1,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: themeTokens.borderRadius.md,
        borderWidth: 1,
    },
    timeTabLabel: { fontSize: 11 },
    timeTabVal: { fontSize: 15, marginTop: 1 },
    pickerWrap: { alignItems: "center", borderRadius: themeTokens.borderRadius.lg, paddingVertical: 8 },
    movedNote: { fontSize: 12, textAlign: "center" },
    addAnotherLink: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        paddingVertical: 10,
    },
    addAnotherText: { fontSize: 13 },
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
