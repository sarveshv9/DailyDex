import React, { useEffect } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { themeTokens } from "../../constants/themeTokens";
import * as Haptics from "../../utils/haptics";

interface StepDoneProps {
    routineCount: number;
    status: "saving" | "saved" | "error";
    onRetrySave: () => void;
    onEnterApp: () => void;
    onBack: () => void;
}

export function StepDone({
    routineCount,
    status,
    onRetrySave,
    onEnterApp,
    onBack,
}: StepDoneProps) {
    const { theme } = useTheme();

    useEffect(() => {
        if (status === "saved") {
            Haptics.celebrateAsync();
        }
    }, [status]);

    return (
        <View style={styles.container}>
            <View style={styles.center}>
                <Animated.View
                    entering={FadeInDown.duration(300)}
                    style={[
                        styles.badge,
                        {
                            backgroundColor:
                                status === "error"
                                    ? theme.colors.dangerSoft
                                    : theme.colors.primarySoft,
                        },
                    ]}
                >
                    {status === "saving" ? (
                        <ActivityIndicator size="large" color={theme.colors.primary} />
                    ) : (
                        <Ionicons
                            name={status === "error" ? "alert-circle-outline" : "checkmark-circle"}
                            size={44}
                            color={
                                status === "error"
                                    ? theme.colors.dangerText
                                    : theme.colors.primary
                            }
                        />
                    )}
                </Animated.View>

                <Text
                    style={[
                        styles.title,
                        { color: theme.colors.text, fontFamily: theme.fonts.bold },
                    ]}
                >
                    {status === "saving"
                        ? "Saving your rhythm…"
                        : status === "error"
                        ? "Couldn't save just yet"
                        : "You're all set"}
                </Text>

                <Text
                    style={[
                        styles.subtitle,
                        { color: theme.colors.textSecondary, fontFamily: theme.fonts.regular },
                    ]}
                >
                    {status === "saving"
                        ? "Putting your daily schedule in place."
                        : status === "error"
                        ? "Something went wrong while saving your routine. Please try again."
                        : `Your day is ready: ${routineCount} routine${routineCount === 1 ? "" : "s"} scheduled.`}
                </Text>
            </View>

            <View style={styles.footer}>
                {status === "error" ? (
                    <>
                        <Pressable
                            onPress={() => {
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                                onRetrySave();
                            }}
                            style={[
                                styles.primaryBtn,
                                {
                                    backgroundColor: theme.colors.primary,
                                    shadowColor: theme.colors.primary,
                                },
                            ]}
                            accessibilityRole="button"
                            accessibilityLabel="Try saving again"
                        >
                            <Text
                                style={[
                                    styles.primaryBtnText,
                                    { color: theme.colors.onPrimary, fontFamily: theme.fonts.bold },
                                ]}
                            >
                                Try Again
                            </Text>
                        </Pressable>
                        <Pressable
                            onPress={onBack}
                            style={styles.secondaryLink}
                            accessibilityRole="button"
                            accessibilityLabel="Back to review"
                        >
                            <Text
                                style={[
                                    styles.secondaryLinkText,
                                    { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium },
                                ]}
                            >
                                Back to Review
                            </Text>
                        </Pressable>
                    </>
                ) : (
                    <Pressable
                        onPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                            onEnterApp();
                        }}
                        disabled={status === "saving"}
                        style={[
                            styles.primaryBtn,
                            {
                                backgroundColor: theme.colors.primary,
                                shadowColor: theme.colors.primary,
                                opacity: status === "saving" ? 0.6 : 1,
                            },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel="Start using Zen"
                    >
                        <Text
                            style={[
                                styles.primaryBtnText,
                                { color: theme.colors.onPrimary, fontFamily: theme.fonts.bold },
                            ]}
                        >
                            Start using Zen
                        </Text>
                        <Ionicons name="arrow-forward" size={18} color={theme.colors.onPrimary} />
                    </Pressable>
                )}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        paddingHorizontal: 24,
        justifyContent: "space-between",
        paddingBottom: 24,
    },
    center: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 12,
    },
    badge: {
        width: 88,
        height: 88,
        borderRadius: 28,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 22,
    },
    title: {
        fontSize: 28,
        lineHeight: 34,
        textAlign: "center",
        marginBottom: 10,
    },
    subtitle: {
        fontSize: 15,
        lineHeight: 22,
        textAlign: "center",
        maxWidth: 300,
    },
    footer: {
        gap: 10,
    },
    primaryBtn: {
        height: 54,
        borderRadius: themeTokens.borderRadius.lg,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.25,
        shadowRadius: 12,
        elevation: 4,
    },
    primaryBtnText: {
        fontSize: 16,
    },
    secondaryLink: {
        height: 44,
        alignItems: "center",
        justifyContent: "center",
    },
    secondaryLinkText: {
        fontSize: 14,
    },
});
