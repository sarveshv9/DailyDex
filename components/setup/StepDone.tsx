import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Image, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
    Easing,
    FadeInDown,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withRepeat,
    withSequence,
    withTiming,
} from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { THEME_ACCENTS } from "../../constants/themeRegistry";
import { themeTokens } from "../../constants/themeTokens";
import { useTheme } from "../../context/ThemeContext";
import { hexToRgba } from "../../utils/color";
import * as Haptics from "../../utils/haptics";
import { Button } from "../ui/Button";
import { AnimatedG2View, G2View } from "../ui/G2View";
import { getSetupCardShadow } from "./setupStyles";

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
    const { theme, isDarkMode, themeName, customThemes } = useTheme();
    const reduceMotion = useReducedMotion();
    const [imgFailed, setImgFailed] = useState(false);

    const floatY = useSharedValue(0);

    useEffect(() => {
        if (status === "saved") {
            Haptics.celebrateAsync();
        }
    }, [status]);

    useEffect(() => {
        if (reduceMotion) return;
        floatY.value = withRepeat(
            withSequence(
                withTiming(-7, { duration: 1600, easing: Easing.inOut(Easing.ease) }),
                withTiming(0, { duration: 1600, easing: Easing.inOut(Easing.ease) })
            ),
            -1,
            true
        );
    }, [floatY, reduceMotion]);

    const floatStyle = useAnimatedStyle(() => ({
        transform: [{ translateY: floatY.value }],
    }));

    const themeMeta = useMemo(() => {
        const preset = THEME_ACCENTS[themeName];
        const custom = customThemes?.[themeName];
        const label = preset?.label ?? custom?.name ?? "Zen";
        const spriteUrl =
            preset?.spriteUrl ??
            (preset?.pokemonId
                ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${preset.pokemonId}.png`
                : custom?.pokemonId
                ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${custom.pokemonId}.png`
                : null);
        return { label, spriteUrl };
    }, [themeName, customThemes]);

    const cardShadow = getSetupCardShadow(isDarkMode, theme.colors.shadow, "md");
    const glowColor =
        status === "error" ? theme.colors.danger : theme.colors.primary;

    return (
        <View style={styles.container}>
            <View style={styles.center}>
                <AnimatedG2View
                    entering={FadeInDown.duration(360)}
                    style={[
                        styles.heroCard,
                        { backgroundColor: theme.colors.surface },
                        cardShadow,
                    ]}
                >
                    <LinearGradient
                        colors={
                            status === "error"
                                ? [theme.colors.dangerSoft, theme.colors.surface]
                                : [
                                      hexToRgba(theme.colors.primary, isDarkMode ? 0.22 : 0.16),
                                      hexToRgba(theme.colors.primary, isDarkMode ? 0.06 : 0.04),
                                      theme.colors.surface,
                                  ]
                        }
                        locations={status === "error" ? [0, 1] : [0, 0.52, 1]}
                        start={{ x: 0.5, y: 0 }}
                        end={{ x: 0.5, y: 1 }}
                        style={styles.heroGradient}
                    >
                        {/* Top companion tag */}
                        <View
                            style={[
                                styles.themePill,
                                {
                                    backgroundColor: isDarkMode
                                        ? "rgba(255,255,255,0.08)"
                                        : "rgba(255,255,255,0.82)",
                                },
                            ]}
                        >
                            <Ionicons
                                name={status === "error" ? "alert-circle" : "sparkles"}
                                size={13}
                                color={
                                    status === "error"
                                        ? theme.colors.dangerText
                                        : theme.colors.primaryText
                                }
                            />
                            <Text
                                style={[
                                    styles.themePillText,
                                    {
                                        color:
                                            status === "error"
                                                ? theme.colors.dangerText
                                                : theme.colors.text,
                                        fontFamily: theme.fonts.bold,
                                    },
                                ]}
                            >
                                {themeMeta.label}
                            </Text>
                        </View>

                        {/* Floating Mascot / Pokéball Stage */}
                        <Animated.View style={[styles.mascotStage, floatStyle]}>
                            <View
                                style={[
                                    styles.mascotHalo,
                                    {
                                        backgroundColor: hexToRgba(
                                            glowColor,
                                            isDarkMode ? 0.18 : 0.12
                                        ),
                                    },
                                ]}
                            />
                            <G2View
                                style={[
                                    styles.mascotInnerRing,
                                    {
                                        backgroundColor: isDarkMode
                                            ? theme.colors.surfaceElevated
                                            : "rgba(255,255,255,0.92)",
                                    },
                                    getSetupCardShadow(isDarkMode, glowColor, "sm"),
                                ]}
                            >
                                {status === "saving" ? (
                                    <ActivityIndicator size="large" color={theme.colors.primary} />
                                ) : status === "error" || !themeMeta.spriteUrl || imgFailed ? (
                                    <Ionicons
                                        name={status === "error" ? "alert-circle-outline" : "sparkles"}
                                        size={48}
                                        color={
                                            status === "error"
                                                ? theme.colors.dangerText
                                                : theme.colors.primaryText
                                        }
                                    />
                                ) : (
                                    <Image
                                        source={{ uri: themeMeta.spriteUrl }}
                                        style={styles.mascotImage}
                                        resizeMode="contain"
                                        onError={() => setImgFailed(true)}
                                    />
                                )}
                            </G2View>

                            {status === "saved" ? (
                                <View
                                    style={[
                                        styles.checkCornerBadge,
                                        {
                                            backgroundColor: theme.colors.success,
                                            borderColor: theme.colors.surface,
                                        },
                                    ]}
                                >
                                    <Ionicons name="checkmark" size={14} color={themeTokens.colors.white} />
                                </View>
                            ) : null}
                        </Animated.View>

                        {/* Editorial celebration copy */}
                        <View style={styles.copyBlock}>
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
                                    : "Your daily rhythm is ready for the journey ahead."}
                            </Text>
                        </View>

                        {/* Minimal stat pills */}
                        {status === "saved" ? (
                            <View style={styles.statsRow}>
                                <View
                                    style={[
                                        styles.statPill,
                                        { backgroundColor: theme.colors.surfaceMuted },
                                    ]}
                                >
                                    <Ionicons
                                        name="calendar-outline"
                                        size={14}
                                        color={theme.colors.textSecondary}
                                    />
                                    <Text
                                        style={[
                                            styles.statPillText,
                                            { color: theme.colors.text, fontFamily: theme.fonts.bold },
                                        ]}
                                    >
                                        {routineCount} {routineCount === 1 ? "routine" : "routines"}
                                    </Text>
                                </View>
                                <View
                                    style={[
                                        styles.statPill,
                                        { backgroundColor: theme.colors.surfaceMuted },
                                    ]}
                                >
                                    <Ionicons
                                        name="flash-outline"
                                        size={14}
                                        color={theme.colors.textSecondary}
                                    />
                                    <Text
                                        style={[
                                            styles.statPillText,
                                            { color: theme.colors.text, fontFamily: theme.fonts.bold },
                                        ]}
                                    >
                                        Focus ready
                                    </Text>
                                </View>
                            </View>
                        ) : null}
                    </LinearGradient>
                </AnimatedG2View>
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
        paddingHorizontal: 22,
        justifyContent: "space-between",
        paddingBottom: 24,
    },
    center: {
        flex: 1,
        justifyContent: "center",
    },
    heroCard: {
        width: "100%",
        borderRadius: 32,
        borderCurve: "continuous",
    },
    heroGradient: {
        alignItems: "center",
        paddingHorizontal: 24,
        paddingTop: 24,
        paddingBottom: 28,
        borderRadius: 32,
        borderCurve: "continuous",
        overflow: "hidden",
        gap: 20,
    },
    themePill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 999,
    },
    themePillText: {
        fontSize: 12,
        letterSpacing: 0.2,
    },
    mascotStage: {
        width: 140,
        height: 140,
        alignItems: "center",
        justifyContent: "center",
        position: "relative",
    },
    mascotHalo: {
        position: "absolute",
        width: 136,
        height: 136,
        borderRadius: 68,
    },
    mascotInnerRing: {
        width: 108,
        height: 108,
        borderRadius: 54,
        alignItems: "center",
        justifyContent: "center",
    },
    mascotImage: {
        width: 78,
        height: 78,
    },
    checkCornerBadge: {
        position: "absolute",
        bottom: 14,
        right: 14,
        width: 28,
        height: 28,
        borderRadius: 14,
        borderWidth: 2.5,
        alignItems: "center",
        justifyContent: "center",
    },
    copyBlock: {
        alignItems: "center",
        gap: 8,
    },
    title: {
        fontSize: 30,
        lineHeight: 36,
        textAlign: "center",
        letterSpacing: -0.6,
    },
    subtitle: {
        fontSize: 15,
        lineHeight: 22,
        textAlign: "center",
        maxWidth: 280,
    },
    statsRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        marginTop: 2,
    },
    statPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 13,
        paddingVertical: 8,
        borderRadius: 999,
    },
    statPillText: {
        fontSize: 12.5,
        fontVariant: ["tabular-nums"],
    },
    footer: {
        gap: 10,
    },
});
