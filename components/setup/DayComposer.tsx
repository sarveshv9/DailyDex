import React, { useEffect, useRef, useState } from "react";
import {
    Keyboard,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import Animated, {
    cancelAnimation,
    useAnimatedStyle,
    useSharedValue,
    withRepeat,
    withSequence,
    withTiming,
} from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Platform } from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { themeTokens } from "../../constants/themeTokens";
import { useSpeechToText } from "../../hooks/useSpeechToText";
import * as Haptics from "../../utils/haptics";
import { parseRoutineDescription } from "../../utils/routineParser";
import {
    ALL_DAYS,
    DayIndex,
    ParsedActivityInput,
    timeStrToMinutes,
    WEEKDAYS,
    WEEKENDS,
} from "../../utils/setupDraft";
import { G2View } from "../ui/G2View";

interface DayComposerProps {
    wakeTime: string;
    sleepTime: string;
    placeholder?: string;
    gradientSurface?: boolean;
    onParsed: (items: ParsedActivityInput[], unparsedNotes: string[]) => void;
}

const DAY_WORD_MAP: Array<{ regex: RegExp; day: DayIndex }> = [
    { regex: /\b(sun|sunday|sundays)\b/i, day: 0 },
    { regex: /\b(mon|monday|mondays)\b/i, day: 1 },
    { regex: /\b(tue|tues|tuesday|tuesdays)\b/i, day: 2 },
    { regex: /\b(wed|wednesday|wednesdays)\b/i, day: 3 },
    { regex: /\b(thu|thur|thurs|thursday|thursdays)\b/i, day: 4 },
    { regex: /\b(fri|friday|fridays)\b/i, day: 5 },
    { regex: /\b(sat|saturday|saturdays)\b/i, day: 6 },
];

function extractDaysFromSegment(segment: string): {
    days: DayIndex[];
    confident: boolean;
} {
    const lower = segment.toLowerCase();

    // "except <day>"
    const exceptMatch = lower.match(/\bexcept\s+([a-z]+)/i);
    if (exceptMatch) {
        const excluded = DAY_WORD_MAP.find((d) => d.regex.test(exceptMatch[1]));
        if (excluded) {
            return {
                days: ALL_DAYS.filter((d) => d !== excluded.day),
                confident: true,
            };
        }
    }

    if (/\bevery\s+other\s+day\b/i.test(lower)) {
        return { days: [1, 3, 5, 0], confident: false };
    }
    if (/\bweekdays?\b/i.test(lower) || /\bmon(?:day)?\s*(?:to|-|through)\s*fri(?:day)?\b/i.test(lower)) {
        return { days: [...WEEKDAYS], confident: true };
    }
    if (/\bweekends?\b/i.test(lower)) {
        return { days: [...WEEKENDS], confident: true };
    }

    const explicit: DayIndex[] = [];
    for (const entry of DAY_WORD_MAP) {
        if (entry.regex.test(lower)) {
            explicit.push(entry.day);
        }
    }
    if (explicit.length > 0) {
        return { days: Array.from(new Set(explicit)), confident: true };
    }

    return { days: [...ALL_DAYS], confident: false };
}

export function parseCaptureTextToInputs(
    rawText: string,
    wakeTime: string,
    sleepTime: string
): { items: ParsedActivityInput[]; unparsed: string[] } {
    const parsedBlocks = parseRoutineDescription(rawText, wakeTime, sleepTime);
    const lowerAll = rawText.toLowerCase();

    // Detect "half day saturday" or "till 1 on saturday" for Work
    const satHalfMatch = lowerAll.match(
        /(?:half\s*day|till\s*1(?:\s*pm)?|until\s*1(?:\s*pm)?)\s*(?:on\s*)?(sat|saturday)/i
    );

    const items: ParsedActivityInput[] = parsedBlocks.map((b) => {
        const sourceText = b.source || rawText;
        const { days, confident: daysConfident } = extractDaysFromSegment(sourceText);
        const start = timeStrToMinutes(b.time);
        const timeConfident = !b.timeSuggested && !b.durationSuggested;

        const isWork = b.task.toLowerCase().includes("work");
        const extraSlots =
            isWork && satHalfMatch
                ? [
                      {
                          days: [6 as DayIndex],
                          start,
                          duration: 240, // 4h half-day
                      },
                  ]
                : undefined;

        return {
            title: b.task,
            imageKey: b.imageKey,
            days: extraSlots ? days.filter((d) => d !== 6) : days,
            start,
            duration: b.duration,
            daysConfidence: daysConfident ? "confident" : "uncertain",
            timeConfidence: timeConfident ? "confident" : "uncertain",
            variationConfidence: extraSlots ? "uncertain" : "confident",
            extraSlots,
        };
    });

    // Flag any comma-separated clauses that produced zero matches
    const unparsed: string[] = [];
    if (items.length > 0) {
        const clauses = rawText
            .split(/[,;\n]+/)
            .map((c) => c.trim())
            .filter((c) => c.length > 3);
        for (const clause of clauses) {
            const matched = parsedBlocks.some(
                (b) =>
                    (b.source && b.source.toLowerCase().includes(clause.toLowerCase())) ||
                    clause.toLowerCase().includes(b.task.toLowerCase())
            );
            if (!matched && !/\b(half\s*day|wake|sleep)\b/i.test(clause)) {
                unparsed.push(clause);
            }
        }
    }

    return { items, unparsed };
}

