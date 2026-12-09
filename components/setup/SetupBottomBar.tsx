import React from "react";
import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../../context/ThemeContext";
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
}) => {
    const { theme } = useTheme();
    const insets = useSafeAreaInsets();

    const resolvedNextIcon =
        nextIcon === null ? undefined : (
            nextIcon ?? (
                <Ionicons
                    name="arrow-forward"
                    size={17}
                    color={theme.colors.onPrimary}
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
                    style={styles.pillBtn}
                    textStyle={styles.nextText}
                />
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
