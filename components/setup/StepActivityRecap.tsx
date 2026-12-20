import React, { useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../../context/ThemeContext";
import { themeTokens } from "../../constants/themeTokens";
import * as Haptics from "../../utils/haptics";
import { getRoutineIcon } from "../../utils/utils";
import { formatDuration } from "../../utils/timeMath";
import {
    DayIndex,
    DraftActivity,
    minutesToTime12h,
    timeStrToMinutes,
} from "../../utils/setupDraft";
import { AppSwitch } from "../ui/AppSwitch";
import { Button } from "../ui/Button";
import { ModalSheet } from "../ui/ModalSheet";
import { TimePicker } from "../ui/TimePicker";
import { SetupBottomBar } from "./SetupBottomBar";
import { SetupStepHeader } from "./SetupStepHeader";
import { getSetupCardShadow, getSetupTaskAccent } from "./setupStyles";
import { G2View } from "../ui/G2View";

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
    const [editSheet, setEditSheet] = useState<"days" | "time" | "variation" | null>(null);
    const [sheetSlotIdx, setSheetSlotIdx] = useState(0);
    const [sheetTimeTab, setSheetTimeTab] = useState<"start" | "end">("start");

    const primarySlot = activity.slots[0];
    const allDays = Array.from(new Set(activity.slots.flatMap((s) => s.days)));
    const primaryDaysLabel = allDays.length > 0 ? formatDaysList(allDays) : "Not set";
    const primaryStart = primarySlot?.start ?? 9 * 60;
    const primaryDuration = primarySlot?.duration ?? 60;
    const primaryEnd = (primaryStart + primaryDuration) % 1440;
    const primaryTimeLabel = `${minutesToTime12h(primaryStart)} → ${minutesToTime12h(primaryEnd)}`;
    const taskAccent = getSetupTaskAccent(theme, activity.imageKey, activity.title);
    const accentColor = taskAccent.text;
    const softTint = taskAccent.soft;
    const actColor = taskAccent.text;
    const iconName = getRoutineIcon(activity.imageKey);
    const WEEK_PILLS: { day: DayIndex; label: string }[] = [
        { day: 1, label: "M" },
        { day: 2, label: "T" },
        { day: 3, label: "W" },
        { day: 4, label: "T" },
        { day: 5, label: "F" },
        { day: 6, label: "S" },
        { day: 0, label: "S" },
    ];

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

    const actIcon = getRoutineIcon(activity.imageKey || "checkmark-circle-outline");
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
                    title="Does this look right?"
                    icon={actIcon}
                    accentColor={actColor}
                    accentSoftColor={softTint}
                    gradientHero={false}
                    onSkip={() => {
                        Haptics.softAsync();
                        onSkipAll();
                    }}
                    skipLabel="Skip All"
                />

                <G2View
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
                        colors={[softTint, theme.colors.surface]}
                        locations={[0, 1]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.recapGradient}
                    >
                        <View style={styles.recapHeader}>
                            <View style={styles.recapTitleRow}>
                                <G2View style={[styles.recapIconSquircle, { backgroundColor: softTint }]}>
                                    <Ionicons name={iconName} size={22} color={accentColor} />
                                </G2View>
                                <View style={{ flex: 1, gap: 2 }}>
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
                                            styles.recapSubtitle,
                                            { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium },
                                        ]}
                                    >
                                        {allDays.length === 7
                                            ? "Every day"
                                            : `${allDays.length} ${allDays.length === 1 ? "day" : "days"} a week`}
                                    </Text>
                                </View>
                            </View>
                            <View
                                style={[
                                    styles.durationBadge,
                                    {
                                        backgroundColor: theme.colors.surface,
                                        borderColor: taskAccent.text,
                                    },
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.durationBadgeText,
                                        { color: taskAccent.text, fontFamily: theme.fonts.bold },
                                    ]}
                                >
                                    {formatDuration(primaryDuration)}
                                </Text>
                            </View>
                        </View>

                        {activity.updatedFromSpeech && (
                            <View
                                style={[
                                    styles.speechBadge,
                                    { backgroundColor: theme.colors.surface, alignSelf: "flex-start" },
                                ]}
                            >
                                <Ionicons name="mic-outline" size={12} color={taskAccent.text} />
                                <Text
                                    style={{
                                        color: taskAccent.text,
                                        fontFamily: theme.fonts.bold,
                                        fontSize: 11,
                                    }}
                                >
                                    Updated from speech
                                </Text>
                            </View>
                        )}

                        {/* Single-line Time Bar(s) + 7-Day Strip */}
                        <G2View
                            style={[
                                styles.recapInfoCard,
                                {
                                    backgroundColor: theme.colors.surface,
                                    borderColor: theme.colors.divider,
                                },
                            ]}
                        >
                            {activity.slots.map((slot, idx) => {
                                const slotEnd = (slot.start + slot.duration) % 1440;
                                const slotTimeLabel = `${minutesToTime12h(slot.start)} → ${minutesToTime12h(slotEnd)}`;
                                return (
                                    <React.Fragment key={slot.id ?? idx}>
                                        {idx > 0 && (
                                            <View
                                                style={[
                                                    styles.innerDivider,
                                                    { backgroundColor: theme.colors.divider },
                                                ]}
                                            />
                                        )}
                                        <View style={styles.timeLineRow}>
                                            <G2View
                                                style={[
                                                    styles.metaIconBadge,
                                                    { backgroundColor: taskAccent.soft },
                                                ]}
                                            >
                                                <Ionicons
                                                    name="time-outline"
                                                    size={14}
                                                    color={taskAccent.text}
                                                />
                                            </G2View>
                                            <View style={styles.timeLineContent}>
                                                <Text
                                                    numberOfLines={1}
                                                    adjustsFontSizeToFit
                                                    minimumFontScale={0.85}
                                                    style={[
                                                        styles.timeRangeText,
                                                        {
                                                            color: theme.colors.text,
                                                            fontFamily: theme.fonts.bold,
                                                        },
                                                    ]}
                                                >
                                                    {slotTimeLabel}
                                                </Text>
                                                {activity.slots.length > 1 && (
                                                    <Text
                                                        style={[
                                                            styles.slotMetaSubtext,
                                                            {
                                                                color: theme.colors.textSecondary,
                                                                fontFamily: theme.fonts.medium,
                                                            },
                                                        ]}
                                                    >
                                                        {formatDaysList(slot.days)} · {formatDuration(slot.duration)}
                                                    </Text>
                                                )}
                                            </View>
                                        </View>
                                    </React.Fragment>
                                );
                            })}

                            <View style={[styles.innerDivider, { backgroundColor: theme.colors.divider }]} />

                            {/* Visual 7-Day Strip */}
                            <View style={styles.weekDotsRow}>
                                {WEEK_PILLS.map((d) => {
                                    const active = allDays.includes(d.day);
                                    return (
                                        <G2View
                                            key={d.day}
                                            style={[
                                                styles.weekDot,
                                                {
                                                    backgroundColor: active
                                                        ? taskAccent.fill
                                                        : theme.colors.surfaceMuted,
                                                },
                                            ]}
                                        >
                                            <Text
                                                style={[
                                                    styles.weekDotText,
                                                    {
                                                        color: active
                                                            ? taskAccent.onFill
                                                            : theme.colors.textSecondary,
                                                        fontFamily: active
                                                            ? theme.fonts.bold
                                                            : theme.fonts.medium,
                                                    },
                                                ]}
                                            >
                                                {d.label}
                                            </Text>
                                        </G2View>
                                    );
                                })}
                            </View>
                        </G2View>

                        {uncertainFields.length > 0 && (
                            <G2View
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
                            </G2View>
                        )}
                    </LinearGradient>
                </G2View>

                {/* Grouped Settings-Style Card: Flexibility + Edit Links */}
                <G2View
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
                        <G2View
                            style={[
                                styles.iconTile,
                                { backgroundColor: theme.colors.surfaceMuted },
                            ]}
                        >
                            <Ionicons
                                name="swap-horizontal-outline"
                                size={18}
                                color={theme.colors.textSecondary}
                            />
                        </G2View>
                        <View style={{ flex: 1, gap: 2 }}>
                            <Text
                                numberOfLines={1}
                                style={{
                                    color: theme.colors.text,
                                    fontFamily: theme.fonts.bold,
                                    fontSize: 14,
                                }}
                            >
                                Flexible time
                            </Text>
                            <Text
                                numberOfLines={1}
                                style={{
                                    color: theme.colors.textSecondary,
                                    fontFamily: theme.fonts.regular,
                                    fontSize: 12,
                                }}
                            >
                                {isFlexible
                                    ? "Shifts around clashes"
                                    : "Locked to this time"}
                            </Text>
                        </View>
                        <AppSwitch
                            value={isFlexible}
                            trackColor={{
                                false: theme.colors.switchTrackOff,
                                true: taskAccent.fill,
                            }}
                            onValueChange={(val) => {
                                onUpdateActivity({
                                    ...activity,
                                    flexibility: val ? "flexible" : "fixed",
                                });
                            }}
                        />
                    </View>

                    <Pressable
                        onPress={() => {
                            Haptics.selectionAsync();
                            setSheetSlotIdx(0);
                            setEditSheet("days");
                        }}
                        style={({ pressed }) => [
                            styles.settingsRow,
                            {
                                borderBottomWidth: StyleSheet.hairlineWidth,
                                borderBottomColor: theme.colors.divider,
                                opacity: pressed ? 0.7 : 1,
                            },
                        ]}
                    >
                        <G2View
                            style={[
                                styles.iconTile,
                                { backgroundColor: theme.colors.surfaceMuted },
                            ]}
                        >
                            <Ionicons
                                name="calendar-outline"
                                size={18}
                                color={theme.colors.textSecondary}
                            />
                        </G2View>
                        <Text
                            numberOfLines={1}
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
                            {primaryDaysLabel.length <= 16
                                ? primaryDaysLabel
                                : `${allDays.length} days/wk`}
                        </Text>
                        <Ionicons
                            name="chevron-forward"
                            size={16}
                            color={theme.colors.textSecondary}
                        />
                    </Pressable>

                    <Pressable
                        onPress={() => {
                            Haptics.selectionAsync();
                            setSheetSlotIdx(0);
                            setSheetTimeTab("start");
                            setEditSheet("time");
                        }}
                        style={({ pressed }) => [
                            styles.settingsRow,
                            {
                                borderBottomWidth: StyleSheet.hairlineWidth,
                                borderBottomColor: theme.colors.divider,
                                opacity: pressed ? 0.7 : 1,
                            },
                        ]}
                    >
                        <G2View
                            style={[
                                styles.iconTile,
                                { backgroundColor: theme.colors.surfaceMuted },
                            ]}
                        >
                            <Ionicons
                                name="time-outline"
                                size={18}
                                color={theme.colors.textSecondary}
                            />
                        </G2View>
                        <Text
                            numberOfLines={1}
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
                            {activity.slots.length > 1
                                ? `${activity.slots.length} time slots`
                                : primaryTimeLabel}
                        </Text>
                        <Ionicons
                            name="chevron-forward"
                            size={16}
                            color={theme.colors.textSecondary}
                        />
                    </Pressable>

                    <Pressable
                        onPress={() => {
                            Haptics.selectionAsync();
                            setSheetSlotIdx(0);
                            setSheetTimeTab("start");
                            setEditSheet("variation");
                        }}
                        style={({ pressed }) => [
                            styles.settingsRow,
                            { opacity: pressed ? 0.7 : 1 },
                        ]}
                    >
                        <G2View
                            style={[
                                styles.iconTile,
                                { backgroundColor: theme.colors.surfaceMuted },
                            ]}
                        >
                            <Ionicons
                                name="options-outline"
                                size={18}
                                color={theme.colors.textSecondary}
                            />
                        </G2View>
                        <Text
                            numberOfLines={1}
                            style={[
                                styles.rowLabel,
                                { flex: 1, color: theme.colors.text, fontFamily: theme.fonts.medium },
                            ]}
                        >
                            Day variations
                        </Text>
                        <Ionicons
                            name="chevron-forward"
                            size={16}
                            color={theme.colors.textSecondary}
                        />
                    </Pressable>
                </G2View>
            </ScrollView>

            <SetupBottomBar
                onBack={onBack}
                onNext={handleConfirm}
                nextLabel="Looks right"
                nextIcon={<Ionicons name="checkmark" size={18} color={taskAccent.onFill} />}
                accentColor={taskAccent.fill}
                accentTextColor={taskAccent.onFill}
            />

            {/* Inline Edit Days Sheet */}
            <ModalSheet
                visible={editSheet === "days"}
                onClose={() => setEditSheet(null)}
                title={`Edit days · ${activity.title}`}
            >
                {(() => {
                    const safeIdx = Math.min(sheetSlotIdx, Math.max(0, activity.slots.length - 1));
                    const activeSlot = activity.slots[safeIdx];
                    if (!activeSlot) return null;
                    return (
                        <View style={styles.sheetBody}>
                            {activity.slots.length > 1 && (
                                <View style={styles.sheetSlotRow}>
                                    {activity.slots.map((s, idx) => {
                                        const selected = idx === safeIdx;
                                        return (
                                            <Pressable
                                                key={s.id ?? idx}
                                                onPress={() => {
                                                    Haptics.selectionAsync();
                                                    setSheetSlotIdx(idx);
                                                }}
                                                style={[
                                                    styles.sheetSlotPill,
                                                    {
                                                        backgroundColor: selected
                                                            ? taskAccent.fill
                                                            : theme.colors.surfaceMuted,
                                                    },
                                                ]}
                                            >
                                                <Text
                                                    style={{
                                                        color: selected
                                                            ? taskAccent.onFill
                                                            : theme.colors.textSecondary,
                                                        fontFamily: theme.fonts.bold,
                                                        fontSize: 12,
                                                    }}
                                                >
                                                    Slot {idx + 1} · {formatDaysList(s.days)}
                                                </Text>
                                            </Pressable>
                                        );
                                    })}
                                </View>
                            )}

                            <View style={styles.sheetDaysRow}>
                                {WEEK_PILLS.map((d) => {
                                    const active = activeSlot.days.includes(d.day);
                                    return (
                                        <Pressable
                                            key={d.day}
                                            onPress={() => {
                                                Haptics.selectionAsync();
                                                const nextDays = active
                                                    ? activeSlot.days.filter((x) => x !== d.day)
                                                    : [...activeSlot.days, d.day];
                                                if (nextDays.length === 0) return;
                                                onUpdateActivity({
                                                    ...activity,
                                                    slots: activity.slots.map((s, idx) =>
                                                        idx === safeIdx ? { ...s, days: nextDays } : s
                                                    ),
                                                });
                                            }}
                                            style={({ pressed }) => [
                                                styles.sheetDayTile,
                                                {
                                                    backgroundColor: active
                                                        ? taskAccent.soft
                                                        : theme.colors.surface,
                                                    borderColor: active
                                                        ? taskAccent.text
                                                        : theme.colors.divider,
                                                },
                                                pressed && { transform: [{ translateY: 2 }] },
                                            ]}
                                        >
                                            <Text
                                                style={{
                                                    color: active
                                                        ? taskAccent.text
                                                        : theme.colors.text,
                                                    fontFamily: theme.fonts.bold,
                                                    fontSize: 14,
                                                }}
                                            >
                                                {d.label}
                                            </Text>
                                        </Pressable>
                                    );
                                })}
                            </View>

                            <Button
                                title="Done"
                                variant="primary"
                                size="lg"
                                fullWidth
                                style={{ backgroundColor: taskAccent.fill }}
                                textStyle={{ color: taskAccent.onFill }}
                                onPress={() => setEditSheet(null)}
                            />
                        </View>
                    );
                })()}
            </ModalSheet>

            {/* Inline Edit Time Sheet */}
            <ModalSheet
                visible={editSheet === "time"}
                onClose={() => setEditSheet(null)}
                title={`Edit time · ${activity.title}`}
            >
                {(() => {
                    const safeIdx = Math.min(sheetSlotIdx, Math.max(0, activity.slots.length - 1));
                    const activeSlot = activity.slots[safeIdx];
                    if (!activeSlot) return null;
                    const slotEnd = (activeSlot.start + activeSlot.duration) % 1440;
                    return (
                        <View style={styles.sheetBody}>
                            {activity.slots.length > 1 && (
                                <View style={styles.sheetSlotRow}>
                                    {activity.slots.map((s, idx) => {
                                        const selected = idx === safeIdx;
                                        return (
                                            <Pressable
                                                key={s.id ?? idx}
                                                onPress={() => {
                                                    Haptics.selectionAsync();
                                                    setSheetSlotIdx(idx);
                                                }}
                                                style={[
                                                    styles.sheetSlotPill,
                                                    {
                                                        backgroundColor: selected
                                                            ? taskAccent.fill
                                                            : theme.colors.surfaceMuted,
                                                    },
                                                ]}
                                            >
                                                <Text
                                                    style={{
                                                        color: selected
                                                            ? taskAccent.onFill
                                                            : theme.colors.textSecondary,
                                                        fontFamily: theme.fonts.bold,
                                                        fontSize: 12,
                                                    }}
                                                >
                                                    Slot {idx + 1} · {formatDaysList(s.days)}
                                                </Text>
                                            </Pressable>
                                        );
                                    })}
                                </View>
                            )}

                            <View style={[styles.sheetTabRow, { backgroundColor: theme.colors.surfaceMuted }]}>
                                <Pressable
                                    onPress={() => {
                                        Haptics.selectionAsync();
                                        setSheetTimeTab("start");
                                    }}
                                    style={[
                                        styles.sheetTab,
                                        sheetTimeTab === "start" && { backgroundColor: taskAccent.fill },
                                    ]}
                                >
                                    <Text
                                        style={{
                                            color:
                                                sheetTimeTab === "start"
                                                    ? taskAccent.onFill
                                                    : theme.colors.textSecondary,
                                            fontFamily: theme.fonts.bold,
                                            fontSize: 13,
                                        }}
                                    >
                                        Starts · {minutesToTime12h(activeSlot.start)}
                                    </Text>
                                </Pressable>
                                <Pressable
                                    onPress={() => {
                                        Haptics.selectionAsync();
                                        setSheetTimeTab("end");
                                    }}
                                    style={[
                                        styles.sheetTab,
                                        sheetTimeTab === "end" && { backgroundColor: taskAccent.fill },
                                    ]}
                                >
                                    <Text
                                        style={{
                                            color:
                                                sheetTimeTab === "end"
                                                    ? taskAccent.onFill
                                                    : theme.colors.textSecondary,
                                            fontFamily: theme.fonts.bold,
                                            fontSize: 13,
                                        }}
                                    >
                                        Ends · {minutesToTime12h(slotEnd)}
                                    </Text>
                                </Pressable>
                            </View>

                            <G2View style={[styles.sheetPickerWrap, { backgroundColor: theme.colors.surfaceMuted }]}>
                                <TimePicker
                                    value={minutesToTime12h(
                                        sheetTimeTab === "start" ? activeSlot.start : slotEnd
                                    )}
                                    onChange={(val) => {
                                        const pickedMin = timeStrToMinutes(val);
                                        if (sheetTimeTab === "start") {
                                            onUpdateActivity({
                                                ...activity,
                                                slots: activity.slots.map((s, idx) =>
                                                    idx === safeIdx ? { ...s, start: pickedMin } : s
                                                ),
                                            });
                                        } else {
                                            let nextDur = pickedMin - activeSlot.start;
                                            if (nextDur <= 0) nextDur += 1440;
                                            nextDur = Math.max(5, Math.min(23 * 60 + 45, nextDur));
                                            onUpdateActivity({
                                                ...activity,
                                                slots: activity.slots.map((s, idx) =>
                                                    idx === safeIdx ? { ...s, duration: nextDur } : s
                                                ),
                                            });
                                        }
                                    }}
                                    showQuickChips={false}
                                    showPreviewBadge={false}
                                />
                            </G2View>

                            <Button
                                title="Done"
                                variant="primary"
                                size="lg"
                                fullWidth
                                style={{ backgroundColor: taskAccent.fill }}
                                textStyle={{ color: taskAccent.onFill }}
                                onPress={() => setEditSheet(null)}
                            />
                        </View>
                    );
                })()}
            </ModalSheet>

            {/* Inline Day Variations Sheet */}
            <ModalSheet
                visible={editSheet === "variation"}
                onClose={() => setEditSheet(null)}
                title={`Day variations · ${activity.title}`}
            >
                {(() => {
                    const safeIdx = Math.min(sheetSlotIdx, Math.max(0, activity.slots.length - 1));
                    const activeSlot = activity.slots[safeIdx];
                    if (!activeSlot) return null;
                    const slotEnd = (activeSlot.start + activeSlot.duration) % 1440;
                    return (
                        <View style={styles.sheetBody}>
                            <View style={styles.sheetSlotRow}>
                                {activity.slots.map((s, idx) => {
                                    const selected = idx === safeIdx;
                                    return (
                                        <Pressable
                                            key={s.id ?? idx}
                                            onPress={() => {
                                                Haptics.selectionAsync();
                                                setSheetSlotIdx(idx);
                                            }}
                                            style={[
                                                styles.sheetSlotPill,
                                                {
                                                    backgroundColor: selected
                                                        ? theme.colors.primary
                                                        : theme.colors.surfaceMuted,
                                                },
                                            ]}
                                        >
                                            <Text
                                                style={{
                                                    color: selected
                                                        ? theme.colors.onPrimary
                                                        : theme.colors.textSecondary,
                                                    fontFamily: theme.fonts.bold,
                                                    fontSize: 12,
                                                }}
                                            >
                                                {formatDaysList(s.days)}
                                            </Text>
                                        </Pressable>
                                    );
                                })}

                                <Pressable
                                    onPress={() => {
                                        Haptics.selectionAsync();
                                        const used = new Set(activity.slots.flatMap((s) => s.days));
                                        const freeDay = ([6, 0, 5, 4, 3, 2, 1] as DayIndex[]).find(
                                            (d) => !used.has(d)
                                        );
                                        const newSlotDays: DayIndex[] = freeDay !== undefined ? [freeDay] : [6];
                                        const newSlot = {
                                            id: `slot-${Date.now()}`,
                                            days: newSlotDays,
                                            start: activeSlot.start,
                                            duration: activeSlot.duration,
                                            repeat: activeSlot.repeat,
                                        };
                                        const nextSlots = [...activity.slots, newSlot];
                                        onUpdateActivity({ ...activity, slots: nextSlots });
                                        setSheetSlotIdx(nextSlots.length - 1);
                                    }}
                                    style={[
                                        styles.sheetSlotPill,
                                        { backgroundColor: taskAccent.soft },
                                    ]}
                                >
                                    <Text
                                        style={{
                                            color: taskAccent.text,
                                            fontFamily: theme.fonts.bold,
                                            fontSize: 12,
                                        }}
                                    >
                                        + Add variation
                                    </Text>
                                </Pressable>
                            </View>

                            <View style={styles.sheetDaysRow}>
                                {WEEK_PILLS.map((d) => {
                                    const active = activeSlot.days.includes(d.day);
                                    return (
                                        <Pressable
                                            key={d.day}
                                            onPress={() => {
                                                Haptics.selectionAsync();
                                                const nextDays = active
                                                    ? activeSlot.days.filter((x) => x !== d.day)
                                                    : [...activeSlot.days, d.day];
                                                if (nextDays.length === 0) return;
                                                onUpdateActivity({
                                                    ...activity,
                                                    slots: activity.slots.map((s, idx) =>
                                                        idx === safeIdx ? { ...s, days: nextDays } : s
                                                    ),
                                                });
                                            }}
                                            style={({ pressed }) => [
                                                styles.sheetDayTile,
                                                {
                                                    backgroundColor: active
                                                        ? taskAccent.soft
                                                        : theme.colors.surface,
                                                    borderColor: active
                                                        ? taskAccent.text
                                                        : theme.colors.divider,
                                                },
                                                pressed && { transform: [{ translateY: 2 }] },
                                            ]}
                                        >
                                            <Text
                                                style={{
                                                    color: active
                                                        ? taskAccent.text
                                                        : theme.colors.text,
                                                    fontFamily: theme.fonts.bold,
                                                    fontSize: 14,
                                                }}
                                            >
                                                {d.label}
                                            </Text>
                                        </Pressable>
                                    );
                                })}
                            </View>

                            <View style={[styles.sheetTabRow, { backgroundColor: theme.colors.surfaceMuted }]}>
                                <Pressable
                                    onPress={() => {
                                        Haptics.selectionAsync();
                                        setSheetTimeTab("start");
                                    }}
                                    style={[
                                        styles.sheetTab,
                                        sheetTimeTab === "start" && { backgroundColor: taskAccent.fill },
                                    ]}
                                >
                                    <Text
                                        style={{
                                            color:
                                                sheetTimeTab === "start"
                                                    ? taskAccent.onFill
                                                    : theme.colors.textSecondary,
                                            fontFamily: theme.fonts.bold,
                                            fontSize: 13,
                                        }}
                                    >
                                        Starts · {minutesToTime12h(activeSlot.start)}
                                    </Text>
                                </Pressable>
                                <Pressable
                                    onPress={() => {
                                        Haptics.selectionAsync();
                                        setSheetTimeTab("end");
                                    }}
                                    style={[
                                        styles.sheetTab,
                                        sheetTimeTab === "end" && { backgroundColor: taskAccent.fill },
                                    ]}
                                >
                                    <Text
                                        style={{
                                            color:
                                                sheetTimeTab === "end"
                                                    ? taskAccent.onFill
                                                    : theme.colors.textSecondary,
                                            fontFamily: theme.fonts.bold,
                                            fontSize: 13,
                                        }}
                                    >
                                        Ends · {minutesToTime12h(slotEnd)}
                                    </Text>
                                </Pressable>
                            </View>

                            <G2View style={[styles.sheetPickerWrap, { backgroundColor: theme.colors.surfaceMuted }]}>
                                <TimePicker
                                    value={minutesToTime12h(
                                        sheetTimeTab === "start" ? activeSlot.start : slotEnd
                                    )}
                                    onChange={(val) => {
                                        const pickedMin = timeStrToMinutes(val);
                                        if (sheetTimeTab === "start") {
                                            onUpdateActivity({
                                                ...activity,
                                                slots: activity.slots.map((s, idx) =>
                                                    idx === safeIdx ? { ...s, start: pickedMin } : s
                                                ),
                                            });
                                        } else {
                                            let nextDur = pickedMin - activeSlot.start;
                                            if (nextDur <= 0) nextDur += 1440;
                                            nextDur = Math.max(5, Math.min(23 * 60 + 45, nextDur));
                                            onUpdateActivity({
                                                ...activity,
                                                slots: activity.slots.map((s, idx) =>
                                                    idx === safeIdx ? { ...s, duration: nextDur } : s
                                                ),
                                            });
                                        }
                                    }}
                                    showQuickChips={false}
                                    showPreviewBadge={false}
                                />
                            </G2View>

                            {activity.slots.length > 1 && (
                                <Button
                                    title="Remove this variation"
                                    variant="destructive"
                                    size="md"
                                    fullWidth
                                    onPress={() => {
                                        const nextSlots = activity.slots.filter((_, idx) => idx !== safeIdx);
                                        onUpdateActivity({ ...activity, slots: nextSlots });
                                        setSheetSlotIdx(Math.max(0, safeIdx - 1));
                                    }}
                                />
                            )}

                            <Button
                                title="Done"
                                variant="primary"
                                size="lg"
                                fullWidth
                                style={{ backgroundColor: taskAccent.fill }}
                                textStyle={{ color: taskAccent.onFill }}
                                onPress={() => setEditSheet(null)}
                            />
                        </View>
                    );
                })()}
            </ModalSheet>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    scrollContent: { paddingHorizontal: 22, paddingTop: 12, paddingBottom: 24, gap: 14 },
    recapCard: {
        borderRadius: 24,
        borderCurve: "continuous",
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
        gap: 10,
    },
    recapTitleRow: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
    },
    recapIconSquircle: {
        width: 44,
        height: 44,
        borderRadius: 14,
        borderCurve: "continuous",
        alignItems: "center",
        justifyContent: "center",
    },
    recapTitle: { fontSize: 21, letterSpacing: -0.3 },
    recapSubtitle: { fontSize: 13 },
    durationBadge: {
        paddingHorizontal: 11,
        paddingVertical: 5,
        borderRadius: 999,
    },
    durationBadgeText: {
        fontSize: 12,
        fontVariant: ["tabular-nums"],
    },
    speechBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 999,
    },
    recapInfoCard: {
        borderRadius: 18,
        borderCurve: "continuous",
        padding: 14,
        gap: 12,
    },
    timeLineRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
    },
    timeLineContent: {
        flex: 1,
        gap: 2,
    },
    timeRangeText: {
        fontSize: 16,
        fontVariant: ["tabular-nums"],
        letterSpacing: -0.2,
    },
    slotMetaSubtext: {
        fontSize: 12,
    },
    slotMetaPill: {
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: 999,
        flexShrink: 0,
    },
    slotMetaPillText: {
        fontSize: 11,
        fontVariant: ["tabular-nums"],
    },
    innerDivider: {
        height: StyleSheet.hairlineWidth,
        width: "100%",
    },
    weekDotsRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 6,
    },
    weekDot: {
        flex: 1,
        height: 32,
        borderRadius: 10,
        borderCurve: "continuous",
        alignItems: "center",
        justifyContent: "center",
    },
    weekDotText: {
        fontSize: 12,
    },
    metaIconBadge: {
        width: 26,
        height: 26,
        borderRadius: 8,
        borderCurve: "continuous",
        alignItems: "center",
        justifyContent: "center",
    },
    uncertainBox: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        padding: 10,
        borderRadius: themeTokens.borderRadius.md,
        borderCurve: "continuous",
        borderLeftWidth: 3,
    },
    groupedCard: {
        borderRadius: 24,
        borderCurve: "continuous",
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
        borderCurve: "continuous",
        alignItems: "center",
        justifyContent: "center",
    },
    rowLabel: {
        flexShrink: 0,
        fontSize: 14,
    },
    rowValue: {
        flex: 1,
        textAlign: "right",
        fontSize: 13,
    },
    sheetBody: {
        gap: 16,
        paddingBottom: 8,
    },
    sheetSlotRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
    },
    sheetSlotPill: {
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 999,
    },
    sheetDaysRow: {
        flexDirection: "row",
        gap: 6,
    },
    sheetDayTile: {
        flex: 1,
        height: 52,
        borderRadius: 14,
        borderCurve: "continuous",
        alignItems: "center",
        justifyContent: "center",
    },
    sheetTabRow: {
        flexDirection: "row",
        padding: 4,
        borderRadius: 999,
        gap: 4,
    },
    sheetTab: {
        flex: 1,
        height: 40,
        borderRadius: 999,
        alignItems: "center",
        justifyContent: "center",
    },
    sheetPickerWrap: {
        borderRadius: 18,
        borderCurve: "continuous",
        paddingVertical: 8,
        alignItems: "center",
    },
});
