import React, { useEffect, useState } from "react";
import {
    Keyboard,
    Pressable,
    ScrollView,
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
import { useTheme } from "../../../context/ThemeContext";
import { getCategoryColor, getSoftTint } from "../../../constants/categoryColors";
import { themeTokens } from "../../../constants/themeTokens";
import { useSpeechToText } from "../../../hooks/useSpeechToText";
import * as Haptics from "../../../utils/haptics";
import { ParsedDayBlock, parseRoutineDescription } from "../../../utils/routineParser";
import { getRoutineIcon } from "../../../utils/utils";
import { ModalSheet } from "../../ui/ModalSheet";
import { computeEndTime, formatLongDuration } from "../dayCanvasUtils";
import { G2View } from "../../ui/G2View";

interface NaturalLanguageSheetProps {
    visible: boolean;
    wakeTime: string;
    sleepTime: string;
    onClose: () => void;
    onConfirmBlocks: (blocks: ParsedDayBlock[]) => void;
    onEditDraftBlock: (
        block: ParsedDayBlock,
        onUpdated: (updated: ParsedDayBlock) => void
    ) => void;
}

const EXAMPLE_DESCRIPTION =
    "I wake up at 8:45, work from home from 9 to 6, go to the gym from 8 to 10:30, then have dinner and sleep around midnight.";

export function NaturalLanguageSheet({
    visible,
    wakeTime,
    sleepTime,
    onClose,
    onConfirmBlocks,
    onEditDraftBlock,
}: NaturalLanguageSheetProps) {
    const { theme } = useTheme();
    const mode = theme.isDarkMode ? "dark" : "light";

    const [text, setText] = useState("");
    const [previewBlocks, setPreviewBlocks] = useState<ParsedDayBlock[] | null>(null);
    const [parseNotice, setParseNotice] = useState<string | null>(null);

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
            if (parseNotice) setParseNotice(null);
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

    const recordingDotStyle = useAnimatedStyle(() => ({
        opacity: pulseOpacity.value,
    }));

    useEffect(() => {
        if (!visible) {
            cancelDictation();
        }
    }, [visible, cancelDictation]);

    const handleToggleDictation = async () => {
        if (isListening || isPreparing) {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            stopDictation();
            return;
        }
        Keyboard.dismiss();
        clearSpeechError();
        if (parseNotice) setParseNotice(null);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        await startDictation(text);
    };

    const handleExtract = (overrideText?: string) => {
        if (isListening) {
            stopDictation();
        } else if (isPreparing) {
            cancelDictation();
        }
        const sourceText = overrideText !== undefined ? overrideText : text;
        if (!sourceText.trim()) return;

        Keyboard.dismiss();
        const parsed = parseRoutineDescription(sourceText, wakeTime, sleepTime);

        if (parsed.length === 0) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            setPreviewBlocks([]);
            setParseNotice(
                "No clear activities were found. Try listing activities with times like \"work 9 to 6, gym 8 to 9:30\"."
            );
            return;
        }

        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setParseNotice(null);
        setPreviewBlocks(parsed);
    };

    const handleRemovePreview = (id: string) => {
        Haptics.selectionAsync();
        setPreviewBlocks((prev) => (prev ? prev.filter((b) => b.id !== id) : null));
    };

    const handleConfirm = () => {
        if (!previewBlocks || previewBlocks.length === 0) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        // Assign fresh unique IDs so adding multiple times never collides
        const stamped = previewBlocks.map((b, idx) => ({
            ...b,
            id: `nl-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        }));
        onConfirmBlocks(stamped);
        setText("");
        setPreviewBlocks(null);
        setParseNotice(null);
    };

    const handleClose = () => {
        cancelDictation();
        onClose();
    };

    const hasSuggestedFields = Boolean(
        previewBlocks?.some((b) => b.timeSuggested || b.durationSuggested)
    );

    return (
        <ModalSheet
            visible={visible}
            onClose={handleClose}
            title="Describe your day"
            subtitle="Tell us what a typical day looks like..."
        >
            <ScrollView
                style={{ maxHeight: 490 }}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.content}
            >
                <G2View
                    style={[
                        styles.inputContainer,
                        {
                            backgroundColor: theme.colors.surfaceMuted,
                            borderColor: isListening ? theme.colors.primary : theme.colors.border,
                        },
                    ]}
                >
                    <TextInput
                        style={[
                            styles.input,
                            {
                                color: theme.colors.text,
                                fontFamily: theme.fonts.regular,
                            },
                        ]}
                        placeholder={`e.g. "${EXAMPLE_DESCRIPTION}"`}
                        placeholderTextColor={theme.colors.textSecondary}
                        value={text}
                        onChangeText={(val) => {
                            setText(val);
                            if (parseNotice) setParseNotice(null);
                            if (speechError) clearSpeechError();
                        }}
                        multiline
                        numberOfLines={4}
                        textAlignVertical="top"
                    />

                    <View
                        style={[
                            styles.inputToolbar,
                            { borderTopColor: theme.colors.border },
                        ]}
                    >
                        <View style={styles.toolbarLeft}>
                            {isListening || isPreparing ? (
                                <View style={styles.listeningRow}>
                                    <Animated.View
                                        style={[
                                            styles.recordingDot,
                                            { backgroundColor: themeTokens.colors.danger },
                                            recordingDotStyle,
                                        ]}
                                    />
                                    <View style={styles.meterBars}>
                                        {[0.35, 0.7, 1, 0.65, 0.4].map((weight, idx) => {
                                            const barHeight = Math.max(
                                                4,
                                                Math.round(4 + volume * 14 * weight)
                                            );
                                            return (
                                                <View
                                                    key={idx}
                                                    style={[
                                                        styles.meterBar,
                                                        {
                                                            height: barHeight,
                                                            backgroundColor: theme.colors.primary,
                                                        },
                                                    ]}
                                                />
                                            );
                                        })}
                                    </View>
                                    <Text
                                        style={[
                                            styles.listeningText,
                                            {
                                                color: theme.colors.textSecondary,
                                                fontFamily: theme.fonts.medium,
                                            },
                                        ]}
                                        numberOfLines={1}
                                    >
                                        {isPreparing ? "Starting mic…" : "Listening…"}
                                    </Text>
                                </View>
                            ) : text.trim().length > 0 ? (
                                <Pressable
                                    onPress={() => {
                                        Haptics.selectionAsync();
                                        setText("");
                                        setPreviewBlocks(null);
                                        setParseNotice(null);
                                        clearSpeechError();
                                    }}
                                    hitSlop={8}
                                    accessibilityRole="button"
                                    accessibilityLabel="Clear description"
                                >
                                    <Text
                                        style={[
                                            styles.clearText,
                                            {
                                                color: theme.colors.textSecondary,
                                                fontFamily: theme.fonts.medium,
                                            },
                                        ]}
                                    >
                                        Clear
                                    </Text>
                                </Pressable>
                            ) : (
                                <Text
                                    style={[
                                        styles.voiceHintText,
                                        {
                                            color: theme.colors.textSecondary,
                                            fontFamily: theme.fonts.regular,
                                        },
                                    ]}
                                    numberOfLines={1}
                                >
                                    Type or tap mic to dictate
                                </Text>
                            )}
                        </View>

                        <Pressable
                            onPress={handleToggleDictation}
                            style={[
                                styles.micButton,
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
                            accessibilityState={{ busy: isPreparing }}
                        >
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
                                    styles.micButtonText,
                                    {
                                        color:
                                            isListening || isPreparing
                                                ? themeTokens.colors.white
                                                : theme.colors.primaryText,
                                        fontFamily: theme.fonts.bold,
                                    },
                                ]}
                            >
                                {isListening || isPreparing ? "Stop" : "Speak"}
                            </Text>
                        </Pressable>
                    </View>
                </G2View>

                {speechError && (
                    <G2View
                        style={[
                            styles.noticeBox,
                            styles.speechErrorBox,
                            {
                                backgroundColor: theme.colors.surfaceMuted,
                                borderColor: theme.colors.border,
                            },
                        ]}
                    >
                        <Ionicons
                            name="mic-off-outline"
                            size={16}
                            color={theme.colors.textSecondary}
                        />
                        <Text
                            style={[
                                styles.noticeText,
                                {
                                    flex: 1,
                                    color: theme.colors.textSecondary,
                                    fontFamily: theme.fonts.regular,
                                },
                            ]}
                        >
                            {speechError}
                        </Text>
                        <Pressable
                            onPress={clearSpeechError}
                            hitSlop={8}
                            accessibilityRole="button"
                            accessibilityLabel="Dismiss voice error"
                        >
                            <Ionicons
                                name="close"
                                size={16}
                                color={theme.colors.textSecondary}
                            />
                        </Pressable>
                    </G2View>
                )}

                {/* Try example button */}
                {text.trim().length === 0 && (
                    <Pressable
                        onPress={() => {
                            Haptics.selectionAsync();
                            setText(EXAMPLE_DESCRIPTION);
                            handleExtract(EXAMPLE_DESCRIPTION);
                        }}
                        style={[
                            styles.exampleBtn,
                            {
                                backgroundColor: theme.colors.surfaceMuted,
                                borderColor: theme.colors.border,
                            },
                        ]}
                    >
                        <Ionicons name="sparkles-outline" size={14} color={theme.colors.primary} />
                        <Text
                            style={[
                                styles.exampleBtnText,
                                { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium },
                            ]}
                            numberOfLines={1}
                        >
                            Try example: &quot;work 9 to 6, gym 8 to 10:30, dinner...&quot;
                        </Text>
                    </Pressable>
                )}

                <Pressable
                    onPress={() => handleExtract()}
                    disabled={text.trim().length === 0}
                    style={[
                        styles.extractBtn,
                        {
                            backgroundColor:
                                text.trim().length > 0
                                    ? theme.colors.primary
                                    : theme.colors.surfaceMuted,
                        },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Extract activities from description"
                >
                    <Ionicons
                        name="list-outline"
                        size={17}
                        color={
                            text.trim().length > 0
                                ? theme.colors.onPrimary
                                : theme.colors.textSecondary
                        }
                    />
                    <Text
                        style={[
                            styles.extractBtnText,
                            {
                                color:
                                    text.trim().length > 0
                                        ? theme.colors.onPrimary
                                        : theme.colors.textSecondary,
                                fontFamily: theme.fonts.bold,
                            },
                        ]}
                    >
                        Preview Activities
                    </Text>
                </Pressable>

                {parseNotice && (
                    <G2View
                        style={[
                            styles.noticeBox,
                            {
                                backgroundColor: theme.colors.surfaceMuted,
                                borderColor: theme.colors.border,
                            },
                        ]}
                    >
                        <Text
                            style={[
                                styles.noticeText,
                                { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular },
                            ]}
                        >
                            {parseNotice}
                        </Text>
                    </G2View>
                )}

                {/* Editable Confirmation Preview */}
                {previewBlocks && previewBlocks.length > 0 && (
                    <View style={styles.previewSection}>
                        <View style={styles.previewHeader}>
                            <Text
                                style={[
                                    styles.previewTitle,
                                    { color: theme.colors.text, fontFamily: theme.fonts.bold },
                                ]}
                            >
                                Review &amp; Confirm ({previewBlocks.length})
                            </Text>
                            <Text
                                style={[
                                    styles.previewHint,
                                    { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular },
                                ]}
                            >
                                Tap any item to edit before adding
                            </Text>
                        </View>

                        {hasSuggestedFields && (
                            <Text
                                style={[
                                    styles.suggestedNote,
                                    { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular },
                                ]}
                            >
                                Items marked &quot;Suggested&quot; didn&apos;t specify an exact time or duration in your text.
                            </Text>
                        )}

                        <View style={styles.previewList}>
                            {previewBlocks.map((block) => {
                                const endTime = computeEndTime(block.time, block.duration);
                                const accentColor =
                                    getCategoryColor(block.imageKey, theme.isDarkMode) ??
                                    theme.colors.primary;
                                const softTint = getSoftTint(accentColor, mode);
                                const iconName = getRoutineIcon(block.imageKey);
                                const isSuggested = block.timeSuggested || block.durationSuggested;

                                return (
                                    <Pressable
                                        key={block.id}
                                        onPress={() =>
                                            onEditDraftBlock(block, (updated) => {
                                                setPreviewBlocks((prev) =>
                                                    prev
                                                        ? prev.map((item) =>
                                                              item.id === block.id
                                                                  ? {
                                                                        ...updated,
                                                                        timeSuggested: false,
                                                                        durationSuggested: false,
                                                                    }
                                                                  : item
                                                          )
                                                        : null
                                                );
                                            })
                                        }
                                        style={[
                                            styles.previewCard,
                                            {
                                                backgroundColor: theme.colors.surfaceMuted,
                                                borderColor: theme.colors.border,
                                            },
                                        ]}
                                    >
                                        <G2View
                                            style={[
                                                styles.previewIcon,
                                                { backgroundColor: softTint },
                                            ]}
                                        >
                                            <Ionicons name={iconName} size={16} color={accentColor} />
                                        </G2View>

                                        <View style={{ flex: 1 }}>
                                            <View style={styles.previewCardTop}>
                                                <Text
                                                    style={[
                                                        styles.previewTask,
                                                        { color: theme.colors.text, fontFamily: theme.fonts.bold },
                                                    ]}
                                                    numberOfLines={1}
                                                >
                                                    {block.task}
                                                </Text>
                                                {isSuggested && (
                                                    <View
                                                        style={[
                                                            styles.suggestedBadge,
                                                            {
                                                                backgroundColor: theme.colors.primarySoft,
                                                            },
                                                        ]}
                                                    >
                                                        <Text
                                                            style={[
                                                                styles.suggestedBadgeText,
                                                                {
                                                                    color: theme.colors.primaryText,
                                                                    fontFamily: theme.fonts.medium,
                                                                },
                                                            ]}
                                                        >
                                                            {block.timeSuggested
                                                                ? "Suggested time"
                                                                : "Suggested duration"}
                                                        </Text>
                                                    </View>
                                                )}
                                            </View>
                                            <Text
                                                style={[
                                                    styles.previewMeta,
                                                    {
                                                        color: theme.colors.textSecondary,
                                                        fontFamily: theme.fonts.medium,
                                                    },
                                                ]}
                                            >
                                                {block.time} – {endTime} · {formatLongDuration(block.duration)}
                                            </Text>
                                        </View>

                                        <Pressable
                                            onPress={() => handleRemovePreview(block.id)}
                                            hitSlop={8}
                                            accessibilityRole="button"
                                            accessibilityLabel={`Remove ${block.task}`}
                                        >
                                            <Ionicons
                                                name="close-circle"
                                                size={19}
                                                color={theme.colors.textSecondary}
                                            />
                                        </Pressable>
                                    </Pressable>
                                );
                            })}
                        </View>

                        <Pressable
                            onPress={handleConfirm}
                            style={[
                                styles.confirmBtn,
                                { backgroundColor: theme.colors.primary },
                            ]}
                            accessibilityRole="button"
                            accessibilityLabel="Add reviewed activities to my day"
                        >
                            <Ionicons name="checkmark" size={18} color={theme.colors.onPrimary} />
                            <Text
                                style={[
                                    styles.confirmBtnText,
                                    { color: theme.colors.onPrimary, fontFamily: theme.fonts.bold },
                                ]}
                            >
                                Add {previewBlocks.length}{" "}
                                {previewBlocks.length === 1 ? "Activity" : "Activities"} to My Day
                            </Text>
                        </Pressable>
                    </View>
                )}
            </ScrollView>
        </ModalSheet>
    );
}

const styles = StyleSheet.create({
    content: {
        gap: 12,
        paddingBottom: 8,
    },
    inputContainer: {
        borderRadius: themeTokens.borderRadius.md,
        borderCurve: "continuous",
        borderWidth: 1,
        overflow: "hidden",
    },
    input: {
        paddingHorizontal: 12,
        paddingTop: 10,
        paddingBottom: 8,
        fontSize: 14,
        minHeight: 88,
        lineHeight: 20,
    },
    inputToolbar: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
    toolbarLeft: {
        flex: 1,
        justifyContent: "center",
    },
    listeningRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    recordingDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    meterBars: {
        flexDirection: "row",
        alignItems: "center",
        gap: 2.5,
        height: 18,
    },
    meterBar: {
        width: 3,
        borderRadius: 2,
    },
    listeningText: {
        fontSize: 12,
    },
    clearText: {
        fontSize: 12,
    },
    voiceHintText: {
        fontSize: 12,
    },
    micButton: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: themeTokens.borderRadius.full,
    },
    micButtonText: {
        fontSize: 12,
    },
    speechErrorBox: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    exampleBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: themeTokens.borderRadius.full,
        borderWidth: 1,
    },
    exampleBtnText: {
        fontSize: 12,
        flex: 1,
    },
    extractBtn: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        height: 44,
        borderRadius: themeTokens.borderRadius.md,
        borderCurve: "continuous",
    },
    extractBtnText: {
        fontSize: 14,
    },
    noticeBox: {
        padding: 12,
        borderRadius: themeTokens.borderRadius.md,
        borderCurve: "continuous",
        borderWidth: 1,
    },
    noticeText: {
        fontSize: 13,
        lineHeight: 18,
    },
    previewSection: {
        gap: 10,
        marginTop: 4,
    },
    previewHeader: {
        flexDirection: "row",
        alignItems: "baseline",
        justifyContent: "space-between",
        gap: 8,
    },
    previewTitle: {
        fontSize: 14,
    },
    previewHint: {
        fontSize: 12,
    },
    suggestedNote: {
        fontSize: 12,
        lineHeight: 16,
    },
    previewList: {
        gap: 8,
    },
    previewCard: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        padding: 10,
        borderRadius: themeTokens.borderRadius.md,
        borderCurve: "continuous",
        borderWidth: 1,
    },
    previewIcon: {
        width: 32,
        height: 32,
        borderRadius: 9,
        borderCurve: "continuous",
        alignItems: "center",
        justifyContent: "center",
    },
    previewCardTop: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        flexWrap: "wrap",
    },
    previewTask: {
        fontSize: 14,
    },
    suggestedBadge: {
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: themeTokens.borderRadius.full,
    },
    suggestedBadgeText: {
        fontSize: 10,
    },
    previewMeta: {
        fontSize: 12,
        marginTop: 2,
    },
    confirmBtn: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        height: 48,
        borderRadius: themeTokens.borderRadius.md,
        borderCurve: "continuous",
        marginTop: 4,
    },
    confirmBtnText: {
        fontSize: 15,
    },
});
