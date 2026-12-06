import React, { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown, LinearTransition } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../../context/ThemeContext";
import { getCategoryColor, getSoftTint } from "../../../constants/categoryColors";
import { themeTokens } from "../../../constants/themeTokens";
import { formatDurationLabel, ParsedDayBlock } from "../../../utils/routineParser";
import { getRoutineIcon } from "../../../utils/utils";
import {
    buildDayCanvasSlots,
    DayCanvasSlot,
    formatLongDuration,
} from "../dayCanvasUtils";

interface DayCanvasTimelineProps {
    wakeTime: string;
    sleepTime: string;
    blocks: ParsedDayBlock[];
    onEditBlock: (block: ParsedDayBlock) => void;
    onTapGap: (startTime: string, endTime: string) => void;
    onAddCustom: () => void;
}

function getBlockVisualHeight(durationMinutes: number, isMajor: boolean): number {
    if (!isMajor && durationMinutes <= 30) return 62;
    if (durationMinutes < 60) return 72;
    // Scale smoothly from 82px (1h) up to 148px (8h+)
    const clampedHours = Math.min(8, Math.max(1, durationMinutes / 60));
    return Math.round(82 + ((clampedHours - 1) / 7) * 66);
}

function isRedundantTimeDescription(desc: string, start: string, end: string): boolean {
    if (!desc) return true;
    const norm = desc.replace(/\s+/g, "").toLowerCase();
    const expected = `${start}–${end}`.replace(/\s+/g, "").toLowerCase();
    const expectedHyphen = `${start}-${end}`.replace(/\s+/g, "").toLowerCase();
    return norm === expected || norm === expectedHyphen;
}

