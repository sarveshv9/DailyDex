import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { getCategoryColor } from "../../constants/categoryColors";
import { themeTokens } from "../../constants/themeTokens";
import { formatDurationLabel, ParsedDayBlock } from "../../utils/routineParser";
import { parseToMinutes } from "../../utils/setupRoutines";
import { getWakingWindowMinutes } from "./dayCanvasUtils";

interface MiniTimelineStripProps {
    wakeTime: string;
    sleepTime: string;
    blocks: ParsedDayBlock[];
}

/**
 * Compact read-only preview bar showing how selected activities fill the waking window.
 * Used as calm visual feedback across Phase 2 steps without interactive clutter.
 */
export function MiniTimelineStrip({
    wakeTime,
    sleepTime,
    blocks,
}: MiniTimelineStripProps) {
    const { theme } = useTheme();

    const { segments, scheduledMinutes, freeMinutes } = useMemo(() => {
        const wakeMin = parseToMinutes(wakeTime);
        const totalWaking = getWakingWindowMinutes(wakeTime, sleepTime);

        const mapped = blocks
            .map((b) => {
                const startOffset = (parseToMinutes(b.time) - wakeMin + 1440) % 1440;
                const duration = Math.max(15, b.duration || 30);
                const clippedStart = Math.max(0, Math.min(startOffset, totalWaking));
                const clippedEnd = Math.max(clippedStart, Math.min(startOffset + duration, totalWaking));
                return {
                    id: b.id,
                    task: b.task,
                    leftPct: (clippedStart / totalWaking) * 100,
                    widthPct: Math.max(2, ((clippedEnd - clippedStart) / totalWaking) * 100),
                    color: getCategoryColor(b.imageKey, theme.isDarkMode) ?? theme.colors.primary,
                    clippedStart,
                    clippedEnd,
                };
            })
            .filter((seg) => seg.clippedEnd > seg.clippedStart)
            .sort((a, b) => a.clippedStart - b.clippedStart);

        // Compute non-overlapping scheduled minutes
        let cursor = 0;
        let scheduled = 0;
        for (const seg of mapped) {
            const start = Math.max(cursor, seg.clippedStart);
            if (seg.clippedEnd > start) {
                scheduled += seg.clippedEnd - start;
                cursor = seg.clippedEnd;
            }
        }

        return {
            segments: mapped,
            scheduledMinutes: scheduled,
            freeMinutes: Math.max(0, totalWaking - scheduled),
        };
    }, [blocks, wakeTime, sleepTime, theme.isDarkMode, theme.colors.primary]);

    return (
        <View
            style={[
                styles.container,
                {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.border,
                },
            ]}
            accessible
            accessibilityLabel={
                blocks.length === 0
                    ? `Day preview from ${wakeTime} to ${sleepTime}, no activities added yet`
                    : `Day preview from ${wakeTime} to ${sleepTime}, ${formatDurationLabel(scheduledMinutes)} planned, ${formatDurationLabel(freeMinutes)} free`
            }
        >
            <View style={styles.topRow}>
                <Text
                    style={[
                        styles.anchorText,
                        { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium },
                    ]}
                >
                    {wakeTime}
                </Text>
                <Text
                    style={[
                        styles.summaryText,
                        { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium },
                    ]}
                >
                    {blocks.length === 0
                        ? "Day preview"
                        : `${formatDurationLabel(scheduledMinutes)} planned · ${formatDurationLabel(freeMinutes)} free`}
                </Text>
                <Text
                    style={[
                        styles.anchorText,
                        { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium },
                    ]}
                >
                    {sleepTime}
                </Text>
            </View>

            <View
                style={[
                    styles.track,
                    { backgroundColor: theme.colors.surfaceMuted },
                ]}
            >
                {segments.map((seg) => (
                    <View
                        key={seg.id}
                        style={[
                            styles.segment,
                            {
                                left: `${seg.leftPct}%`,
                                width: `${seg.widthPct}%`,
                                backgroundColor: seg.color,
                            },
                        ]}
                    />
                ))}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        borderRadius: themeTokens.borderRadius.md,
        borderWidth: 1,
        paddingHorizontal: 12,
        paddingVertical: 10,
        gap: 6,
    },
    topRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
    },
    anchorText: {
        fontSize: 11,
    },
    summaryText: {
        fontSize: 11,
    },
    track: {
        height: 8,
        borderRadius: 4,
        overflow: "hidden",
        position: "relative",
    },
    segment: {
        position: "absolute",
        top: 0,
        bottom: 0,
        borderRadius: 4,
        opacity: 0.9,
    },
});
