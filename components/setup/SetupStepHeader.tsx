import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { hexToRgba } from "../../utils/color";

export interface SetupStepHeaderProps {
    eyebrow?: string;
    title: string;
    subtitle?: string;
    icon?: keyof typeof Ionicons.glyphMap;
    accentColor?: string;
    accentSoftColor?: string;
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
    eyebrow,
    title,
    subtitle,
    icon = "sparkles",
    accentColor,
    accentSoftColor,
    onSkip,
    skipLabel = "Skip",
}) => {
    const { theme } = useTheme();
    const badgeColor = accentColor ?? theme.colors.textSecondary;
    const badgeSoftBg = accentSoftColor
        ?? (accentColor
            ? hexToRgba(accentColor, theme.isDarkMode ? 0.13 : 0.08)
            : theme.colors.surfaceMuted);

    return (
        <View style={styles.wrapper}>
            <View style={styles.topRow}>
                <View
                    style={[
                        styles.contextPill,
                        { backgroundColor: badgeSoftBg },
                    ]}
                >
                    <Ionicons
                        name={icon}
                        size={15}
                        color={badgeColor}
                    />
                    <Text
                        style={[
                            styles.eyebrowText,
                            { color: badgeColor, fontFamily: theme.fonts.bold },
                        ]}
                        numberOfLines={1}
                    >
                        {eyebrow || "Your routine"}
                    </Text>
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

            <View style={styles.titleBlock}>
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
        </View>
    );
};

const styles = StyleSheet.create({
    wrapper: {
        marginBottom: 18,
        gap: 12,
    },
    topRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 10,
    },
    contextPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 7,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 999,
        flexShrink: 1,
    },
    eyebrowText: {
        fontSize: 12,
        letterSpacing: 0.2,
    },
    titleBlock: {
        gap: 6,
        paddingHorizontal: 2,
    },
    title: {
        fontSize: 26,
        lineHeight: 32,
        letterSpacing: -0.6,
    },
    subtitle: {
        fontSize: 14,
        lineHeight: 20,
    },
    skipBtn: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 999,
    },
    skipText: {
        fontSize: 12,
    },
});