export function DayComposer({
    wakeTime,
    sleepTime,
    placeholder = 'e.g. "Work 9 to 5 on weekdays, half day Saturday, gym in the evening"',
    gradientSurface = false,
    onParsed,
}: DayComposerProps) {
    const { theme } = useTheme();
    const [text, setText] = useState("");
    const [notice, setNotice] = useState<string | null>(null);
    const lastSubmitRef = useRef<number>(0);

    const {
        isListening,
        isPreparing,
        volume,
        error: speechError,
        start: startDictation,
        stop: stopDictation,
        cancel: cancelDictation,
        clearError: clearSpeechError,
    } = useSpeechToText({
        onTranscriptChange: (fullText) => {
            setText(fullText);
            if (notice) setNotice(null);
        },
    });

    const pulseOpacity = useSharedValue(1);

    useEffect(() => {
        if (!isListening) {
            cancelAnimation(pulseOpacity);
            pulseOpacity.value = 1;
            return;
        }
        pulseOpacity.value = withRepeat(
            withSequence(
                withTiming(0.35, { duration: 650 }),
                withTiming(1, { duration: 650 })
            ),
            -1,
            false
        );
        return () => cancelAnimation(pulseOpacity);
    }, [isListening, pulseOpacity]);

    useEffect(() => () => cancelDictation(), [cancelDictation]);

    const dotStyle = useAnimatedStyle(() => ({
        opacity: pulseOpacity.value,
    }));

    const handleToggleMic = async () => {
        if (isListening || isPreparing) {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            stopDictation();
            return;
        }
        Keyboard.dismiss();
        clearSpeechError();
        setNotice(null);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        await startDictation(text);
    };

    const handleSubmit = () => {
        const now = Date.now();
        if (now - lastSubmitRef.current < 350) return;
        lastSubmitRef.current = now;

        if (isListening) stopDictation();
        else if (isPreparing) cancelDictation();
        const trimmed = text.trim();
        if (!trimmed) return;
        Keyboard.dismiss();

        const { items, unparsed } = parseCaptureTextToInputs(trimmed, wakeTime, sleepTime);
        if (items.length === 0) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            setNotice(
                "We couldn't find clear activities in that. Try editing your text (e.g. \"Work 9 to 5, gym at 6\")."
            );
            return; // preserve text!
        }

        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setNotice(null);
        setText("");
        onParsed(items, unparsed);
    };

    const boxContent = (
        <>
            <View style={[styles.headerRow, { borderBottomColor: theme.colors.divider }]}>
                <View style={styles.headerLeft}>
                    <G2View
                        style={[
                            styles.headerIconSquircle,
                            { backgroundColor: theme.colors.primarySoft },
                        ]}
                    >
                        <Ionicons
                            name="sparkles-outline"
                            size={15}
                            color={theme.colors.primaryText}
                        />
                    </G2View>
                    <Text
                        style={[
                            styles.headerLabel,
                            { color: theme.colors.textSecondary, fontFamily: theme.fonts.bold },
                        ]}
                    >
                        Quick capture
                    </Text>
                </View>

                <Pressable
                    onPress={handleToggleMic}
                    style={[
                        styles.micBtn,
                        {
                            backgroundColor:
                                isListening || isPreparing
                                    ? themeTokens.colors.danger
                                    : theme.colors.primarySoft,
                        },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={
                        isListening || isPreparing
                            ? "Stop voice dictation"
                            : "Start voice dictation"
                    }
                >
                    {isListening && (
                        <Animated.View
                            style={[
                                styles.recDot,
                                { backgroundColor: themeTokens.colors.white },
                                dotStyle,
                            ]}
                        />
                    )}
                    <Ionicons
                        name={isListening || isPreparing ? "stop" : "mic"}
                        size={15}
                        color={
                            isListening || isPreparing
                                ? themeTokens.colors.white
                                : theme.colors.primaryText
                        }
                    />
                    <Text
                        style={[
                            styles.micText,
                            {
                                color:
                                    isListening || isPreparing
                                        ? themeTokens.colors.white
                                        : theme.colors.primaryText,
                                fontFamily: theme.fonts.bold,
                            },
                        ]}
                    >
                        {isListening
                            ? `Listening${volume > 0.2 ? "…" : ""}`
                            : isPreparing
                            ? "Starting…"
                            : "Speak"}
                    </Text>
                </Pressable>
            </View>

            <TextInput
                style={[
                    styles.input,
                    { color: theme.colors.text, fontFamily: theme.fonts.regular },
                ]}
                placeholder={placeholder}
                placeholderTextColor={theme.colors.textSecondary}
                value={text}
                onChangeText={(v) => {
                    setText(v);
                    if (notice) setNotice(null);
                    if (speechError) clearSpeechError();
                }}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                accessibilityLabel="Describe your day"
            />

            <View style={[styles.toolbar, { borderTopColor: theme.colors.divider }]}>
                <Pressable
                    onPress={handleSubmit}
                    disabled={!text.trim()}
                    style={[
                        styles.addBtn,
                        {
                            backgroundColor: text.trim()
                                ? theme.colors.primary
                                : theme.colors.surfaceMuted,
                        },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Add from description"
                >
                    <Text
                        style={[
                            styles.addBtnText,
                            {
                                color: text.trim()
                                    ? theme.colors.onPrimary
                                    : theme.colors.textSecondary,
                                fontFamily: theme.fonts.bold,
                            },
                        ]}
                    >
                        Add to day
                    </Text>
                </Pressable>
            </View>
        </>
    );

    return (
        <View style={styles.wrapper}>
            <G2View
                style={[
                    styles.box,
                    {
                        backgroundColor: theme.colors.surface,
                        borderWidth: isListening ? 1.5 : 0,
                        borderColor: isListening ? theme.colors.primary : undefined,
                    },
                    Platform.select({
                        ios: {
                            shadowColor: themeTokens.colors.shadow,
                            shadowOffset: { width: 0, height: 2 },
                            shadowOpacity: theme.isDarkMode ? 0.22 : 0.04,
                            shadowRadius: 8,
                        },
                        android: { elevation: 2 },
                        web: { boxShadow: "0 2px 8px rgba(0,0,0,0.04)" },
                    }),
                ]}
            >
                {gradientSurface ? (
                    <LinearGradient
                        colors={theme.gradients.hero}
                        locations={theme.gradients.heroLocations}
                        start={theme.gradients.direction.start}
                        end={theme.gradients.direction.end}
                    >
                        {boxContent}
                    </LinearGradient>
                ) : (
                    boxContent
                )}
            </G2View>

            {speechError && (
                <Text
                    style={[
                        styles.errorText,
                        { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular },
                    ]}
                >
                    {speechError} You can type above instead.
                </Text>
            )}

            {notice && (
                <Text
                    style={[
                        styles.errorText,
                        { color: theme.colors.warningText, fontFamily: theme.fonts.medium },
                    ]}
                >
                    {notice}
                </Text>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    wrapper: { gap: 6 },
    box: {
        borderRadius: 20,
        borderCurve: "continuous",
        borderWidth: 0,
        overflow: "hidden",
    },
    headerRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderBottomWidth: StyleSheet.hairlineWidth,
        gap: 8,
    },
    headerLeft: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    headerIconSquircle: {
        width: 28,
        height: 28,
        borderRadius: 9,
        borderCurve: "continuous",
        alignItems: "center",
        justifyContent: "center",
    },
    headerLabel: {
        fontSize: 13,
    },
    input: {
        paddingHorizontal: 14,
        paddingTop: 12,
        paddingBottom: 10,
        fontSize: 14,
        minHeight: 74,
        lineHeight: 20,
    },
    toolbar: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "flex-end",
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderTopWidth: StyleSheet.hairlineWidth,
        gap: 8,
    },
    micBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 12,
        height: 36,
        borderRadius: themeTokens.borderRadius.full,
    },
    recDot: { width: 7, height: 7, borderRadius: 4 },
    micText: { fontSize: 12 },
    addBtn: {
        paddingHorizontal: 14,
        height: 36,
        borderRadius: 999,
        alignItems: "center",
        justifyContent: "center",
    },
    addBtnText: { fontSize: 12 },
    errorText: { fontSize: 12, lineHeight: 17, paddingHorizontal: 4 },
});
