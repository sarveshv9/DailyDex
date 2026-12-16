import React, { useEffect, useMemo } from "react";
import { ActivityIndicator, Platform, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInDown } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { themeTokens } from "../../constants/themeTokens";
import * as Haptics from "../../utils/haptics";
import { Button } from "../ui/Button";
import { G2View } from "../ui/G2View";
import { AnimatedG2View } from "../ui/G2View";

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
    const { theme, isDarkMode } = useTheme();

    useEffect(() => {
        if (status === "saved") {
            Haptics.celebrateAsync();
        }
    }, [status]);

    const gradientColors = useMemo(
        () =>
            status === "error"
                ? ([theme.colors.dangerSoft, theme.colors.surface, theme.colors.surface] as const)
                : theme.gradients.hero,
        [status, theme.colors.dangerSoft, theme.colors.surface, theme.gradients.hero]
    );

    const iconContainerBg = isDarkMode
        ? "rgba(255, 255, 255, 0.12)"
        : "rgba(255, 255, 255, 0.85)";

    return (
        <View style={styles.container}>
            <View style={styles.center}>
                <AnimatedG2View
                    entering={FadeInDown.duration(300)}
                    style={[
                        styles.heroCard,
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor:
                                status === "error"
                                    ? theme.colors.danger
                                    : theme.colors.primary,
                            shadowOpacity: isDarkMode ? 0.3 : 0.05,
                        },
                    ]}
                >
                    <LinearGradient
                        colors={gradientColors}
                        locations={theme.gradients.heroLocations}
                        start={theme.gradients.direction.start}
                        end={theme.gradients.direction.end}
                        style={styles.heroCardInner}
                    >
                        <G2View
                            style={[
                                styles.badge,
                                {
                                    backgroundColor: iconContainerBg,
                                    borderColor:
                                        status === "error"
                                            ? theme.colors.danger
                                            : theme.colors.primary,
                                    shadowColor:
                                        status === "error"
                                            ? theme.colors.danger
                                            : theme.colors.primary,
                                },
                            ]}
                        >
                            {status === "saving" ? (
                                <ActivityIndicator size="large" color={theme.colors.primary} />
                            ) : (
                                <Ionicons
                                    name={
                                        status === "error"
                                            ? "alert-circle-outline"
                                            : "sparkles"
                                    }
                                    size={40}
                                    color={
                                        status === "error"
                                            ? theme.colors.dangerText
                                            : theme.colors.primaryText
                                    }
                                />
                            )}
                        </G2View>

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
                                : "You're all set!"}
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
                            {status === "saving"
                                ? "Putting your daily schedule in place."
                                : status === "error"
                                ? "Something went wrong while saving your routine. Please try again."
                                : `Your day is ready: ${routineCount} routine${routineCount === 1 ? "" : "s"} scheduled.`}
                        </Text>
                    </LinearGradient>
                </AnimatedG2View>

                {status === "saved" ? (
                    <Animated.View
                        entering={FadeInDown.duration(320).delay(90)}
                        style={styles.bentoRow}
                    >
                        <G2View
                            style={[
                                styles.bentoCard,
                                {
                                    backgroundColor: theme.colors.surface,
                                    borderColor: theme.colors.divider,
                                    shadowOpacity: isDarkMode ? 0.24 : 0.04,
                                },
                            ]}
                        >
                            <G2View
                                style={[
                                    styles.bentoIcon,
                                    { backgroundColor: theme.colors.primarySoft },
                                ]}
                            >
                                <Ionicons
                                    name="calendar-outline"
                                    size={20}
                                    color={theme.colors.primaryText}
                                />
                            </G2View>
                            <View style={styles.bentoTextCol}>
                                <Text
                                    style={[
                                        styles.bentoMetric,
                                        {
                                            color: theme.colors.text,
                                            fontFamily: theme.fonts.bold,
                                        },
                                    ]}
                                >
                                    {routineCount}
                                </Text>
                                <Text
                                    style={[
                                        styles.bentoLabel,
                                        {
                                            color: theme.colors.textSecondary,
                                            fontFamily: theme.fonts.medium,
                                        },
                                    ]}
                                >
                                    {routineCount === 1
                                        ? "Routine Scheduled"
                                        : "Routines Scheduled"}
                                </Text>
                            </View>
                        </G2View>

                        <G2View
                            style={[
                                styles.bentoCard,
                                {
                                    backgroundColor: theme.colors.surface,
                                    borderColor: theme.colors.divider,
                                    shadowOpacity: isDarkMode ? 0.24 : 0.04,
                                },
                            ]}
                        >
                            <G2View
                                style={[
                                    styles.bentoIcon,
                                    { backgroundColor: theme.colors.primarySoft },
                                ]}
                            >
                                <Ionicons
                                    name="timer-outline"
                                    size={20}
                                    color={theme.colors.primaryText}
                                />
                            </G2View>
                            <View style={styles.bentoTextCol}>
                                <Text
                                    style={[
                                        styles.bentoMetric,
                                        {
                                            color: theme.colors.text,
                                            fontFamily: theme.fonts.bold,
                                        },
                                    ]}
                                >
                                    Ready
                                </Text>
                                <Text
                                    style={[
                                        styles.bentoLabel,
                                        {
                                            color: theme.colors.textSecondary,
                                            fontFamily: theme.fonts.medium,
                                        },
                                    ]}
                                >
                                    Daily Focus & Timers
                                </Text>
                            </View>
                        </G2View>
                    </Animated.View>
                ) : null}
            </View>

            <View style={styles.footer}>
                {status === "error" ? (
                    <>
                        <Button
                            title="Try Again"
                            variant="primary"
                            size="lg"
                            fullWidth
                            haptic="medium"
                            onPress={onRetrySave}
                        />
                        <Button
                            title="Back to Review"
                            variant="ghost"
                            fullWidth
                            onPress={onBack}
                        />
                    </>
                ) : (
                    <Button
                        title="Start using Zen"
                        variant="primary"
                        size="lg"
                        fullWidth
                        haptic="medium"
                        disabled={status === "saving"}
                        icon={
                            <Ionicons
                                name="arrow-forward"
                                size={18}
                                color={theme.colors.onPrimary}
                            />
                        }
                        iconPosition="right"
                        onPress={onEnterApp}
                    />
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
        justifyContent: "center",
        gap: 16,
    },
    heroCard: {
        width: "100%",
        borderRadius: 28,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderBottomWidth: 3.5,
        overflow: "hidden",
        ...Platform.select({
            ios: {
                shadowColor: themeTokens.colors.shadow,
                shadowOffset: { width: 0, height: 4 },
                shadowRadius: 12,
            },
            android: {
                elevation: 2,
            },
            web: {
                boxShadow: "0 4px 16px rgba(0, 0, 0, 0.04)",
            },
        }),
    },
    heroCardInner: {
        alignItems: "center",
        paddingHorizontal: 24,
        paddingVertical: 32,
    },
    badge: {
        width: 78,
        height: 78,
        borderRadius: 24,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderBottomWidth: 3,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 20,
        ...Platform.select({
            ios: {
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.12,
                shadowRadius: 6,
            },
            android: {
                elevation: 1,
            },
            web: {
                boxShadow: "0 2px 8px rgba(0, 0, 0, 0.04)",
            },
        }),
    },
    title: {
        fontSize: 28,
        lineHeight: 34,
        textAlign: "center",
        marginBottom: 10,
        letterSpacing: -0.3,
    },
    subtitle: {
        fontSize: 15,
        lineHeight: 22,
        textAlign: "center",
        maxWidth: 300,
    },
    bentoRow: {
        width: "100%",
        flexDirection: "row",
        gap: 12,
    },
    bentoCard: {
        flex: 1,
        borderRadius: 22,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderBottomWidth: 3.5,
        padding: 16,
        gap: 12,
        ...Platform.select({
            ios: {
                shadowColor: themeTokens.colors.shadow,
                shadowOffset: { width: 0, height: 2 },
                shadowRadius: 8,
            },
            android: {
                elevation: 1,
            },
            web: {
                boxShadow: "0 2px 10px rgba(0, 0, 0, 0.03)",
            },
        }),
    },
    bentoIcon: {
        width: 40,
        height: 40,
        borderRadius: 12,
        borderCurve: "continuous",
        alignItems: "center",
        justifyContent: "center",
    },
    bentoTextCol: {
        gap: 3,
    },
    bentoMetric: {
        fontSize: 22,
        lineHeight: 26,
        fontVariant: ["tabular-nums"],
    },
    bentoLabel: {
        fontSize: 12.5,
        lineHeight: 17,
    },
    footer: {
        gap: 10,
    },
});
