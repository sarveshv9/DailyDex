import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    BackHandler,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withTiming,
    Easing,
    interpolateColor,
    FadeIn,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { Theme } from "../styles/shared";
import { useTheme } from "../context/ThemeContext";
import { showDialog } from "../stores/dialogStore";
import * as Haptics from "../utils/haptics";
import { scheduleRoutineNotifications } from "../utils/notifications";
import { getRoutineIcon, RoutineItem } from "../utils/utils";
import {
    StepTime,
    InteractiveTimeCard,
    SkyBackground,
    SKY_THEME_FROM,
    SKY_THEME_TO,
} from "../components/SetupTimeSteps";
import { PokemonWelcome } from "../components/setup/PokemonWelcome";
import { StepDayBuilder } from "../components/setup/StepDayBuilder";
import { AddHabitModal } from "../components/setup/AddHabitModal";
import { formatDurationLabel, ParsedDayBlock } from "../utils/routineParser";
import { TEMPLATES } from "../components/setup/stepPick/templates";
import { ActivityTemplate } from "../components/setup/stepPick/types";
import { ROUTINE_STORAGE_KEY, SETUP_STORAGE_KEY } from "../constants/storageKeys";
import { themeTokens } from "../constants/themeTokens";
import { useSetupStore } from "../stores/setupStore";
import { getCategoryColor, getSoftTint } from "../constants/categoryColors";

import {
    DraftItem,
    ScheduleConflict,
    ScheduleOverflowInfo,
    parseToMinutes,
    formatMinutesToTime,
    computeRoutineConflicts,
    computeScheduleOverflow,
    formatOverflowMessage,
    harmonizeRoutines,
    MergeRoutinesOptions,
    mergeRoutinesWithSelection,
} from "../utils/setupRoutines";

export {
    DraftItem,
    ScheduleConflict,
    ScheduleOverflowInfo,
    parseToMinutes,
    formatMinutesToTime,
    computeRoutineConflicts,
    computeScheduleOverflow,
    formatOverflowMessage,
    harmonizeRoutines,
    MergeRoutinesOptions,
    mergeRoutinesWithSelection,
};

const STORAGE_KEY = ROUTINE_STORAGE_KEY;
const SETUP_KEY = SETUP_STORAGE_KEY;

// ─── Step 0: Welcome Screen with Pokémon Mascots ───────────────────────────────
function StepWelcome({
    onStart,
    onSkip,
}: {
    onStart: () => void;
    onSkip: () => void;
}) {
    return <PokemonWelcome onStart={onStart} onSkip={onSkip} />;
}

// ─── Step 1 & 2: Day & Night Anchor Screens are imported from ../components/SetupTimeSteps ──

// ─── Step 3: Q&A Onboarding is imported from ../components/setup/StepQuestions ──

function getRecurringPreviewTimes(
    item: DraftItem,
    hoursInterval: number,
    wakeTimeStr: string,
    sleepTimeStr: string
): string[] {
    const wakeMin = parseToMinutes(wakeTimeStr);
    let sleepMin = parseToMinutes(sleepTimeStr);
    if (sleepMin <= wakeMin) sleepMin += 24 * 60;

    let itemMin = parseToMinutes(item.time);
    if (itemMin < wakeMin) itemMin += 24 * 60;

    let cur = itemMin + hoursInterval * 60;
    const times: string[] = [];

    while (cur < sleepMin) {
        const norm = cur % (24 * 60);
        let h = Math.floor(norm / 60);
        const m = norm % 60;
        const ampm = h >= 12 ? "PM" : "AM";
        if (h === 0) h = 12;
        else if (h > 12) h -= 12;
        times.push(`${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")} ${ampm}`);
        cur += hoursInterval * 60;
    }
    return times;
}