export function DayCanvasTimeline({
    wakeTime,
    sleepTime,
    blocks,
    onEditBlock,
    onTapGap,
    onAddCustom,
}: DayCanvasTimelineProps) {
    const { theme } = useTheme();
    const mode = theme.isDarkMode ? "dark" : "light";

    const { slots, totalWakingMinutes, scheduledMinutes, freeMinutes } = useMemo(
        () => buildDayCanvasSlots(blocks, wakeTime, sleepTime),
        [blocks, wakeTime, sleepTime]
    );

    const wakeColor = getCategoryColor("wakeup", theme.isDarkMode) ?? theme.colors.warning;
    const sleepColor = getCategoryColor("sleep", theme.isDarkMode) ?? theme.colors.primary;

    return (
        <View style={styles.wrapper}>
            {/* Canvas Header Summary */}
            <View style={styles.canvasHeader}>
                <Text
                    style={[
                        styles.canvasTitle,
                        { color: theme.colors.text, fontFamily: theme.fonts.bold },
                    ]}
                >
                    Your Day Canvas
                </Text>
                <View
                    style={[
                        styles.summaryPill,
                        {
                            backgroundColor: theme.colors.surfaceMuted,
                            borderColor: theme.colors.border,
                        },
                    ]}
                >
                    <Text
                        style={[
                            styles.summaryPillText,
                            { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium },
                        ]}
                    >
                        {blocks.length === 0
                            ? `${formatDurationLabel(totalWakingMinutes)} open`
                            : `${formatDurationLabel(scheduledMinutes)} planned · ${formatDurationLabel(freeMinutes)} free`}
                    </Text>
                </View>
            </View>

            {/* Timeline Container */}
            <View
                style={[
                    styles.canvasCard,
                    {
                        backgroundColor: theme.colors.surface,
                        borderColor: theme.colors.border,
                    },
                ]}
            >
                {/* Wake Up Anchor */}
                <View style={styles.anchorRow}>
                    <View style={styles.railCol}>
                        <View
                            style={[
                                styles.anchorDot,
                                { backgroundColor: getSoftTint(wakeColor, mode), borderColor: wakeColor },
                            ]}
                        >
                            <Ionicons name="sunny-outline" size={14} color={wakeColor} />
                        </View>
                        <View style={[styles.railLine, { backgroundColor: theme.colors.divider }]} />
                    </View>
                    <View style={styles.anchorContent}>
                        <Text
                            style={[
                                styles.anchorLabel,
                                { color: theme.colors.text, fontFamily: theme.fonts.bold },
                            ]}
                        >
                            Wake Up
                        </Text>
                        <Text
                            style={[
                                styles.anchorTime,
                                { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium },
                            ]}
                        >
                            {wakeTime}
                        </Text>
                    </View>
                </View>

                {/* Empty State inside Canvas */}
                {blocks.length === 0 ? (
                    <View style={styles.emptyRow}>
                        <View style={styles.railCol}>
                            <View
                                style={[
                                    styles.railLineDashed,
                                    { borderColor: theme.colors.border },
                                ]}
                            />
                        </View>
                        <Pressable
                            onPress={onAddCustom}
                            style={({ pressed }) => [
                                styles.emptyCanvasBox,
                                {
                                    backgroundColor: theme.colors.surfaceMuted,
                                    borderColor: theme.colors.border,
                                    opacity: pressed ? 0.85 : 1,
                                },
                            ]}
                            accessibilityRole="button"
                            accessibilityLabel="Add your first activity to the day canvas"
                        >
                            <Ionicons name="add-circle-outline" size={20} color={theme.colors.primary} />
                            <View style={{ flex: 1 }}>
                                <Text
                                    style={[
                                        styles.emptyTitle,
                                        { color: theme.colors.text, fontFamily: theme.fonts.bold },
                                    ]}
                                >
                                    Your day is wide open
                                </Text>
                                <Text
                                    style={[
                                        styles.emptySub,
                                        { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular },
                                    ]}
                                >
                                    Tap a major activity above or tap here to place your first block.
                                </Text>
                            </View>
                        </Pressable>
                    </View>
                ) : (
                    slots.map((slot: DayCanvasSlot) => {
                        if (slot.type === "gap") {
                            return (
                                <View key={slot.id} style={styles.slotRow}>
                                    <View style={styles.railCol}>
                                        <View
                                            style={[
                                                styles.railLineDashed,
                                                { borderColor: theme.colors.divider },
                                            ]}
                                        />
                                    </View>
                                    <Pressable
                                        onPress={() => onTapGap(slot.startTime, slot.endTime)}
                                        style={({ pressed }) => [
                                            styles.gapPill,
                                            {
                                                borderColor: theme.colors.border,
                                                backgroundColor: pressed
                                                    ? theme.colors.surfaceMuted
                                                    : "transparent",
                                            },
                                        ]}
                                        accessibilityRole="button"
                                        accessibilityLabel={`Free time from ${slot.startTime} to ${slot.endTime}, ${formatLongDuration(slot.duration)}. Tap to add an activity.`}
                                    >
                                        <View style={styles.gapLeft}>
                                            <Text
                                                style={[
                                                    styles.gapLabel,
                                                    { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium },
                                                ]}
                                                numberOfLines={1}
                                            >
                                                Free time · {slot.startTime} – {slot.endTime}
                                            </Text>
                                            <Text
                                                style={[
                                                    styles.gapDuration,
                                                    { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular },
                                                ]}
                                            >
                                                {formatLongDuration(slot.duration)}
                                            </Text>
                                        </View>
                                        <View
                                            style={[
                                                styles.gapAddTag,
                                                { backgroundColor: theme.colors.surfaceMuted },
                                            ]}
                                        >
                                            <Ionicons name="add" size={14} color={theme.colors.primary} />
                                            <Text
                                                style={[
                                                    styles.gapAddText,
                                                    { color: theme.colors.primaryText, fontFamily: theme.fonts.medium },
                                                ]}
                                            >
                                                Add
                                            </Text>
                                        </View>
                                    </Pressable>
                                </View>
                            );
                        }

                        const { block, endTime, overflowsSleep, overlapsPrevious } = slot;
                        const isMajor = block.isMajor ?? block.duration >= 45;
                        const accentColor =
                            getCategoryColor(block.imageKey, theme.isDarkMode) ?? theme.colors.primary;
                        const softTint = getSoftTint(accentColor, mode);
                        const iconName = getRoutineIcon(block.imageKey);
                        const minHeight = getBlockVisualHeight(block.duration, isMajor);
                        const showNotes = !isRedundantTimeDescription(
                            block.description,
                            block.time,
                            endTime
                        );
                        const daySharePct = Math.min(
                            100,
                            Math.max(6, Math.round((block.duration / Math.max(1, totalWakingMinutes)) * 100))
                        );

                        return (
                            <Animated.View
                                key={block.id}
                                entering={FadeInDown.duration(200)}
                                layout={LinearTransition.springify().damping(20).stiffness(180)}
                                style={styles.slotRow}
                            >
                                <View style={styles.railCol}>
                                    <View
                                        style={[
                                            styles.activityNode,
                                            {
                                                backgroundColor: accentColor,
                                                width: isMajor ? 10 : 8,
                                                height: isMajor ? 10 : 8,
                                            },
                                        ]}
                                    />
                                    <View
                                        style={[
                                            styles.railLine,
                                            { backgroundColor: theme.colors.divider },
                                        ]}
                                    />
                                </View>

                                <Pressable
                                    onPress={() => onEditBlock(block)}
                                    style={({ pressed }) => [
                                        styles.activityCard,
                                        {
                                            minHeight,
                                            backgroundColor: isMajor
                                                ? theme.colors.surfaceMuted
                                                : theme.colors.surface,
                                            borderColor:
                                                overflowsSleep || overlapsPrevious
                                                    ? theme.colors.warning
                                                    : theme.colors.border,
                                            opacity: pressed ? 0.88 : 1,
                                        },
                                    ]}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Edit ${block.task}, ${block.time} to ${endTime}, ${formatLongDuration(block.duration)}`}
                                >
                                    {/* Left color bar */}
                                    <View
                                        style={[
                                            styles.activityAccentBar,
                                            { backgroundColor: accentColor },
                                        ]}
                                    />

                                    <View style={styles.activityBody}>
                                        <View style={styles.activityTopRow}>
                                            <View
                                                style={[
                                                    styles.activityIconWrap,
                                                    {
                                                        backgroundColor: softTint,
                                                        width: isMajor ? 36 : 30,
                                                        height: isMajor ? 36 : 30,
                                                    },
                                                ]}
                                            >
                                                <Ionicons
                                                    name={iconName}
                                                    size={isMajor ? 18 : 15}
                                                    color={accentColor}
                                                />
                                            </View>

                                            <View style={{ flex: 1 }}>
                                                <Text
                                                    style={[
                                                        isMajor ? styles.activityTitleMajor : styles.activityTitleMinor,
                                                        { color: theme.colors.text, fontFamily: theme.fonts.bold },
                                                    ]}
                                                    numberOfLines={1}
                                                >
                                                    {block.task}
                                                </Text>
                                                <Text
                                                    style={[
                                                        styles.activityTime,
                                                        {
                                                            color: theme.colors.textSecondary,
                                                            fontFamily: theme.fonts.medium,
                                                        },
                                                    ]}
                                                    numberOfLines={1}
                                                >
                                                    {block.time} – {endTime} · {formatLongDuration(block.duration)}
                                                </Text>
                                            </View>

                                            <Ionicons
                                                name="chevron-forward"
                                                size={16}
                                                color={theme.colors.textSecondary}
                                            />
                                        </View>

                                        {showNotes && (
                                            <Text
                                                style={[
                                                    styles.activityNotes,
                                                    {
                                                        color: theme.colors.textSecondary,
                                                        fontFamily: theme.fonts.regular,
                                                    },
                                                ]}
                                                numberOfLines={2}
                                            >
                                                {block.description}
                                            </Text>
                                        )}

                                        {(overflowsSleep || overlapsPrevious) && (
                                            <View style={styles.warningRow}>
                                                <Ionicons
                                                    name="alert-circle-outline"
                                                    size={13}
                                                    color={theme.colors.warningText}
                                                />
                                                <Text
                                                    style={[
                                                        styles.warningText,
                                                        {
                                                            color: theme.colors.warningText,
                                                            fontFamily: theme.fonts.medium,
                                                        },
                                                    ]}
                                                >
                                                    {overflowsSleep
                                                        ? `Extends past bedtime (${sleepTime})`
                                                        : "Overlaps with another activity"}
                                                </Text>
                                            </View>
                                        )}

                                        {/* Subtle visual duration proportion bar for multi-hour blocks */}
                                        {isMajor && block.duration >= 60 && (
                                            <View
                                                style={[
                                                    styles.proportionTrack,
                                                    { backgroundColor: theme.colors.border },
                                                ]}
                                            >
                                                <View
                                                    style={[
                                                        styles.proportionFill,
                                                        {
                                                            width: `${daySharePct}%`,
                                                            backgroundColor: accentColor,
                                                        },
                                                    ]}
                                                />
                                            </View>
                                        )}
                                    </View>
                                </Pressable>
                            </Animated.View>
                        );
                    })
                )}

                {/* Add another activity inline trigger */}
                {blocks.length > 0 && (
                    <View style={styles.slotRow}>
                        <View style={styles.railCol}>
                            <View
                                style={[
                                    styles.railLineDashed,
                                    { borderColor: theme.colors.divider },
                                ]}
                            />
                        </View>
                        <Pressable
                            onPress={onAddCustom}
                            style={({ pressed }) => [
                                styles.addInlineBtn,
                                {
                                    borderColor: theme.colors.border,
                                    backgroundColor: pressed ? theme.colors.surfaceMuted : "transparent",
                                },
                            ]}
                            accessibilityRole="button"
                            accessibilityLabel="Add another activity"
                        >
                            <Ionicons name="add-circle-outline" size={17} color={theme.colors.primary} />
                            <Text
                                style={[
                                    styles.addInlineText,
                                    { color: theme.colors.primaryText, fontFamily: theme.fonts.bold },
                                ]}
                            >
                                Add another activity
                            </Text>
                        </Pressable>
                    </View>
                )}

                {/* Sleep Anchor */}
                <View style={styles.anchorRow}>
                    <View style={styles.railCol}>
                        <View
                            style={[
                                styles.anchorDot,
                                { backgroundColor: getSoftTint(sleepColor, mode), borderColor: sleepColor },
                            ]}
                        >
                            <Ionicons name="moon-outline" size={14} color={sleepColor} />
                        </View>
                    </View>
                    <View style={styles.anchorContent}>
                        <Text
                            style={[
                                styles.anchorLabel,
                                { color: theme.colors.text, fontFamily: theme.fonts.bold },
                            ]}
                        >
                            Sleep
                        </Text>
                        <Text
                            style={[
                                styles.anchorTime,
                                { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium },
                            ]}
                        >
                            {sleepTime}
                        </Text>
                    </View>
                </View>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    wrapper: {
        gap: 10,
    },
    canvasHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
    },
    canvasTitle: {
        fontSize: 15,
    },
    summaryPill: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: themeTokens.borderRadius.full,
        borderWidth: 1,
    },
    summaryPillText: {
        fontSize: 12,
    },
    canvasCard: {
        borderRadius: themeTokens.borderRadius.xl,
        borderWidth: 1,
        paddingHorizontal: 14,
        paddingVertical: 14,
    },
    anchorRow: {
        flexDirection: "row",
        alignItems: "stretch",
        minHeight: 36,
    },
    railCol: {
        width: 28,
        alignItems: "center",
    },
    anchorDot: {
        width: 28,
        height: 28,
        borderRadius: 14,
        borderWidth: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    railLine: {
        width: 2,
        flex: 1,
        marginVertical: 3,
        borderRadius: 1,
    },
    railLineDashed: {
        width: 0,
        flex: 1,
        borderLeftWidth: 1.5,
        borderStyle: "dashed",
        marginVertical: 3,
    },
    anchorContent: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingLeft: 10,
        paddingBottom: 6,
    },
    anchorLabel: {
        fontSize: 14,
    },
    anchorTime: {
        fontSize: 13,
    },
    emptyRow: {
        flexDirection: "row",
        alignItems: "stretch",
        paddingVertical: 6,
    },
    emptyCanvasBox: {
        flex: 1,
        marginLeft: 10,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        padding: 14,
        borderRadius: themeTokens.borderRadius.lg,
        borderWidth: 1,
        borderStyle: "dashed",
    },
    emptyTitle: {
        fontSize: 14,
    },
    emptySub: {
        fontSize: 12,
        lineHeight: 17,
        marginTop: 2,
    },
    slotRow: {
        flexDirection: "row",
        alignItems: "stretch",
        marginVertical: 3,
    },
    activityNode: {
        borderRadius: 5,
        marginTop: 18,
    },
    gapPill: {
        flex: 1,
        marginLeft: 10,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 12,
        paddingVertical: 9,
        borderRadius: themeTokens.borderRadius.md,
        borderWidth: 1,
        borderStyle: "dashed",
        marginVertical: 2,
    },
    gapLeft: {
        flex: 1,
        gap: 1,
    },
    gapLabel: {
        fontSize: 12,
    },
    gapDuration: {
        fontSize: 11,
        opacity: 0.85,
    },
    gapAddTag: {
        flexDirection: "row",
        alignItems: "center",
        gap: 2,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: themeTokens.borderRadius.full,
    },
    gapAddText: {
        fontSize: 11,
    },
    activityCard: {
        flex: 1,
        marginLeft: 10,
        flexDirection: "row",
        borderRadius: themeTokens.borderRadius.lg,
        borderWidth: 1,
        overflow: "hidden",
        marginVertical: 2,
    },
    activityAccentBar: {
        width: 4,
    },
    activityBody: {
        flex: 1,
        paddingHorizontal: 12,
        paddingVertical: 10,
        justifyContent: "center",
        gap: 6,
    },
    activityTopRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
    },
    activityIconWrap: {
        borderRadius: 10,
        alignItems: "center",
        justifyContent: "center",
    },
    activityTitleMajor: {
        fontSize: 15,
    },
    activityTitleMinor: {
        fontSize: 14,
    },
    activityTime: {
        fontSize: 12,
        marginTop: 2,
    },
    activityNotes: {
        fontSize: 12,
        lineHeight: 16,
        paddingLeft: 2,
    },
    warningRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
    },
    warningText: {
        fontSize: 11,
    },
    proportionTrack: {
        height: 4,
        borderRadius: 2,
        overflow: "hidden",
        marginTop: 2,
    },
    proportionFill: {
        height: "100%",
        borderRadius: 2,
    },
    addInlineBtn: {
        flex: 1,
        marginLeft: 10,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        paddingVertical: 10,
        borderRadius: themeTokens.borderRadius.md,
        borderWidth: 1,
        borderStyle: "dashed",
        marginVertical: 4,
    },
    addInlineText: {
        fontSize: 13,
    },
});
