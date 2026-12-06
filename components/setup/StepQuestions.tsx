import React, { useMemo, useRef, useState } from "react";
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
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { useTheme } from "../../context/ThemeContext";
import { themeTokens } from "../../constants/themeTokens";
import * as Haptics from "../../utils/haptics";

if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
    const isNewArch =
        Boolean((globalThis as any).nativeFabricUIManager) ||
        Boolean((globalThis as any).__turboModuleProxy);
    if (!isNewArch) {
        UIManager.setLayoutAnimationEnabledExperimental(true);
    }
}

import {
    buildTasksFromAnswers,
    FOCUS_OPTIONS,
    FocusChoice,
    MEALS_OPTIONS,
    MealsChoice,
    MORNING_OPTIONS,
    MorningChoice,
    QuizOption,
    SetupQuizAnswers,
    UNWIND_OPTIONS,
    UnwindChoice,
} from "./stepQuestionsData";

interface StepQuestionsProps {
    answers: SetupQuizAnswers;
    onChangeAnswers: (next: SetupQuizAnswers) => void;
    onComplete: (generatedTasks: string[]) => void;
    onBack: () => void;
    onSkip: () => void;
}

export function StepQuestions({
    answers,
    onChangeAnswers,
    onComplete,
    onBack,
    onSkip,
}: StepQuestionsProps) {
    const { theme } = useTheme();
    const [questionIndex, setQuestionIndex] = useState<0 | 1 | 2 | 3>(0);
    const autoAdvanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const generatedTasks = useMemo(() => buildTasksFromAnswers(answers), [answers]);

    const goNextQuestion = () => {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        if (questionIndex < 3) {
            setQuestionIndex((prev) => (prev + 1) as 0 | 1 | 2 | 3);
        } else {
            onComplete(generatedTasks);
        }
    };

    const handleBackPress = () => {
        if (autoAdvanceTimer.current) {
            clearTimeout(autoAdvanceTimer.current);
            autoAdvanceTimer.current = null;
        }
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        if (questionIndex > 0) {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            setQuestionIndex((prev) => (prev - 1) as 0 | 1 | 2 | 3);
        } else {
            onBack();
        }
    };

    const scheduleAutoAdvance = () => {
        if (autoAdvanceTimer.current) {
            clearTimeout(autoAdvanceTimer.current);
        }
        autoAdvanceTimer.current = setTimeout(() => {
            autoAdvanceTimer.current = null;
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            setQuestionIndex((prev) => (prev < 3 ? ((prev + 1) as 0 | 1 | 2 | 3) : prev));
        }, 180);
    };

    const handleSelectFocus = (val: FocusChoice) => {
        Haptics.selectionAsync();
        onChangeAnswers({ ...answers, focus: val });
        scheduleAutoAdvance();
    };

    const handleSelectMorning = (val: MorningChoice) => {
        Haptics.selectionAsync();
        onChangeAnswers({ ...answers, morning: val });
        scheduleAutoAdvance();
    };

    const handleSelectMeals = (val: MealsChoice) => {
        Haptics.selectionAsync();
        onChangeAnswers({ ...answers, meals: val });
        scheduleAutoAdvance();
    };

    const handleToggleUnwind = (val: UnwindChoice) => {
        Haptics.selectionAsync();
        const exists = answers.unwind.includes(val);
        const nextUnwind = exists
            ? answers.unwind.filter((u) => u !== val)
            : [...answers.unwind, val];
        onChangeAnswers({ ...answers, unwind: nextUnwind });
    };

    const questionMeta = [
        {
            title: "What's your main focus on weekdays?",
            subtitle: "We'll seed a few core blocks around your day.",
            multi: false,
        },
        {
            title: "How do you like to start your mornings?",
            subtitle: "Pick the morning pace that feels realistic.",
            multi: false,
        },
        {
            title: "Include daily meal & water reminders?",
            subtitle: "Helpful anchors so you don't forget to refuel.",
            multi: false,
        },
        {
            title: "How do you want to move & unwind?",
            subtitle: "Pick any that fit—or skip straight to your schedule.",
            multi: true,
        },
    ][questionIndex];

    const isCurrentAnswered =
        (questionIndex === 0 && answers.focus !== null) ||
        (questionIndex === 1 && answers.morning !== null) ||
        (questionIndex === 2 && answers.meals !== null) ||
        questionIndex === 3;

    const renderOptionCard = <T extends string>(
        option: QuizOption<T>,
        isSelected: boolean,
        onPress: () => void,
        isMulti: boolean
    ) => {
        return (
            <Pressable
                key={option.value}
                onPress={onPress}
                accessibilityRole={isMulti ? "checkbox" : "radio"}
                accessibilityState={{ checked: isSelected, selected: isSelected }}
                accessibilityLabel={`${option.title}. ${option.subtitle}`}
                style={({ pressed }) => [
                    styles.optionCard,
                    {
                        backgroundColor: isSelected
                            ? theme.colors.primarySoft
                            : theme.colors.surface,
                        borderColor: isSelected
                            ? theme.colors.primary
                            : theme.colors.border,
                        opacity: pressed ? 0.9 : 1,
                    },
                ]}
            >
                <View
                    style={[
                        styles.optionIconWrap,
                        {
                            backgroundColor: isSelected
                                ? theme.colors.primary
                                : theme.colors.surfaceMuted,
                        },
                    ]}
                >
                    <Ionicons
                        name={option.icon}
                        size={20}
                        color={isSelected ? theme.colors.onPrimary : theme.colors.text}
                    />
                </View>

                <View style={styles.optionBody}>
                    <Text
                        style={[
                            styles.optionTitle,
                            {
                                color: theme.colors.text,
                                fontFamily: theme.fonts.bold,
                            },
                        ]}
                    >
                        {option.title}
                    </Text>
                    <Text
                        style={[
                            styles.optionSubtitle,
                            {
                                color: theme.colors.textSecondary,
                                fontFamily: theme.fonts.regular,
                            },
                        ]}
                    >
                        {option.subtitle}
                    </Text>
                </View>

                <View
                    style={[
                        styles.checkCircle,
                        {
                            borderColor: isSelected
                                ? theme.colors.primary
                                : theme.colors.border,
                            backgroundColor: isSelected
                                ? theme.colors.primary
                                : "transparent",
                            borderRadius: isMulti ? 8 : 999,
                        },
                    ]}
                >
                    {isSelected && (
                        <Ionicons
                            name="checkmark"
                            size={14}
                            color={theme.colors.onPrimary}
                        />
                    )}
                </View>
            </Pressable>
        );
    };

    return (
        <View style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <View style={styles.headerTop}>
                    <Text
                        style={[
                            styles.stepEyebrow,
                            {
                                color: theme.colors.primary,
                                fontFamily: theme.fonts.bold,
                            },
                        ]}
                    >
                        Step 3 of 4 · Personalize
                    </Text>

                    <Pressable
                        onPress={() => {
                            Haptics.softAsync();
                            onSkip();
                        }}
                        style={styles.skipBtn}
                        hitSlop={10}
                        accessibilityRole="button"
                        accessibilityLabel="Skip setup"
                    >
                        <Text
                            style={[
                                styles.skipText,
                                {
                                    color: theme.colors.textSecondary,
                                    fontFamily: theme.fonts.medium,
                                },
                            ]}
                        >
                            Skip All
                        </Text>
                    </Pressable>
                </View>

                {/* 4-segment mini progress */}
                <View style={styles.segmentRow}>
                    {[0, 1, 2, 3].map((idx) => {
                        const active = idx <= questionIndex;
                        return (
                            <View
                                key={idx}
                                style={[
                                    styles.segmentPill,
                                    {
                                        backgroundColor: active
                                            ? theme.colors.primary
                                            : theme.colors.border,
                                    },
                                ]}
                            />
                        );
                    })}
                    <Text
                        style={[
                            styles.segmentCount,
                            {
                                color: theme.colors.textSecondary,
                                fontFamily: theme.fonts.medium,
                            },
                        ]}
                    >
                        {questionIndex + 1} / 4
                    </Text>
                </View>

                <Text
                    style={[
                        styles.title,
                        {
                            color: theme.colors.text,
                            fontFamily: theme.fonts.bold,
                        },
                    ]}
                >
                    {questionMeta.title}
                </Text>
                <Text
                    style={[
                        styles.subtitle,
                        {
                            color: theme.colors.textSecondary,
                            fontFamily: theme.fonts.regular,
                        },
                    ]}
                >
                    {questionMeta.subtitle}
                </Text>
            </View>

            {/* Options List */}
            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                <Animated.View
                    key={`q-${questionIndex}`}
                    entering={FadeIn.duration(180)}
                    exiting={FadeOut.duration(120)}
                    style={styles.optionsList}
                >
                    {questionIndex === 0 &&
                        FOCUS_OPTIONS.map((opt) =>
                            renderOptionCard(
                                opt,
                                answers.focus === opt.value,
                                () => handleSelectFocus(opt.value),
                                false
                            )
                        )}

                    {questionIndex === 1 &&
                        MORNING_OPTIONS.map((opt) =>
                            renderOptionCard(
                                opt,
                                answers.morning === opt.value,
                                () => handleSelectMorning(opt.value),
                                false
                            )
                        )}

                    {questionIndex === 2 &&
                        MEALS_OPTIONS.map((opt) =>
                            renderOptionCard(
                                opt,
                                answers.meals === opt.value,
                                () => handleSelectMeals(opt.value),
                                false
                            )
                        )}

                    {questionIndex === 3 &&
                        UNWIND_OPTIONS.map((opt) =>
                            renderOptionCard(
                                opt,
                                answers.unwind.includes(opt.value),
                                () => handleToggleUnwind(opt.value),
                                true
                            )
                        )}
                </Animated.View>

                {questionIndex === 3 && generatedTasks.length > 0 && (
                    <View
                        style={[
                            styles.summaryCard,
                            {
                                backgroundColor: theme.colors.surfaceMuted,
                                borderColor: theme.colors.border,
                            },
                        ]}
                    >
                        <View style={styles.summaryHeader}>
                            <Ionicons
                                name="sparkles"
                                size={15}
                                color={theme.colors.primary}
                            />
                            <Text
                                style={[
                                    styles.summaryTitle,
                                    {
                                        color: theme.colors.text,
                                        fontFamily: theme.fonts.bold,
                                    },
                                ]}
                            >
                                Ready to schedule ({generatedTasks.length} habits)
                            </Text>
                        </View>
                        <Text
                            style={[
                                styles.summaryList,
                                {
                                    color: theme.colors.textSecondary,
                                    fontFamily: theme.fonts.regular,
                                },
                            ]}
                        >
                            {generatedTasks.join(" · ")}
                        </Text>
                    </View>
                )}
            </ScrollView>

            {/* Bottom Navigation */}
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
                        {
                            borderColor: theme.colors.border,
                            backgroundColor: theme.colors.surface,
                        },
                    ]}
                    onPress={handleBackPress}
                    accessibilityRole="button"
                    accessibilityLabel="Back"
                >
                    <Ionicons
                        name="arrow-back"
                        size={18}
                        color={theme.colors.text}
                    />
                    <Text
                        style={[
                            styles.backBtnText,
                            {
                                color: theme.colors.text,
                                fontFamily: theme.fonts.bold,
                            },
                        ]}
                    >
                        Back
                    </Text>
                </Pressable>

                <Pressable
                    style={[
                        styles.nextBtn,
                        {
                            backgroundColor: isCurrentAnswered
                                ? theme.colors.primary
                                : theme.colors.surfaceMuted,
                            shadowColor: theme.colors.primary,
                        },
                    ]}
                    onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        goNextQuestion();
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={
                        questionIndex === 3 ? "Build My Schedule" : "Continue"
                    }
                >
                    <Text
                        style={[
                            styles.nextBtnText,
                            {
                                color: isCurrentAnswered
                                    ? theme.colors.onPrimary
                                    : theme.colors.textSecondary,
                                fontFamily: theme.fonts.bold,
                            },
                        ]}
                    >
                        {questionIndex === 3
                            ? generatedTasks.length > 0
                                ? `Build Schedule (${generatedTasks.length})`
                                : "Continue to Schedule"
                            : isCurrentAnswered
                            ? "Next"
                            : "Skip Question"}
                    </Text>
                    <Ionicons
                        name="arrow-forward"
                        size={18}
                        color={
                            isCurrentAnswered
                                ? theme.colors.onPrimary
                                : theme.colors.textSecondary
                        }
                    />
                </Pressable>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        paddingHorizontal: 20,
        paddingTop: 12,
        paddingBottom: 16,
    },
    headerTop: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 12,
    },
    stepEyebrow: {
        fontSize: 12,
        letterSpacing: 0.6,
        textTransform: "uppercase",
    },
    skipBtn: {
        paddingVertical: 4,
        paddingHorizontal: 6,
    },
    skipText: {
        fontSize: 13,
    },
    segmentRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        marginBottom: 14,
    },
    segmentPill: {
        flex: 1,
        height: 4,
        borderRadius: 999,
    },
    segmentCount: {
        fontSize: 12,
        marginLeft: 4,
    },
    title: {
        fontSize: 24,
        lineHeight: 30,
        marginBottom: 6,
    },
    subtitle: {
        fontSize: 14,
        lineHeight: 20,
    },
    scrollContent: {
        paddingHorizontal: 20,
        paddingBottom: 28,
    },
    optionsList: {
        gap: 12,
    },
    optionCard: {
        flexDirection: "row",
        alignItems: "center",
        padding: 16,
        borderRadius: themeTokens.borderRadius.lg,
        borderWidth: 1.5,
        gap: 14,
    },
    optionIconWrap: {
        width: 42,
        height: 42,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
    },
    optionBody: {
        flex: 1,
        gap: 3,
    },
    optionTitle: {
        fontSize: 16,
    },
    optionSubtitle: {
        fontSize: 13,
        lineHeight: 18,
    },
    checkCircle: {
        width: 24,
        height: 24,
        borderWidth: 1.5,
        alignItems: "center",
        justifyContent: "center",
    },
    summaryCard: {
        marginTop: 18,
        padding: 14,
        borderRadius: themeTokens.borderRadius.md,
        borderWidth: 1,
        gap: 6,
    },
    summaryHeader: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    summaryTitle: {
        fontSize: 13,
    },
    summaryList: {
        fontSize: 13,
        lineHeight: 19,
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
    backBtnText: {
        fontSize: 15,
    },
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
    nextBtnText: {
        fontSize: 15,
    },
});
