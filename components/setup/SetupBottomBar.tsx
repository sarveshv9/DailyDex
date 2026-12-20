import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../../context/ThemeContext";
import { themeTokens } from "../../constants/themeTokens";
import { Button } from "../ui/Button";

export interface SetupBottomBarProps {
    onBack?: () => void;
    onNext: () => void;
    backLabel?: string;
    nextLabel?: string;
    nextDisabled?: boolean;
    nextLoading?: boolean;
    hideBack?: boolean;
    /** Optional right-side icon on the primary CTA (defaults to arrow-forward). Pass null to hide. */
    nextIcon?: React.ReactNode | null;
    /** Optional numeric count rendered inside a circle at the left of the primary CTA pill. */
    nextBadgeCount?: number;
    /** Optional task-specific accent fill & text color for the primary CTA. */
    accentColor?: string;
    accentTextColor?: string;
}

/**
 * Canonical pinned bottom action bar for setup steps.
 * Uses 50px pill Buttons matching shared.primaryButton with single-line auto-fit
 * so longer labels never overflow on compact viewports.
 */
export const SetupBottomBar: React.FC<SetupBottomBarProps> = ({
    onBack,
    onNext,
    backLabel = "Back",
    nextLabel = "Continue",
    nextDisabled = false,
    nextLoading = false,
    hideBack = false,
    nextIcon,
    nextBadgeCount,
    accentColor,
    accentTextColor,
}) => {
    const { theme } = useTheme();
    const insets = useSafeAreaInsets();
    const ctaTextColor = accentTextColor ?? theme.colors.onPrimary;

    const resolvedNextIcon =
        nextIcon === null ? undefined : (
            nextIcon ?? (
                <Ionicons
                    name="arrow-forward"
                    size={17}
                    color={ctaTextColor}
                />
            )
        );

    return (
        <View
            style={[
                styles.bottomBar,
                {
                    backgroundColor: theme.colors.surface,
                    borderTopColor: theme.colors.divider,
                    paddingBottom: Math.max(insets.bottom, 16),
                },
            ]}
        >
            {!hideBack && onBack ? (
                <View style={styles.backWrap}>
                    <Button
                        title={backLabel}
                        variant="secondary"
                        size="md"
                        fullWidth
                        singleLine
                        onPress={onBack}
                        style={styles.pillBtn}
                        textStyle={styles.backText}
                    />
                </View>
            ) : null}
            <View style={styles.nextWrap}>
                <Button
                    title={nextLabel}
                    variant="primary"
                    size="md"
                    fullWidth
                    singleLine
                    onPress={onNext}
                    disabled={nextDisabled}
                    loading={nextLoading}
                    icon={resolvedNextIcon}
                    iconPosition="right"
                    style={[
                        styles.pillBtn,
                        accentColor ? { backgroundColor: accentColor } : undefined,
                    ]}
                    textStyle={[
                        styles.nextText,
                        accentTextColor ? { color: accentTextColor } : undefined,
                    ]}
                />
                {typeof nextBadgeCount === "number" && nextBadgeCount > 0 ? (
                    <View
                        pointerEvents="none"
                        style={[
                            styles.leftCountCircle,
                            { backgroundColor: themeTokens.colors.white },
                        ]}
                    >
                        <Text
                            style={[
                                styles.leftCountText,
                                {
                                    color: themeTokens.colors.ink,
                                    fontFamily: theme.fonts.bold,
                                },
                            ]}
                        >
                            {nextBadgeCount}
                        </Text>
                    </View>
                ) : null}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    bottomBar: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingHorizontal: 20,
        paddingTop: 14,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
    backWrap: {
        minWidth: 88,
    },
    nextWrap: {
        flex: 1,
        position: "relative",
        justifyContent: "center",
    },
    leftCountCircle: {
        position: "absolute",
        left: 13,
        width: 26,
        height: 26,
        borderRadius: 13,
        alignItems: "center",
        justifyContent: "center",
        zIndex: 2,
    },
    leftCountText: {
        fontSize: 13,
        fontVariant: ["tabular-nums"],
    },
    pillBtn: {
        minHeight: 50,
        paddingHorizontal: 18,
    },
    backText: {
        fontSize: 15,
    },
    nextText: {
        fontSize: 15,
    },
});