// ─── Step 4: Finalize Times & Schedule ────────────────────────────────────────
function StepTimes({
    routines,
    wakeTime,
    sleepTime,
    onUpdateTime,
    onUpdateRoutines,
    onUpdateDesc,
    onUpdateDuration,
    onRemove,
    onMakeRecurring,
    onOpenAddHabit,
    onSave,
    onBack,
    onSkip,
    saving,
}: {
    routines: DraftItem[];
    wakeTime: string;
    sleepTime: string;
    onUpdateTime: (id: string, val: string) => void;
    onUpdateRoutines: (updated: DraftItem[]) => void;
    onUpdateDesc: (id: string, val: string) => void;
    onUpdateDuration: (id: string, duration: number) => void;
    onRemove: (id: string) => void;
    onMakeRecurring: (id: string, hoursInterval: number) => void;
    onOpenAddHabit: () => void;
    onSave: () => void;
    onBack: () => void;
    onSkip: () => void;
    saving: boolean;
}) {
    const { theme } = useTheme();
    const styles = getStyles(theme);
    const [expandedId, setExpandedId] = useState<string | null>(null);
    const [recurringModalItem, setRecurringModalItem] = useState<DraftItem | null>(null);

    const conflicts = useMemo(
        () => computeRoutineConflicts(routines, wakeTime, sleepTime),
        [routines, wakeTime, sleepTime]
    );

    const hasConflicts = useMemo(
        () => Object.keys(conflicts).length > 0,
        [conflicts]
    );

    const overflowInfo = useMemo(
        () => computeScheduleOverflow(routines, wakeTime, sleepTime),
        [routines, wakeTime, sleepTime]
    );

    const handleHarmonizeSchedule = useCallback(() => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        const harmonized = harmonizeRoutines(routines, wakeTime, sleepTime);
        onUpdateRoutines(harmonized);
    }, [routines, wakeTime, sleepTime, onUpdateRoutines]);

    const recurringPreviews = useMemo(() => {
        if (!recurringModalItem) return {};
        const res: Record<number, string[]> = {};
        for (const h of [1, 2, 3, 4]) {
            res[h] = getRecurringPreviewTimes(recurringModalItem, h, wakeTime, sleepTime);
        }
        return res;
    }, [recurringModalItem, wakeTime, sleepTime]);

    const DURATION_CHOICES = [15, 30, 60, 120, 240, 480];

    return (
        <View style={{ flex: 1 }}>
            <View style={styles.stepHeader}>
                <View style={styles.headerTop}>
                    <Text style={styles.stepEyebrow}>Step 4 of 4 · Schedule</Text>
                    <Pressable
                        onPress={onSkip}
                        style={styles.skipBtn}
                        hitSlop={10}
                        accessibilityRole="button"
                        accessibilityLabel="Skip schedule customization"
                    >
                        <Text style={styles.skipText}>Skip All</Text>
                    </Pressable>
                </View>
                <Text style={styles.stepTitle}>Your Zen Schedule</Text>
                <Text style={styles.stepSubtitle}>
                    Review your daily timeline. Habits flow naturally from dawn to dusk.
                </Text>

                {/* Schedule Overflow Guidance Banner */}
                {overflowInfo.isOverflowing && (
                    <View
                        style={styles.overflowBanner}
                        accessibilityRole="alert"
                        accessibilityLabel={formatOverflowMessage(overflowInfo.overflowMinutes)}
                    >
                        <View style={styles.overflowIconWrap}>
                            <Ionicons
                                name="warning-outline"
                                size={18}
                                color={theme.isDarkMode ? "#FB923C" : "#EA580C"}
                            />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.overflowTitle}>
                                Schedule Exceeds Waking Window (+{overflowInfo.overflowMinutes}m)
                            </Text>
                            <Text style={styles.overflowSub}>
                                {formatOverflowMessage(overflowInfo.overflowMinutes)}
                            </Text>
                        </View>
                    </View>
                )}

                {/* Harmonize Schedule Banner (pinned so it never scrolls out of view) */}
                {hasConflicts && (
                    <Pressable
                        style={[styles.harmonizeBanner, { marginTop: overflowInfo.isOverflowing ? 8 : 14, marginBottom: 4 }]}
                        onPress={handleHarmonizeSchedule}
                        accessibilityRole="button"
                        accessibilityLabel="Harmonize schedule and resolve overlaps"
                    >
                        <View style={styles.harmonizeLeft}>
                            <View style={styles.harmonizeIconWrap}>
                                <Ionicons name="sparkles" size={16} color={theme.colors.primary} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.harmonizeTitle}>Resolve Schedule Overlaps</Text>
                                <Text style={styles.harmonizeSub}>
                                    Gently stagger overlapping rituals while keeping your daily flow intact
                                </Text>
                            </View>
                        </View>
                        <View style={styles.harmonizeBtn}>
                            <Text style={styles.harmonizeBtnText}>Harmonize</Text>
                        </View>
                    </Pressable>
                )}
            </View>

            <ScrollView
                contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 28 }}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
            >
                {/* Notification Primer Card */}
                <View style={styles.notificationPrimerCard}>
                    <View style={styles.notificationPrimerIconWrap}>
                        <Ionicons name="notifications-outline" size={18} color={theme.colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.notificationPrimerTitle}>Mindful Chime Alerts</Text>
                        <Text style={styles.notificationPrimerDesc}>
                            Gentle sound and subtle vibration cues when each ritual begins. Customizable anytime in Settings.
                        </Text>
                    </View>
                </View>

                {/* Timeline */}
                <View style={styles.timeline}>
                    {routines.map((item, index) => {
                        const isOpen = expandedId === item.id;
                        const duration = item.duration || 30;
                        const conflict = conflicts[item.id];

                        return (
                            <View key={item.id} style={styles.timelineRow}>
                                <View style={styles.timelineConnector}>
                                    <View style={styles.timelineDot} />
                                    {index < routines.length - 1 && (
                                        <View style={styles.timelineLine} />
                                    )}
                                </View>

                                <View
                                    style={[
                                        styles.timelineCard,
                                        isOpen && styles.timelineCardOpen,
                                        Boolean(conflict) && styles.timelineCardConflict,
                                    ]}
                                >
                                    <Pressable
                                        style={styles.timelineCardTop}
                                        onPress={() => {
                                            Haptics.selectionAsync();
                                            setExpandedId(isOpen ? null : item.id);
                                        }}
                                        accessibilityRole="button"
                                        accessibilityLabel={`${item.task} at ${item.time}, ${duration} minutes${
                                            conflict ? `, note: ${conflict.message}` : ""
                                        }. Tap to ${isOpen ? "collapse" : "expand"}`}
                                    >
                                        <View style={styles.timelineCardLeft}>
                                            <View
                                                style={[
                                                    styles.timelineCardIconWrap,
                                                    {
                                                        backgroundColor: getSoftTint(
                                                            getCategoryColor(item.imageKey, theme.isDarkMode) || theme.colors.primary,
                                                            theme.isDarkMode ? "dark" : "light"
                                                        ),
                                                    },
                                                ]}
                                            >
                                                <Ionicons
                                                    name={getRoutineIcon(item.imageKey)}
                                                    size={22}
                                                    color={
                                                        getCategoryColor(item.imageKey, theme.isDarkMode) ||
                                                        theme.colors.primary
                                                    }
                                                />
                                            </View>
                                            <View style={{ flex: 1 }}>
                                                <Text style={styles.timelineTask}>{item.task}</Text>
                                                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap", marginTop: 2 }}>
                                                    <Text style={styles.timelineTime}>{item.time}</Text>
                                                    <Text style={styles.timelineDurationDot}>·</Text>
                                                    <Text style={styles.timelineDurationText}>{formatDurationLabel(duration)}</Text>
                                                    {conflict && (
                                                        <View style={styles.conflictBadge}>
                                                            <Ionicons
                                                                name={conflict.type === "overlap" ? "alert-circle" : "moon"}
                                                                size={12}
                                                                color={theme.isDarkMode ? "#FCD34D" : "#D97706"}
                                                            />
                                                            <Text style={styles.conflictBadgeText}>
                                                                {conflict.message}
                                                            </Text>
                                                        </View>
                                                    )}
                                                </View>
                                            </View>
                                        </View>
                                        <View style={styles.timelineCardRight}>
                                            <Ionicons
                                                name={isOpen ? "chevron-up" : "chevron-down"}
                                                size={18}
                                                color={theme.colors.textSecondary}
                                            />
                                        </View>
                                    </Pressable>

                                    {isOpen && (
                                        <View style={styles.timelineExpanded}>
                                            {conflict && (
                                                <View style={styles.conflictDetailCard}>
                                                    <Ionicons
                                                        name={conflict.type === "overlap" ? "alert-circle-outline" : "moon-outline"}
                                                        size={16}
                                                        color={theme.isDarkMode ? "#FCD34D" : "#D97706"}
                                                        style={{ marginTop: 1 }}
                                                    />
                                                    <View style={{ flex: 1 }}>
                                                        <Text style={styles.conflictDetailTitle}>
                                                            {conflict.type === "overlap" ? "Schedule Overlap" : "Rest Window Note"}
                                                        </Text>
                                                        <Text style={styles.conflictDetailText}>
                                                            {conflict.details}
                                                        </Text>
                                                    </View>
                                                </View>
                                            )}
                                            <View style={styles.expandedDivider} />
                                            
                                            <Text style={styles.expandedLabel}>Adjust Start Time</Text>
                                            <View style={styles.timePickerWrap}>
                                                <View style={{ paddingVertical: 10 }}>
                                                    <InteractiveTimeCard
                                                        time={item.time}
                                                        onChange={(newT: string) => onUpdateTime(item.id, newT)}
                                                        isSleepStep={false}
                                                        isEmbedded={true}
                                                    />
                                                </View>
                                            </View>

                                            <Text style={[styles.expandedLabel, { marginTop: 18 }]}>
                                                Duration ({formatDurationLabel(duration)} · ends {formatMinutesToTime(parseToMinutes(item.time) + duration)})
                                            </Text>
                                            <View style={styles.durationPillsRow}>
                                                <Pressable
                                                    style={styles.durationPill}
                                                    onPress={() => {
                                                        Haptics.selectionAsync();
                                                        onUpdateDuration(item.id, Math.max(15, duration - 30));
                                                    }}
                                                    accessibilityRole="button"
                                                    accessibilityLabel="Decrease duration by 30 minutes"
                                                >
                                                    <Text style={styles.durationPillText}>-30m</Text>
                                                </Pressable>
                                                {DURATION_CHOICES.map((mins) => {
                                                    const isDurActive = duration === mins;
                                                    return (
                                                        <Pressable
                                                            key={mins}
                                                            style={[
                                                                styles.durationPill,
                                                                isDurActive && styles.durationPillActive,
                                                            ]}
                                                            onPress={() => {
                                                                Haptics.selectionAsync();
                                                                onUpdateDuration(item.id, mins);
                                                            }}
                                                            accessibilityRole="button"
                                                            accessibilityLabel={formatDurationLabel(mins)}
                                                        >
                                                            <Text
                                                                style={[
                                                                    styles.durationPillText,
                                                                    isDurActive && styles.durationPillTextActive,
                                                                ]}
                                                            >
                                                                {formatDurationLabel(mins)}
                                                            </Text>
                                                        </Pressable>
                                                    );
                                                })}
                                                <Pressable
                                                    style={styles.durationPill}
                                                    onPress={() => {
                                                        Haptics.selectionAsync();
                                                        onUpdateDuration(item.id, Math.min(720, duration + 30));
                                                    }}
                                                    accessibilityRole="button"
                                                    accessibilityLabel="Increase duration by 30 minutes"
                                                >
                                                    <Text style={styles.durationPillText}>+30m</Text>
                                                </Pressable>
                                            </View>

                                            <Text style={[styles.expandedLabel, { marginTop: 18 }]}>
                                                Notes (optional)
                                            </Text>
                                            <TextInput
                                                style={styles.notesInput}
                                                value={item.description}
                                                onChangeText={(v) => onUpdateDesc(item.id, v)}
                                                placeholder="Add intention or instructions…"
                                                placeholderTextColor={theme.colors.textSecondary}
                                                multiline
                                                accessibilityLabel={`Notes for ${item.task}`}
                                            />

                                            {item.task !== "Wake Up" && item.task !== "Sleep" && (
                                                <View style={{ flexDirection: "row", gap: 10, marginTop: 12 }}>
                                                    <Pressable
                                                        style={[styles.actionBtnSecondary, { flex: 1 }]}
                                                        onPress={() => setRecurringModalItem(item)}
                                                        accessibilityRole="button"
                                                        accessibilityLabel={`Repeat ${item.task}`}
                                                    >
                                                        <Ionicons name="repeat-outline" size={16} color={theme.colors.primary} />
                                                        <Text style={styles.actionBtnSecondaryText}>Repeat</Text>
                                                    </Pressable>
                                                    <Pressable
                                                        style={[styles.actionBtnDestructive, { flex: 1 }]}
                                                        onPress={() => {
                                                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                                            setExpandedId(null);
                                                            onRemove(item.id);
                                                        }}
                                                        accessibilityRole="button"
                                                        accessibilityLabel={`Remove ${item.task}`}
                                                    >
                                                        <Ionicons name="trash-outline" size={16} color={themeTokens.colors.danger} />
                                                        <Text style={styles.actionBtnDestructiveText}>Remove</Text>
                                                    </Pressable>
                                                </View>
                                            )}
                                        </View>
                                    )}
                                </View>
                            </View>
                        );
                    })}
                </View>

                <Pressable
                    style={[
                        styles.harmonizeBanner,
                        {
                            marginTop: 14,
                            justifyContent: "center",
                            borderStyle: "dashed",
                        },
                    ]}
                    onPress={() => {
                        Haptics.selectionAsync();
                        onOpenAddHabit();
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Add another habit"
                >
                    <Ionicons name="add-circle-outline" size={18} color={theme.colors.primary} />
                    <Text style={[styles.harmonizeTitle, { color: theme.colors.primary, marginLeft: 8 }]}>
                        Add another habit
                    </Text>
                </Pressable>
            </ScrollView>

            {/* Recurring Modal */}
            {recurringModalItem !== null && (
                <View style={[StyleSheet.absoluteFill, { zIndex: 200, elevation: 200 }]}>
                    <Pressable style={styles.previewBackdrop} onPress={() => setRecurringModalItem(null)}>
                        <KeyboardAvoidingView
                            behavior={Platform.OS === "ios" ? "padding" : undefined}
                            style={{ width: "100%", alignItems: "center", justifyContent: "center" }}
                        >
                            <Pressable style={styles.previewCard} onPress={(e) => e.stopPropagation()}>
                                <Text style={styles.previewTitle}>Repeat {recurringModalItem.task}</Text>
                                <Text style={styles.previewDescription}>
                                    Automatically repeat this habit throughout your daytime hours until sleep.
                                </Text>

                                <View style={{ width: "100%", gap: 10 }}>
                                    {[1, 2, 3, 4].map((hours) => {
                                        const times = recurringPreviews[hours] || [];
                                        const count = times.length;
                                        return (
                                            <Pressable
                                                key={hours}
                                                style={styles.recurringOptionBtn}
                                                onPress={() => {
                                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                                    onMakeRecurring(recurringModalItem.id, hours);
                                                    setRecurringModalItem(null);
                                                }}
                                                accessibilityRole="button"
                                                accessibilityLabel={`Repeat every ${hours} hour${hours > 1 ? "s" : ""}, adds ${count} sessions`}
                                            >
                                                <View style={{ flex: 1, paddingRight: 8 }}>
                                                    <Text style={styles.recurringOptionText}>
                                                        Every {hours} hour{hours > 1 ? "s" : ""}
                                                    </Text>
                                                    <Text style={styles.recurringOptionPreviewText}>
                                                        {count > 0
                                                            ? `Adds ${count} session${count > 1 ? "s" : ""}: ${times.slice(0, 3).join(", ")}${count > 3 ? "…" : ""}`
                                                            : "No daytime slots before bedtime"}
                                                    </Text>
                                                </View>
                                                <Ionicons
                                                    name="add-circle"
                                                    size={20}
                                                    color={theme.colors.primary}
                                                />
                                            </Pressable>
                                        );
                                    })}
                                </View>
                            </Pressable>
                        </KeyboardAvoidingView>
                    </Pressable>
                </View>
            )}

            <View style={styles.bottomBar}>
                <Pressable
                    style={styles.backBtn}
                    onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        onBack();
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Back to previous step"
                >
                    <Ionicons name="arrow-back" size={18} color={theme.colors.text} />
                    <Text style={styles.backBtnText}>Back</Text>
                </Pressable>
                <Pressable
                    style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
                    onPress={() => {
                        Haptics.celebrateAsync();
                        onSave();
                    }}
                    disabled={saving}
                    accessibilityRole="button"
                    accessibilityLabel={saving ? "Creating Rhythm…" : "Finish Setup"}
                >
                    <Text style={styles.saveBtnText}>
                        {saving ? "Creating Rhythm…" : "Finish Setup"}
                    </Text>
                    <Ionicons name="arrow-forward" size={18} color={theme.colors.onPrimary} />
                </Pressable>
            </View>
        </View>
    );
}

