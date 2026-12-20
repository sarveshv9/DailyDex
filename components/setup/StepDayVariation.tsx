import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useState } from "react";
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
import { themeTokens } from "../../constants/themeTokens";
import { useTheme } from "../../context/ThemeContext";
import { showDialog } from "../../stores/dialogStore";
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
import { Chip } from "../ui/Chip";
import { G2View } from "../ui/G2View";
import { TimePicker } from "../ui/TimePicker";
import { SetupBottomBar } from "./SetupBottomBar";
import { SetupStepHeader } from "./SetupStepHeader";

if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
    const isNewArch =
        Boolean((globalThis as any).nativeFabricUIManager) ||
        Boolean((globalThis as any).__turboModuleProxy);
    if (!isNewArch) {
        UIManager.setLayoutAnimationEnabledExperimental(true);
    }
}

const DAY_CHIPS: Array<{ day: DayIndex; label: string; short: string }> = [
    { day: 1, label: "Mon", short: "M" },
    { day: 2, label: "Tue", short: "T" },
    { day: 3, label: "Wed", short: "W" },
    { day: 4, label: "Thu", short: "T" },
    { day: 5, label: "Fri", short: "F" },
    { day: 6, label: "Sat", short: "S" },
    { day: 0, label: "Sun", short: "S" },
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
        if (editingDays.length === 0) {
            if (!andAddAnother && dayProfile.overrides.length > 0) {
                onContinue();
            }
            return;
        }
        if (editingWake === editingSleep) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            showDialog({
                title: "Identical Times",
                message:
                    "Your wake time and sleep time cannot be the same. Please set a restorative sleep window.",
                tone: "warning",
            });
            return;
        }
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        const override: DayOverride = {
            id: `ov-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            days: editingDays,
            wake: editingWake,
            sleep: editingSleep,
        };
        const { profile, movedDays } = upsertDayOverride(dayProfile, override);
        onChangeDayProfile(profile);

        if (andAddAnother) {
            const taken = new Set(profile.overrides.flatMap((o) => o.days));
            const remaining = ALL_DAYS.filter((d) => !taken.has(d));
            setEditingDays(remaining.slice(0, 1));
            setEditingWake(defaultWakePlus1);
            setEditingSleep(defaultSleepPlus1);
            if (remaining.length === 0) {
                setMovedNotice("All 7 days already have custom schedules. Tap Looks good to continue.");
            } else if (movedDays.length > 0) {
                const names = DAY_CHIPS.filter((c) => movedDays.includes(c.day))
                    .map((c) => c.label)
                    .join(", ");
                setMovedNotice(`Moved ${names} to this schedule.`);
            } else {
                setMovedNotice(null);
            }
        } else {
            setMovedNotice(null);
            onContinue();
        }
    };

    const removeOverride = (id: string) => {
        Haptics.selectionAsync();
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        const nextOverrides = dayProfile.overrides.filter((o) => o.id !== id);
        onChangeDayProfile({ ...dayProfile, overrides: nextOverrides });
    };

    const cardShadow = Platform.select({
        ios: {
            shadowColor: themeTokens.colors.shadow,
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: theme.isDarkMode ? 0.22 : 0.04,
            shadowRadius: 8,
        },
        android: { elevation: 2 },
        web: { boxShadow: "0 2px 8px rgba(0,0,0,0.04)" },
    });

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <SetupStepHeader
                    gradientHero={false}
                    icon="calendar-outline"
                    eyebrow="YOUR DAY"
                    title={
                        mode === "ask"
                            ? "Do you wake and sleep at the same times every day?"
                            : "Which days are different?"
                    }
                    subtitle={
                        mode === "ask"
                            ? undefined
                            : "Pick the days and set their wake and sleep times."
                    }
                    onSkip={() => {
                        Haptics.softAsync();
                        onSkipAll();
                    }}
                    skipLabel="Skip All"
                />
            </View>

            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {mode === "ask" ? (
                    <View style={styles.askStack}>
                        {/* Wake & Sleep anchor summary */}
                        <G2View
                            style={[
                                styles.anchorHeroOuter,
                                cardShadow,
                                { backgroundColor: theme.colors.surface },
                            ]}
                        >
                            <LinearGradient
                                colors={[
                                    "#FCD34D",
                                    "#FDE68A",
                                    "#FDECC8",
                                    "#EFF6FF",
                                    "#DBEAFE",
                                    "#BFDBFE",
                                    "#93C5FD",
                                    "#60A5FA",
                                    "#3B82F6",
                                    "#2563EB",
                                    "#1E3A8A",
                                    "#0F172A",
                                ]}
                                locations={[0, 0.09, 0.17, 0.25, 0.34, 0.43, 0.52, 0.62, 0.72, 0.82, 0.91, 1]}
                                start={{ x: 0, y: 0.5 }}
                                end={{ x: 1, y: 0.5 }}
                                style={styles.anchorHeroGradient}
                            >
                                <View style={styles.anchorCol}>
                                    <View style={styles.anchorLabelRow}>
                                        <Ionicons name="sunny-outline" size={14} color="#111827" />
                                        <Text style={[styles.anchorLabel, { color: "#111827", fontFamily: theme.fonts.bold }]}>
                                            Wake
                                        </Text>
                                    </View>
                                    <Text style={[styles.anchorTime, { color: "#111827", fontFamily: theme.fonts.bold }]}>
                                        {minutesToTime12h(dayProfile.default.wake)}
                                    </Text>
                                </View>

                                <View
                                    style={[
                                        styles.awakeBadge,
                                        {
                                            backgroundColor: "rgba(255,255,255,0.9)",
                                        },
                                    ]}
                                >
                                    <Text style={[styles.awakeBadgeText, { color: "#1F2937", fontFamily: theme.fonts.medium }]}>
                                        {(() => {
                                            const diff = (dayProfile.default.sleep - dayProfile.default.wake + 1440) % 1440;
                                            const hrs = Math.round(diff / 60);
                                            return `${hrs}h day`;
                                        })()}
                                    </Text>
                                </View>

                                <View style={[styles.anchorCol, styles.anchorColRight]}>
                                    <View style={styles.anchorLabelRow}>
                                        <Ionicons name="moon-outline" size={14} color="#FFFFFF" />
                                        <Text style={[styles.anchorLabel, { color: "#FFFFFF", fontFamily: theme.fonts.bold }]}>
                                            Sleep
                                        </Text>
                                    </View>
                                    <Text style={[styles.anchorTime, { color: "#FFFFFF", fontFamily: theme.fonts.bold }]}>
                                        {minutesToTime12h(dayProfile.default.sleep)}
                                    </Text>
                                </View>
                            </LinearGradient>
                        </G2View>

                        {/* Two clean full-width tactile option cards */}
                        <View style={styles.optionsList}>
                            <Pressable
                                onPress={() => {
                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                    onChangeDayProfile({ ...dayProfile, overrides: [] });
                                    onContinue();
                                }}
                                style={({ pressed }) => [
                                    styles.tactileOptionCard,
                                    cardShadow,
                                    {
                                        backgroundColor: theme.colors.surface,
                                        borderWidth: 0,
                                        transform: pressed ? [{ translateY: 2 }] : [],
                                    },
                                ]}
                                accessibilityRole="button"
                                accessibilityLabel="Yes, same wake and sleep every day"
                            >
                                <G2View style={[styles.iconSquircle, { backgroundColor: theme.colors.surfaceMuted }]}>
                                    <Ionicons name="checkmark" size={20} color={theme.colors.text} />
                                </G2View>
                                <View style={styles.optionTextCol}>
                                    <Text style={[styles.choiceTitle, { color: theme.colors.text, fontFamily: theme.fonts.bold }]}>
                                        Same every day
                                    </Text>
                                    <Text style={[styles.choiceDesc, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
                                        Keep this schedule all week
                                    </Text>
                                </View>
                                <Ionicons name="chevron-forward" size={18} color={theme.colors.textSecondary} />
                            </Pressable>

                            <Pressable
                                onPress={() => startNewOverride([...WEEKENDS])}
                                style={({ pressed }) => [
                                    styles.tactileOptionCard,
                                    cardShadow,
                                    {
                                        backgroundColor: theme.colors.surface,
                                        borderWidth: 0,
                                        transform: pressed ? [{ translateY: 2 }] : [],
                                    },
                                ]}
                                accessibilityRole="button"
                                accessibilityLabel="Weekends or some days are different"
                            >
                                <G2View style={[styles.iconSquircle, { backgroundColor: theme.colors.surfaceMuted }]}>
                                    <Ionicons name="calendar-outline" size={20} color={theme.colors.text} />
                                </G2View>
                                <View style={styles.optionTextCol}>
                                    <Text style={[styles.choiceTitle, { color: theme.colors.text, fontFamily: theme.fonts.bold }]}>
                                        Some days differ
                                    </Text>
                                    <Text style={[styles.choiceDesc, { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular }]}>
                                        Customize weekends or specific days
                                    </Text>
                                </View>
                                <Ionicons name="chevron-forward" size={18} color={theme.colors.textSecondary} />
                            </Pressable>
                        </View>
                    </View>
                ) : (
                    <View style={styles.editWrap}>
                        {/* Existing overrides */}
                        {dayProfile.overrides.length > 0 && (
                            <G2View
                                style={[
                                    styles.sectionCard,
                                    cardShadow,
                                    { backgroundColor: theme.colors.surface },
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.sectionLabel,
                                        { color: theme.colors.textSecondary, fontFamily: theme.fonts.bold },
                                    ]}
                                >
                                    Custom schedules
                                </Text>
                                {dayProfile.overrides.map((ov) => {
                                    const labels = DAY_CHIPS.filter((c) => ov.days.includes(c.day))
                                        .map((c) => c.label)
                                        .join(", ");
                                    return (
                                        <G2View
                                            key={ov.id}
                                            style={[
                                                styles.savedOvRow,
                                                {
                                                    backgroundColor: theme.colors.surfaceMuted,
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
                                        </G2View>
                                    );
                                })}
                            </G2View>
                        )}

                        {/* Day selection card */}
                        <G2View
                            style={[
                                styles.sectionCard,
                                cardShadow,
                                { backgroundColor: theme.colors.surface },
                            ]}
                        >
                            <Text
                                style={[
                                    styles.sectionLabel,
                                    { color: theme.colors.textSecondary, fontFamily: theme.fonts.bold },
                                ]}
                            >
                                Select days
                            </Text>
                            {/* Presets */}
                            <View style={styles.presetRow}>
                                {[
                                    { label: "Weekends", days: [...WEEKENDS] },
                                    { label: "Weekdays", days: [...WEEKDAYS] },
                                ].map((p) => (
                                    <Chip
                                        key={p.label}
                                        label={p.label}
                                        size="sm"
                                        onPress={() => {
                                            setEditingDays(p.days);
                                        }}
                                    />
                                ))}
                            </View>

                            {/* 7-column vertical day tile strip */}
                            <View style={styles.daysRow}>
                                {DAY_CHIPS.map((c) => {
                                    const active = editingDays.includes(c.day);
                                    return (
                                        <Pressable
                                            key={c.day}
                                            onPress={() => toggleDay(c.day)}
                                            style={({ pressed }) => [
                                                styles.dayTile,
                                                {
                                                    backgroundColor: active
                                                        ? theme.colors.primarySoft
                                                        : theme.colors.surface,
                                                    borderColor: active
                                                        ? theme.colors.primary
                                                        : theme.colors.border,
                                                    transform: pressed ? [{ translateY: 2 }] : [],
                                                },
                                            ]}
                                            accessibilityRole="checkbox"
                                            accessibilityState={{ checked: active }}
                                            accessibilityLabel={c.label}
                                        >
                                            <Text
                                                style={[
                                                    styles.dayTileText,
                                                    {
                                                        color: active
                                                            ? theme.colors.primaryText
                                                            : theme.colors.textSecondary,
                                                        fontFamily: theme.fonts.bold,
                                                    },
                                                ]}
                                            >
                                                {c.short}
                                            </Text>
                                            <View
                                                style={[
                                                    styles.dayTileDot,
                                                    {
                                                        backgroundColor: active
                                                            ? theme.colors.primary
                                                            : "transparent",
                                                    },
                                                ]}
                                            />
                                        </Pressable>
                                    );
                                })}
                            </View>
                        </G2View>

                        {/* Wake / Sleep toggle + picker card wrapped in focal LinearGradient */}
                        <LinearGradient
                            colors={theme.gradients.hero}
                            locations={theme.gradients.heroLocations}
                            start={theme.gradients.direction.start}
                            end={theme.gradients.direction.end}
                            style={[styles.sectionCard, cardShadow, { overflow: "hidden" }]}
                        >
                            <Text
                                style={[
                                    styles.sectionLabel,
                                    { color: theme.colors.textSecondary, fontFamily: theme.fonts.bold },
                                ]}
                            >
                                Wake &amp; sleep times
                            </Text>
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
                                            style={({ pressed }) => [
                                                styles.timeTab,
                                                {
                                                    backgroundColor: active
                                                        ? theme.colors.primarySoft
                                                        : theme.colors.surface,
                                                    borderColor: active
                                                        ? theme.colors.primary
                                                        : theme.colors.border,
                                                    transform: pressed ? [{ translateY: 2 }] : [],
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

                            <G2View
                                style={[
                                    styles.pickerWrap,
                                    { backgroundColor: theme.colors.surface },
                                ]}
                            >
                                <TimePicker
                                    value={minutesToTime12h(activeTimeTab === "wake" ? editingWake : editingSleep)}
                                    onChange={(val: string) => {
                                        const mins = timeStrToMinutes(val);
                                        if (activeTimeTab === "wake") setEditingWake(mins);
                                        else setEditingSleep(mins);
                                    }}
                                    showQuickChips={false}
                                    showPreviewBadge={false}
                                />
                            </G2View>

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
                        </LinearGradient>
                    </View>
                )}
            </ScrollView>

            <SetupBottomBar
                onBack={() => {
                    if (mode === "edit" && dayProfile.overrides.length === 0) {
                        setMode("ask");
                    } else {
                        onBack();
                    }
                }}
                onNext={() => {
                    if (mode === "ask") {
                        onChangeDayProfile({ ...dayProfile, overrides: [] });
                        onContinue();
                    } else {
                        saveCurrentOverride(false);
                    }
                }}
                nextLabel={mode === "ask" ? "Same every day" : "Looks good"}
                nextDisabled={
                    mode === "edit" &&
                    editingDays.length === 0 &&
                    dayProfile.overrides.length === 0
                }
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { paddingHorizontal: 22, paddingTop: 12 },
    scrollContent: { paddingHorizontal: 22, paddingTop: 4, paddingBottom: 24 },
    sectionCard: {
        borderRadius: 24,
        borderCurve: "continuous",
        padding: 18,
        gap: 12,
    },
    sectionLabel: {
        fontSize: 13.5,
    },
    askStack: {
        gap: 14,
    },
    anchorHeroOuter: {
        borderRadius: 24,
        borderCurve: "continuous",
        overflow: "hidden",
    },
    anchorHeroGradient: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 20,
        paddingVertical: 18,
        gap: 8,
    },
    anchorCol: {
        flex: 1,
        gap: 4,
    },
    anchorColRight: {
        alignItems: "flex-end",
    },
    anchorLabelRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
    },
    anchorLabel: {
        fontSize: 12,
    },
    anchorTime: {
        fontSize: 20,
        fontVariant: ["tabular-nums"],
        letterSpacing: -0.3,
    },
    awakeBadge: {
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 999,
    },
    awakeBadgeText: {
        fontSize: 12,
        fontVariant: ["tabular-nums"],
    },
    optionsList: {
        gap: 12,
    },
    tactileOptionCard: {
        flexDirection: "row",
        alignItems: "center",
        padding: 18,
        gap: 14,
        borderRadius: 20,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderBottomWidth: 4,
    },
    optionTextCol: {
        flex: 1,
        gap: 2,
    },
    iconSquircle: {
        width: 44,
        height: 44,
        borderRadius: 14,
        borderCurve: "continuous",
        alignItems: "center",
        justifyContent: "center",
    },
    bentoTextWrap: {
        gap: 4,
    },
    choiceTitle: { fontSize: 16, lineHeight: 20 },
    choiceDesc: { fontSize: 12.5, lineHeight: 17 },
    editWrap: { gap: 12 },
    savedOvRow: {
        flexDirection: "row",
        alignItems: "center",
        padding: 12,
        borderRadius: 16,
        borderCurve: "continuous",
        borderWidth: 0,
        gap: 10,
    },
    savedOvDays: { fontSize: 13 },
    savedOvTimes: { fontSize: 12, marginTop: 2 },
    presetRow: { flexDirection: "row", gap: 8 },
    daysRow: { flexDirection: "row", gap: 6 },
    dayTile: {
        flex: 1,
        height: 54,
        borderRadius: 16,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderBottomWidth: 3.5,
        alignItems: "center",
        justifyContent: "center",
        gap: 5,
    },
    dayTileText: { fontSize: 14 },
    dayTileDot: {
        width: 5,
        height: 5,
        borderRadius: 2.5,
    },
    timeTabRow: { flexDirection: "row", gap: 8 },
    timeTab: {
        flex: 1,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 16,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderBottomWidth: 3.5,
    },
    timeTabLabel: { fontSize: 12 },
    timeTabVal: { fontSize: 15, marginTop: 1 },
    pickerWrap: { alignItems: "center", borderRadius: themeTokens.borderRadius.lg, borderCurve: "continuous", paddingVertical: 8 },
    movedNote: { fontSize: 12, textAlign: "center" },
    addAnotherLink: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        paddingVertical: 10,
    },
    addAnotherText: { fontSize: 13 },
});
