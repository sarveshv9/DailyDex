import React from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useTheme } from "../../context/ThemeContext";

export interface SetupStepHeaderProps {
    eyebrow?: string;
    title: string;
    subtitle?: string;
    icon?: keyof typeof Ionicons.glyphMap;
    onSkip?: () => void;
    skipLabel?: string;
    gradientHero?: boolean;
}

/**
 * Playful, Duolingo-inspired companion prompt header for setup steps.
 * Places the companion badge & optional Skip pill on the top row so the
 * speech-bubble prompt always gets full width without awkward gaps.
 */
export const SetupStepHeader: React.FC<SetupStepHeaderProps> = ({
    title,
    subtitle,
    icon = "sparkles",
    onSkip,
    skipLabel = "Skip",
}) => {
    const { theme } = useTheme();

    return (
        <Animated.View entering={FadeInDown.duration(260)} style={styles.wrapper}>
            <View style={styles.topRow}>
                <View
                    style={[
                        styles.companionBubble,
                        {
                            backgroundColor: theme.colors.primarySoft,
                            borderColor: theme.colors.primary,
                        },
                        Platform.select({
                            ios: {
                                shadowColor: theme.colors.primary,
                                shadowOffset: { width: 0, height: 3 },
                                shadowOpacity: 0.16,
                                shadowRadius: 6,
                            },
                            android: { elevation: 2 },
                            web: { boxShadow: "0 3px 10px rgba(0,0,0,0.06)" },
                        }),
                    ]}
                >
                    <Ionicons
                        name={icon}
                        size={20}
                        color={theme.colors.primaryText}
                    />
                </View>

                {onSkip ? (
                    <Pressable
                        onPress={onSkip}
                        hitSlop={10}
                        accessibilityRole="button"
                        accessibilityLabel={skipLabel}
                        style={({ pressed }) => [
                            styles.skipBtn,
                            {
                                backgroundColor: theme.colors.surfaceMuted,
                                opacity: pressed ? 0.7 : 1,
                            },
                        ]}
                    >
                        <Text
                            style={[
                                styles.skipText,
                                {
                                    color: theme.colors.textSecondary,
                                    fontFamily: theme.fonts.bold,
                                },
                            ]}
                        >
                            {skipLabel}
                        </Text>
                    </Pressable>
                ) : null}
            </View>

            <View
                style={[
                    styles.speechBubble,
                    {
                        backgroundColor: theme.colors.surface,
                        borderColor: theme.colors.border,
                    },
                    Platform.select({
                        ios: {
                            shadowColor: theme.colors.shadow,
                            shadowOffset: { width: 0, height: 2 },
                            shadowOpacity: theme.isDarkMode ? 0.2 : 0.04,
                            shadowRadius: 6,
                        },
                        android: { elevation: 1 },
                        web: { boxShadow: "0 2px 8px rgba(0,0,0,0.04)" },
                    }),
                ]}
            >
                <Text
                    style={[
                        styles.title,
                        {
                            color: theme.colors.text,
                            fontFamily: theme.fonts.bold,
                        },
                    ]}
                >
                    {title}
                </Text>
                {subtitle ? (
                    <Text
                        style={[
                            styles.subtitle,
                            {
                                color: theme.colors.textSecondary,
                                fontFamily: theme.fonts.regular,
                            },
                        ]}
                    >
                        {subtitle}
                    </Text>
                ) : null}
            </View>
        </Animated.View>
    );
};

const styles = StyleSheet.create({
    wrapper: {
        marginBottom: 16,
        gap: 8,
    },
    topRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    companionBubble: {
        width: 40,
        height: 40,
        borderRadius: 20,
        borderWidth: 2,
        alignItems: "center",
        justifyContent: "center",
    },
    speechBubble: {
        width: "100%",
        borderRadius: 20,
        borderTopLeftRadius: 6,
        borderWidth: 1,
        paddingHorizontal: 16,
        paddingVertical: 13,
        gap: 4,
    },
    title: {
        fontSize: 20,
        lineHeight: 25,
        letterSpacing: -0.3,
    },
    subtitle: {
        fontSize: 13,
        lineHeight: 18,
    },
    skipBtn: {
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 999,
    },
    skipText: {
        fontSize: 12,
    },
});