// ─── Main Setup Screen ────────────────────────────────────────────────────────
export default function SetupScreen() {
    const router = useRouter();
    const { theme } = useTheme();
    const styles = getStyles(theme);

    const [step, setStep] = useState<0 | 1 | 2 | 3 | 4>(0);
    const [saving, setSaving] = useState(false);
    const [addHabitModalVisible, setAddHabitModalVisible] = useState(false);
    const skyProgress = useSharedValue(0);
    const stepTimeEntrance = useSharedValue(0);
    const prevStepRef = useRef(0);

    useEffect(() => {
        const prev = prevStepRef.current;
        prevStepRef.current = step;

        const skyEase = Easing.bezier(0.37, 0, 0.2, 1);

        if (step === 1) {
            if (prev === 2) {
                // Going back from Sleep to Wake Up: proportional reversal from current progress
                const distance = Math.min(1, Math.max(0.25, skyProgress.value));
                skyProgress.value = withTiming(0, {
                    duration: Math.round(1500 * distance),
                    easing: skyEase,
                });
            } else {
                // Initial or entering from Welcome: start at morning and fade in smoothly
                skyProgress.value = 0;
                stepTimeEntrance.value = 0;
                stepTimeEntrance.value = withTiming(1, {
                    duration: 320,
                    easing: Easing.out(Easing.cubic),
                });
            }
        } else if (step === 2) {
            if (prev === 1) {
                // Forward from Wake Up to Sleep: cohesive celestial transition
                const distance = Math.min(1, Math.max(0.25, 1 - skyProgress.value));
                skyProgress.value = withTiming(1, {
                    duration: Math.round(1500 * distance),
                    easing: skyEase,
                });
            } else {
                // Returning from Step 3: night scene is already settled
                skyProgress.value = 1;
                stepTimeEntrance.value = 0;
                stepTimeEntrance.value = withTiming(1, {
                    duration: 320,
                    easing: Easing.out(Easing.cubic),
                });
            }
        } else if (step === 0) {
            skyProgress.value = 0;
            stepTimeEntrance.value = 0;
        } else {
            skyProgress.value = 1;
            stepTimeEntrance.value = 0;
        }
    }, [step, skyProgress, stepTimeEntrance]);

    // Android hardware back button handler
    useEffect(() => {
        const onBackPress = () => {
            if (addHabitModalVisible) {
                setAddHabitModalVisible(false);
                return true;
            }
            if (step > 0) {
                setStep((prev) => (prev - 1) as 0 | 1 | 2 | 3 | 4);
                return true;
            }
            return false;
        };

        const sub = BackHandler.addEventListener("hardwareBackPress", onBackPress);
        return () => sub.remove();
    }, [step, addHabitModalVisible]);

    // Setup draft state in setupStore
    const wakeTime = useSetupStore((s) => s.wakeTime);
    const sleepTime = useSetupStore((s) => s.sleepTime);
    const selectedTasks = useSetupStore((s) => s.selectedTasks);
    const routines = useSetupStore((s) => s.routines);
    const customActivities = useSetupStore((s) => s.customActivities);

    const setWakeTime = useSetupStore((s) => s.setWakeTime);
    const setSleepTime = useSetupStore((s) => s.setSleepTime);
    const setSelectedTasks = useSetupStore((s) => s.setSelectedTasks);
    const setRoutines = useSetupStore((s) => s.setRoutines);
    const addCustomActivity = useSetupStore((s) => s.addCustomActivity);
    const resetDraft = useSetupStore((s) => s.resetDraft);

    const [skipModalVisible, setSkipModalVisible] = useState(false);

    const saveAndExit = async (items: RoutineItem[]) => {
        setSaving(true);
        try {
            await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(items));
            await AsyncStorage.setItem(SETUP_KEY, "true");
            useSetupStore.getState().setIsSetupComplete(true);
            resetDraft();
        } catch (e) {
            console.error("Failed to save setup data", e);
            showDialog({
                title: "Setup Error",
                message: "Failed to save your routine. Please try again.",
                tone: "danger",
            });
            setSaving(false);
            return;
        }

        scheduleRoutineNotifications(items).catch((err) => {
            console.warn("Could not schedule routine notifications:", err);
        });

        setSaving(false);
        router.replace("/(tabs)");
    };

    const saveMinimal = () => {
        const minimalItems: RoutineItem[] = [
            {
                task: "Wake Up",
                description: "Start your day with a clear mind.",
                imageKey: "wakeup",
                time: wakeTime,
                id: "skip-wakeup",
                insertionOrder: 1,
                daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
                duration: 30,
            },
            {
                task: "Sleep",
                description: "Rest deeply and recharge.",
                imageKey: "sleep",
                time: sleepTime,
                id: "skip-sleep",
                insertionOrder: 2,
                daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
                duration: 30,
            },
        ];
        saveAndExit(minimalItems);
    };

    const saveWithHabits = () => {
        if (routines.length > 0) {
            handleSave();
            return;
        }

        const allTemplates = [...TEMPLATES, ...customActivities];
        const merged = mergeRoutinesWithSelection({
            existingRoutines: [],
            selectedTasks,
            allTemplates,
            wakeTime,
            sleepTime,
        });

        const wakeMin = parseToMinutes(wakeTime);
        const sorted = [...merged].sort(
            (a, b) =>
                (parseToMinutes(a.time) - wakeMin + 1440) % 1440 -
                (parseToMinutes(b.time) - wakeMin + 1440) % 1440
        );

        const itemsToSave: RoutineItem[] = sorted.map((r, idx) => ({
            id: Date.now().toString() + idx,
            task: r.task,
            description: r.description || "",
            imageKey: r.imageKey,
            time: r.time,
            duration: r.duration || 30,
            insertionOrder: idx + 1,
            daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        }));

        saveAndExit(itemsToSave);
    };

    const handleSkipAll = () => {
        setSkipModalVisible(true);
    };

    const initialBuilderBlocks = useMemo<ParsedDayBlock[]>(() => {
        return routines
            .filter((r) => {
                const lower = r.task.toLowerCase().trim();
                return lower !== "wake up" && lower !== "sleep";
            })
            .map((r) => ({
                id: r.id,
                task: r.task,
                time: r.time,
                duration: r.duration || 30,
                imageKey: r.imageKey || "star",
                description: r.description || "",
            }));
    }, [routines]);

    const handleDayBuilderComplete = (blocks: ParsedDayBlock[]) => {
        const wakeAnchor: DraftItem = {
            id: "anchor-wakeup",
            task: "Wake Up",
            description: "Start your day with a clear mind.",
            imageKey: "wakeup",
            time: wakeTime,
            duration: 10,
            daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        };
        const sleepAnchor: DraftItem = {
            id: "anchor-sleep",
            task: "Sleep",
            description: "Rest deeply and recharge.",
            imageKey: "sleep",
            time: sleepTime,
            duration: 30,
            daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        };

        const middleItems: DraftItem[] = blocks.map((b) => ({
            id: b.id,
            task: b.task,
            description: b.description || "",
            imageKey: b.imageKey,
            time: b.time,
            duration: b.duration,
            daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        }));

        const wakeMin = parseToMinutes(wakeTime);
        const sortedMiddle = [...middleItems].sort(
            (a, b) =>
                (parseToMinutes(a.time) - wakeMin + 1440) % 1440 -
                (parseToMinutes(b.time) - wakeMin + 1440) % 1440
        );

        setSelectedTasks(blocks.map((b) => b.task));
        setRoutines([wakeAnchor, ...sortedMiddle, sleepAnchor]);
        setStep(4);
    };

    const handleToggleHabitInModal = (task: string) => {
        const exists = selectedTasks.some((t) => t.toLowerCase() === task.toLowerCase());
        const nextSelected = exists
            ? selectedTasks.filter((t) => t.toLowerCase() !== task.toLowerCase())
            : [...selectedTasks, task];
        setSelectedTasks(nextSelected);

        const allTemplates = [...TEMPLATES, ...customActivities];
        const nextRoutines = mergeRoutinesWithSelection({
            existingRoutines: routines,
            selectedTasks: nextSelected,
            allTemplates,
            wakeTime,
            sleepTime,
        });
        setRoutines(nextRoutines);
    };

    const handleAddCustomInModal = (activity: ActivityTemplate) => {
        addCustomActivity(activity);
        const nextSelected = Array.from(new Set([...selectedTasks, activity.task]));
        const allTemplates = [...TEMPLATES, ...customActivities, activity];
        const nextRoutines = mergeRoutinesWithSelection({
            existingRoutines: routines,
            selectedTasks: nextSelected,
            allTemplates,
            wakeTime,
            sleepTime,
        });
        setRoutines(nextRoutines);
    };

    const updateRoutineTime = useCallback((id: string, val: string) => {
        setRoutines((prev) => {
            const next = prev.map((r) => (r.id === id ? { ...r, time: val } : r));
            const updated = next.find((r) => r.id === id);
            if (updated?.task === "Wake Up") setWakeTime(val);
            if (updated?.task === "Sleep") setSleepTime(val);
            return next;
        });
    }, [setRoutines, setWakeTime, setSleepTime]);

    const updateAllRoutines = useCallback((updated: DraftItem[]) => {
        setRoutines(updated);
    }, [setRoutines]);

    const updateRoutineDesc = (id: string, val: string) => {
        setRoutines((prev) => prev.map((r) => (r.id === id ? { ...r, description: val } : r)));
    };

    const updateRoutineDuration = (id: string, duration: number) => {
        setRoutines((prev) => prev.map((r) => (r.id === id ? { ...r, duration } : r)));
    };

    const removeItem = (id: string) => {
        const item = routines.find((r) => r.id === id);
        if (!item) return;
        const nextRoutines = routines.filter((r) => r.id !== id);
        setRoutines(nextRoutines);
        const hasOtherInstances = nextRoutines.some(
            (r) => r.task.toLowerCase().trim() === item.task.toLowerCase().trim()
        );
        if (!hasOtherInstances) {
            setSelectedTasks((prev) =>
                prev.filter((t) => t.toLowerCase().trim() !== item.task.toLowerCase().trim())
            );
        }
    };

    const handleMakeRecurring = (id: string, hoursInterval: number) => {
        if (hoursInterval <= 0) return;
        const item = routines.find((r) => r.id === id);
        if (!item) return;

        const wakeTimeMinutes = parseToMinutes(wakeTime);
        let sleepTimeMinutes = parseToMinutes(sleepTime);
        if (sleepTimeMinutes <= wakeTimeMinutes) {
            sleepTimeMinutes += 24 * 60;
        }

        let itemTimeMinutes = parseToMinutes(item.time);
        if (itemTimeMinutes < wakeTimeMinutes) {
            itemTimeMinutes += 24 * 60;
        }

        let currentTimeMinutes = itemTimeMinutes + hoursInterval * 60;
        const newItems: DraftItem[] = [];

        while (currentTimeMinutes < sleepTimeMinutes) {
            const normalizedMinutes = currentTimeMinutes % (24 * 60);
            let h = Math.floor(normalizedMinutes / 60);
            const m = normalizedMinutes % 60;
            const ampm = h >= 12 ? "PM" : "AM";

            if (h === 0) h = 12;
            else if (h > 12) h -= 12;

            const timeStr = `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")} ${ampm}`;

            newItems.push({
                ...item,
                id: `recurring-${item.task.toLowerCase().replace(/[^a-z0-9]/g, '_')}-${timeStr.replace(/[^a-z0-9]/g, '_')}`,
                time: timeStr,
            });

            currentTimeMinutes += hoursInterval * 60;
        }

        if (newItems.length > 0) {
            const wakeMin = parseToMinutes(wakeTime);
            const next = [...routines, ...newItems].sort(
                (a, b) =>
                    (parseToMinutes(a.time) - wakeMin + 1440) % 1440 -
                    (parseToMinutes(b.time) - wakeMin + 1440) % 1440
            );
            setRoutines(next);
        }
    };

    const handleSave = async () => {
        if (routines.length === 0) return;
        setSaving(true);
        const wakeMin = parseToMinutes(wakeTime);
        const sorted = [...routines].sort(
            (a, b) =>
                (parseToMinutes(a.time) - wakeMin + 1440) % 1440 -
                (parseToMinutes(b.time) - wakeMin + 1440) % 1440
        );
        const items: RoutineItem[] = sorted.map((r, idx) => ({
            ...r,
            description: r.description || "",
            id: Date.now().toString() + idx,
            insertionOrder: idx + 1,
            daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
            duration: r.duration || 30,
        }));

        await saveAndExit(items);
    };

    const progressBarAnimatedStyle = useAnimatedStyle(() => {
        'worklet';
        if (step === 0) return { backgroundColor: "transparent" };
        if (step === 1 || step === 2) {
            const bg = interpolateColor(
                skyProgress.value,
                [SKY_THEME_FROM, SKY_THEME_TO],
                ["#ECDCCE", "#1E212E"]
            );
            return { backgroundColor: bg };
        }
        return { backgroundColor: theme.colors.primarySoft };
    }, [step, skyProgress, theme.colors.primarySoft]);

    const animatedProgressWidth = useSharedValue((step / 4) * 100);
    const prevWidthStepRef = useRef(0);
    useEffect(() => {
        const prev = prevWidthStepRef.current;
        prevWidthStepRef.current = step;
        const isTimeStepSwap = (prev === 1 && step === 2) || (prev === 2 && step === 1);
        animatedProgressWidth.value = withTiming((step / 4) * 100, {
            duration: isTimeStepSwap ? 750 : 320,
            easing: isTimeStepSwap
                ? Easing.bezier(0.37, 0, 0.2, 1)
                : Easing.bezier(0.25, 0.1, 0.25, 1),
        });
    }, [step, animatedProgressWidth]);

    const progressFillAnimatedStyle = useAnimatedStyle(() => ({
        width: `${animatedProgressWidth.value}%`,
    }));

    const stepTimeEntranceStyle = useAnimatedStyle(() => ({
        opacity: stepTimeEntrance.value,
    }));

    const isTimeStep = step === 1 || step === 2;

    return (
        <SafeAreaView
            style={[
                styles.safeArea,
            ]}
        >
            <StatusBar
                style={step === 2 ? "light" : step === 1 ? "dark" : theme.isDarkMode ? "light" : "dark"}
                animated
            />
            {/* Sky Background kept mounted across steps to eliminate re-render lag */}
            <Animated.View
                style={[
                    StyleSheet.absoluteFill,
                    stepTimeEntranceStyle,
                    !isTimeStep && { display: "none" },
                ]}
                pointerEvents="none"
            >
                <SkyBackground progress={skyProgress} />
            </Animated.View>

            {step > 0 && (
                <Animated.View
                    style={[
                        styles.progressBar,
                        progressBarAnimatedStyle,
                    ]}
                >
                    <Animated.View
                        style={[
                            styles.progressFill,
                            progressFillAnimatedStyle,
                        ]}
                    />
                </Animated.View>
            )}

            {step === 0 && (
                <View style={styles.stepContainer}>
                    <StepWelcome
                        onStart={() => setStep(1)}
                        onSkip={handleSkipAll}
                    />
                </View>
            )}

            {/* StepTime (morning/sleep anchors) kept mounted to eliminate blank frames and SVG remount latency */}
            <Animated.View
                style={[
                    styles.stepContainer,
                    stepTimeEntranceStyle,
                    !isTimeStep && { display: "none" },
                ]}
                pointerEvents={isTimeStep ? "auto" : "none"}
                accessibilityElementsHidden={!isTimeStep}
                importantForAccessibility={isTimeStep ? "auto" : "no-hide-descendants"}
            >
                <StepTime
                    mode={step >= 2 ? "night" : "day"}
                    wakeTime={wakeTime}
                    sleepTime={sleepTime}
                    onUpdateWake={setWakeTime}
                    onUpdateSleep={setSleepTime}
                    onNext={() => {
                        if (step === 1) {
                            setStep(2);
                        } else {
                            if (wakeTime.trim().toLowerCase() === sleepTime.trim().toLowerCase()) {
                                showDialog({
                                    title: "Identical Times",
                                    message: "Your wake time and sleep time cannot be the same. Please set a restorative sleep window.",
                                    tone: "warning",
                                });
                                return;
                            }
                            setStep(3);
                        }
                    }}
                    onBack={() => {
                        if (step === 1) setStep(0);
                        else setStep(1);
                    }}
                    onSkip={handleSkipAll}
                    skyProgress={skyProgress}
                />
            </Animated.View>

            {step === 3 && (
                <Animated.View key="setup-step-3" entering={FadeIn.duration(200)} style={styles.stepContainer}>
                    <StepDayBuilder
                        wakeTime={wakeTime}
                        sleepTime={sleepTime}
                        initialBlocks={initialBuilderBlocks}
                        onComplete={handleDayBuilderComplete}
                        onBack={() => setStep(2)}
                        onSkip={handleSkipAll}
                    />
                </Animated.View>
            )}

            {step === 4 && (
                <Animated.View key="setup-step-4" entering={FadeIn.duration(200)} style={styles.stepContainer}>
                    <StepTimes
                        routines={routines}
                        wakeTime={wakeTime}
                        sleepTime={sleepTime}
                        onUpdateTime={updateRoutineTime}
                        onUpdateRoutines={updateAllRoutines}
                        onUpdateDesc={updateRoutineDesc}
                        onUpdateDuration={updateRoutineDuration}
                        onRemove={removeItem}
                        onMakeRecurring={handleMakeRecurring}
                        onOpenAddHabit={() => setAddHabitModalVisible(true)}
                        onSave={handleSave}
                        onBack={() => setStep(3)}
                        onSkip={handleSkipAll}
                        saving={saving}
                    />
                    <AddHabitModal
                        visible={addHabitModalVisible}
                        selectedTasks={selectedTasks}
                        customActivities={customActivities}
                        onToggleTask={handleToggleHabitInModal}
                        onAddCustom={handleAddCustomInModal}
                        onClose={() => setAddHabitModalVisible(false)}
                    />
                </Animated.View>
            )}

            {/* Skip Confirmation Modal */}
            <Modal
                visible={skipModalVisible}
                transparent
                animationType="fade"
                onRequestClose={() => setSkipModalVisible(false)}
            >
                <Pressable
                    style={styles.skipModalBackdrop}
                    onPress={() => setSkipModalVisible(false)}
                >
                    <Pressable style={styles.skipModalCard} onPress={(e) => e.stopPropagation()}>
                        <View style={styles.skipModalIconWrap}>
                            <Ionicons
                                name={selectedTasks.length > 0 ? "sparkles-outline" : "information-circle-outline"}
                                size={28}
                                color={theme.colors.primary}
                            />
                        </View>

                        <Text style={styles.skipModalTitle}>
                            {selectedTasks.length > 0 ? "Save Selected Habits?" : "Skip Setup?"}
                        </Text>
                        <Text style={styles.skipModalSubtitle}>
                            {selectedTasks.length > 0
                                ? `You've selected ${selectedTasks.length} habit${
                                      selectedTasks.length > 1 ? "s" : ""
                                  }. Would you like to keep them in your schedule or start with just your wake and sleep anchors?`
                                : `We'll set up your daily rhythm with Wake Up (${wakeTime}) and Sleep (${sleepTime}). You can customize anytime.`}
                        </Text>

                        <View style={styles.skipModalActions}>
                            {selectedTasks.length > 0 ? (
                                <>
                                    <Pressable
                                        style={styles.skipModalPrimaryBtn}
                                        onPress={() => {
                                            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                                            setSkipModalVisible(false);
                                            saveWithHabits();
                                        }}
                                        accessibilityRole="button"
                                        accessibilityLabel="Save with habits"
                                    >
                                        <Text style={styles.skipModalPrimaryBtnText}>
                                            Save With Habits
                                        </Text>
                                    </Pressable>

                                    <Pressable
                                        style={styles.skipModalSecondaryBtn}
                                        onPress={() => {
                                            Haptics.warningAsync();
                                            setSkipModalVisible(false);
                                            saveMinimal();
                                        }}
                                        accessibilityRole="button"
                                        accessibilityLabel="Discard habits and keep anchors only"
                                    >
                                        <Text style={styles.skipModalSecondaryBtnText}>
                                            Discard (Anchors Only)
                                        </Text>
                                    </Pressable>
                                </>
                            ) : (
                                <Pressable
                                    style={styles.skipModalPrimaryBtn}
                                    onPress={() => {
                                        Haptics.softAsync();
                                        setSkipModalVisible(false);
                                        saveMinimal();
                                    }}
                                    accessibilityRole="button"
                                    accessibilityLabel="Confirm skip setup"
                                >
                                    <Text style={styles.skipModalPrimaryBtnText}>
                                        Yes, Skip Setup
                                    </Text>
                                </Pressable>
                            )}

                            <Pressable
                                style={styles.skipModalCancelBtn}
                                onPress={() => setSkipModalVisible(false)}
                                accessibilityRole="button"
                                accessibilityLabel="Keep editing setup"
                            >
                                <Text style={styles.skipModalCancelText}>Keep Editing</Text>
                            </Pressable>
                        </View>
                    </Pressable>
                </Pressable>
            </Modal>
        </SafeAreaView>
    );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const getStyles = (theme: Theme) =>
    StyleSheet.create({
        safeArea: {
            flex: 1,
            backgroundColor: theme.colors.background,
        },
        stepContainer: {
            flex: 1,
        },

        progressBar: {
            height: 4,
            marginHorizontal: 22,
            marginTop: 8,
            marginBottom: 6,
            borderRadius: 2,
            backgroundColor: theme.colors.primarySoft,
            overflow: "hidden",
        },
        progressFill: {
            height: 4,
            backgroundColor: theme.colors.primary,
            borderRadius: 2,
        },

        // ─── Common Step Header ──────────────────
        stepHeader: {
            paddingHorizontal: 22,
            paddingTop: Platform.OS === "android" ? 16 : 14,
            paddingBottom: 8,
        },
        headerTop: {
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            minHeight: 32,
            marginBottom: 6,
        },
        stepEyebrow: {
            fontSize: themeTokens.fonts.size.xs,
            lineHeight: 16,
            fontFamily: theme.fonts.bold,
            color: theme.colors.primary,
            letterSpacing: 1.2,
            textTransform: "uppercase",
        },
        skipBtn: {
            justifyContent: "center",
        },
        skipText: {
            fontSize: themeTokens.fonts.size.sm,
            lineHeight: 18,
            fontFamily: theme.fonts.medium,
            color: theme.colors.textSecondary,
        },
        stepTitle: {
            fontSize: themeTokens.fonts.size.display,
            fontFamily: theme.fonts.bold,
            color: theme.colors.text,
            lineHeight: 30,
            marginBottom: 2,
        },
        stepSubtitle: {
            fontSize: 13,
            fontFamily: theme.fonts.regular,
            color: theme.colors.textSecondary,
            lineHeight: 17,
        },

        // ─── Notification Primer Card (Step 4) ───
        notificationPrimerCard: {
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            backgroundColor: theme.colors.surface,
            paddingVertical: 10,
            paddingHorizontal: 14,
            borderRadius: 14,
            borderWidth: 1.5,
            borderColor: theme.colors.border,
            marginBottom: 12,
        },
        notificationPrimerIconWrap: {
            width: 34,
            height: 34,
            borderRadius: 10,
            backgroundColor: theme.colors.primarySoft,
            alignItems: "center",
            justifyContent: "center",
        },
        notificationPrimerTitle: {
            fontSize: 13,
            fontFamily: theme.fonts.bold,
            color: theme.colors.text,
            marginBottom: 1,
        },
        notificationPrimerDesc: {
            fontSize: 11.5,
            fontFamily: theme.fonts.regular,
            color: theme.colors.textSecondary,
            lineHeight: 15,
        },

        // ─── Schedule Overflow Banner ───────────
        overflowBanner: {
            flexDirection: "row",
            alignItems: "flex-start",
            backgroundColor: theme.isDarkMode ? "#2A1810" : "#FFF7ED",
            borderRadius: 16,
            borderWidth: 1.5,
            borderColor: theme.isDarkMode ? "#9A3412" : "#FDBA74",
            paddingVertical: 12,
            paddingHorizontal: 14,
            marginTop: 14,
            marginBottom: 4,
            gap: 10,
        },
        overflowIconWrap: {
            width: 32,
            height: 32,
            borderRadius: 16,
            backgroundColor: theme.isDarkMode ? "#431407" : "#FFEDD5",
            alignItems: "center",
            justifyContent: "center",
            marginTop: 1,
        },
        overflowTitle: {
            fontSize: 13.5,
            fontFamily: theme.fonts.bold,
            color: theme.isDarkMode ? "#FED7AA" : "#9A3412",
            letterSpacing: -0.2,
        },
        overflowSub: {
            fontSize: 11.5,
            fontFamily: theme.fonts.regular,
            color: theme.isDarkMode ? "#FDBA74" : "#C2410C",
            marginTop: 2,
            lineHeight: 16,
        },

        // ─── Harmonize Overlaps Banner ───────────
        harmonizeBanner: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            backgroundColor: theme.colors.surface,
            borderRadius: 16,
            borderWidth: 1.5,
            borderColor: theme.colors.border,
            paddingVertical: 12,
            paddingHorizontal: 14,
            marginBottom: 16,
            gap: 10,
        },
        harmonizeLeft: {
            flex: 1,
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
        },
        harmonizeIconWrap: {
            width: 32,
            height: 32,
            borderRadius: 16,
            backgroundColor: theme.colors.primarySoft,
            alignItems: "center",
            justifyContent: "center",
        },
        harmonizeTitle: {
            fontSize: 13.5,
            fontFamily: theme.fonts.bold,
            color: theme.colors.text,
            letterSpacing: -0.2,
        },
        harmonizeSub: {
            fontSize: 11.5,
            fontFamily: theme.fonts.regular,
            color: theme.colors.textSecondary,
            marginTop: 1,
        },
        harmonizeBtn: {
            backgroundColor: theme.colors.primary,
            paddingVertical: 7,
            paddingHorizontal: 14,
            borderRadius: 12,
        },
        harmonizeBtnText: {
            fontSize: 12,
            fontFamily: theme.fonts.bold,
            color: theme.colors.onPrimary,
        },

        // ─── Timeline (Step 4) ───────────────────
        timeline: {
            paddingLeft: 4,
        },
        timelineRow: {
            flexDirection: "row",
            marginBottom: 12,
        },
        timelineConnector: {
            width: 28,
            alignItems: "center",
            paddingTop: 18,
        },
        timelineDot: {
            width: 10,
            height: 10,
            borderRadius: 5,
            backgroundColor: theme.colors.primary,
        },
        timelineLine: {
            flex: 1,
            width: 2,
            backgroundColor: theme.colors.primarySoft,
            marginTop: 4,
            minHeight: 40,
        },
        timelineCard: {
            flex: 1,
            backgroundColor: theme.colors.surface,
            borderRadius: 18,
            borderWidth: 1.5,
            borderColor: theme.colors.border,
            overflow: "hidden",
        },
        timelineCardOpen: {
            borderColor: theme.colors.primary,
        },
        timelineCardConflict: {
            borderColor: theme.isDarkMode ? "#B45309" : "#F59E0B",
        },
        conflictBadge: {
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
            backgroundColor: theme.isDarkMode ? "#2D1E0F" : "#FEF3C7",
            paddingHorizontal: 7,
            paddingVertical: 2,
            borderRadius: 8,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: theme.isDarkMode ? "#78350F" : "#FCD34D",
        },
        conflictBadgeText: {
            fontSize: 10.5,
            fontFamily: theme.fonts.bold,
            color: theme.isDarkMode ? "#FCD34D" : "#92400E",
        },
        conflictDetailCard: {
            flexDirection: "row",
            alignItems: "flex-start",
            gap: 10,
            backgroundColor: theme.isDarkMode ? "#24170A" : "#FFFBEB",
            borderWidth: 1,
            borderColor: theme.isDarkMode ? "#78350F" : "#FDE68A",
            padding: 12,
            borderRadius: 12,
            marginBottom: 14,
        },
        conflictDetailTitle: {
            fontSize: 12,
            fontFamily: theme.fonts.bold,
            color: theme.isDarkMode ? "#FCD34D" : "#92400E",
            marginBottom: 2,
        },
        conflictDetailText: {
            fontSize: 11.5,
            fontFamily: theme.fonts.regular,
            color: theme.isDarkMode ? "#FDE68A" : "#B45309",
            lineHeight: 16,
        },
        timelineCardTop: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            padding: 14,
        },
        timelineCardLeft: {
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            flex: 1,
        },
        timelineCardIconWrap: {
            width: 40,
            height: 40,
            borderRadius: 12,
            backgroundColor: theme.colors.primarySoft,
            alignItems: "center",
            justifyContent: "center",
        },
        timelineTask: {
            fontSize: 14,
            fontFamily: theme.fonts.bold,
            color: theme.colors.text,
            marginBottom: 2,
        },
        timelineTime: {
            fontSize: 12,
            fontFamily: theme.fonts.medium,
            color: theme.colors.textSecondary,
        },
        timelineDurationDot: {
            fontSize: 12,
            color: theme.colors.textSecondary,
        },
        timelineDurationText: {
            fontSize: 12,
            fontFamily: theme.fonts.medium,
            color: theme.colors.primaryText,
        },
        timelineCardRight: {
            paddingLeft: 8,
        },
        timelineExpanded: {
            paddingHorizontal: 14,
            paddingBottom: 14,
        },
        expandedDivider: {
            height: 1,
            backgroundColor: theme.colors.divider,
            marginBottom: 12,
        },
        expandedLabel: {
            fontSize: 11,
            fontFamily: theme.fonts.bold,
            color: theme.colors.textSecondary,
            marginBottom: 8,
            textTransform: "uppercase",
            letterSpacing: 0.8,
        },
        timePickerWrap: {
            alignItems: "center",
            backgroundColor: theme.colors.surfaceMuted,
            borderRadius: 14,
            paddingVertical: 6,
        },
        durationPillsRow: {
            flexDirection: "row",
            gap: 8,
            marginBottom: 4,
        },
        durationPill: {
            flex: 1,
            height: 36,
            borderRadius: 10,
            backgroundColor: theme.colors.surfaceMuted,
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 1,
            borderColor: theme.colors.border,
        },
        durationPillActive: {
            backgroundColor: theme.colors.primary,
            borderColor: theme.colors.primary,
        },
        durationPillText: {
            fontSize: 12,
            fontFamily: theme.fonts.bold,
            color: theme.colors.textSecondary,
        },
        durationPillTextActive: {
            color: "#FFFFFF",
        },
        notesInput: {
            backgroundColor: theme.colors.surfaceMuted,
            borderRadius: 12,
            paddingHorizontal: 12,
            paddingVertical: 10,
            fontSize: 13,
            fontFamily: theme.fonts.regular,
            color: theme.colors.text,
            borderWidth: 1,
            borderColor: theme.colors.border,
            minHeight: 52,
        },
        actionBtnSecondary: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            height: 40,
            borderRadius: 12,
            backgroundColor: theme.colors.primarySoft,
        },
        actionBtnSecondaryText: {
            fontSize: 13,
            fontFamily: theme.fonts.bold,
            color: theme.colors.primaryText,
        },
        actionBtnDestructive: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            height: 40,
            borderRadius: 12,
            backgroundColor: theme.colors.dangerSoft,
        },
        actionBtnDestructiveText: {
            fontSize: themeTokens.fonts.size.sm - 1,
            fontFamily: theme.fonts.bold,
            color: theme.colors.danger,
        },

        // ─── Modal & Preview ─────────────────────
        previewBackdrop: {
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
            backgroundColor: "rgba(0,0,0,0.45)",
        },
        previewCard: {
            width: "100%",
            maxWidth: 340,
            backgroundColor: theme.colors.surface,
            borderRadius: 24,
            padding: 24,
            alignItems: "center",
            borderWidth: 1.5,
            borderColor: theme.colors.border,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 6 },
            shadowOpacity: 0.1,
            shadowRadius: 12,
            elevation: 4,
        },
        previewTitle: {
            fontSize: 20,
            fontFamily: theme.fonts.bold,
            color: theme.colors.text,
            marginBottom: 6,
            textAlign: "center",
        },
        previewDescription: {
            fontSize: 14,
            fontFamily: theme.fonts.regular,
            color: theme.colors.textSecondary,
            textAlign: "center",
            lineHeight: 20,
            marginBottom: 18,
        },
        recurringOptionBtn: {
            width: "100%",
            paddingVertical: 12,
            paddingHorizontal: 16,
            borderRadius: 14,
            backgroundColor: theme.colors.surfaceMuted,
            borderWidth: 1,
            borderColor: theme.colors.border,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
        },
        recurringOptionText: {
            fontSize: 14,
            fontFamily: theme.fonts.bold,
            color: theme.colors.text,
            marginBottom: 2,
        },
        recurringOptionPreviewText: {
            fontSize: 11.5,
            fontFamily: theme.fonts.regular,
            color: theme.colors.textSecondary,
        },

        // ─── Bottom Navigation Bar ───────────────
        bottomBar: {
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            paddingHorizontal: 20,
            paddingTop: 10,
            paddingBottom: 14,
            backgroundColor: theme.colors.surface,
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: theme.colors.divider,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: -2 },
            shadowOpacity: 0.05,
            shadowRadius: 6,
            elevation: 4,
        },
        backBtn: {
            height: 56,
            paddingHorizontal: 24,
            borderRadius: 22,
            backgroundColor: theme.colors.surface,
            borderWidth: 1,
            borderColor: theme.colors.border,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
        },
        backBtnText: {
            fontSize: 16,
            fontFamily: theme.fonts.bold,
            color: theme.colors.text,
        },
        saveBtn: {
            flex: 1,
            height: 56,
            borderRadius: 22,
            backgroundColor: theme.colors.primary,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            shadowColor: theme.colors.primary,
            shadowOffset: { width: 0, height: 6 },
            shadowOpacity: 0.35,
            shadowRadius: 12,
            elevation: 6,
        },
        saveBtnDisabled: {
            opacity: 0.6,
        },
        saveBtnText: {
            fontSize: 17,
            fontFamily: theme.fonts.bold,
            color: theme.colors.onPrimary,
        },

        // ─── Skip Confirmation Modal ─────────────
        skipModalBackdrop: {
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.55)",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
        },
        skipModalCard: {
            width: "100%",
            maxWidth: 360,
            backgroundColor: theme.colors.surface,
            borderRadius: 24,
            padding: 24,
            alignItems: "center",
            borderWidth: 1,
            borderColor: theme.colors.border,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.18,
            shadowRadius: 16,
            elevation: 8,
        },
        skipModalIconWrap: {
            width: 56,
            height: 56,
            borderRadius: 20,
            backgroundColor: theme.colors.primarySoft,
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 16,
        },
        skipModalTitle: {
            fontSize: 20,
            fontFamily: theme.fonts.bold,
            color: theme.colors.text,
            textAlign: "center",
            marginBottom: 8,
        },
        skipModalSubtitle: {
            fontSize: 14,
            fontFamily: theme.fonts.regular,
            color: theme.colors.textSecondary,
            textAlign: "center",
            lineHeight: 20,
            marginBottom: 20,
        },
        skipModalActions: {
            width: "100%",
            gap: 10,
        },
        skipModalPrimaryBtn: {
            width: "100%",
            height: 48,
            borderRadius: 14,
            backgroundColor: theme.colors.primary,
            alignItems: "center",
            justifyContent: "center",
        },
        skipModalPrimaryBtnText: {
            fontSize: 14,
            fontFamily: theme.fonts.bold,
            color: theme.colors.onPrimary,
        },
        skipModalSecondaryBtn: {
            width: "100%",
            height: 46,
            borderRadius: 14,
            backgroundColor: theme.colors.surfaceMuted,
            borderWidth: 1,
            borderColor: theme.colors.border,
            alignItems: "center",
            justifyContent: "center",
        },
        skipModalSecondaryBtnText: {
            fontSize: 13.5,
            fontFamily: theme.fonts.bold,
            color: theme.colors.textSecondary,
        },
        skipModalCancelBtn: {
            width: "100%",
            height: 40,
            alignItems: "center",
            justifyContent: "center",
            marginTop: 2,
        },
        skipModalCancelText: {
            fontSize: 13,
            fontFamily: theme.fonts.medium,
            color: theme.colors.textSecondary,
        },
    });
