import { Platform } from "react-native";
import { AccentSwatch, getTaskAccent } from "../../constants/categoryColors";
import { GeneratedTheme } from "../../constants/themeGenerator";
import { themeTokens } from "../../constants/themeTokens";
import { hexToRgba } from "../../utils/color";

/**
 * Shared borderless card elevation for setup screens.
 * Differentiates surfaces with soft shadows instead of 1px borders.
 */
export function getSetupCardShadow(
    isDarkMode: boolean,
    shadowColor: string = themeTokens.colors.shadow,
    level: "sm" | "md" = "md"
) {
    const isSm = level === "sm";
    return Platform.select({
        ios: {
            shadowColor,
            shadowOffset: { width: 0, height: isSm ? 2 : 4 },
            shadowOpacity: isDarkMode ? (isSm ? 0.28 : 0.36) : isSm ? 0.06 : 0.09,
            shadowRadius: isSm ? 6 : 12,
        },
        android: {
            elevation: isDarkMode ? (isSm ? 3 : 5) : isSm ? 2 : 4,
            shadowColor,
        },
        web: {
            boxShadow: isDarkMode
                ? `0 ${isSm ? 2 : 4}px ${isSm ? 8 : 16}px ${hexToRgba(shadowColor, isSm ? 0.28 : 0.36)}`
                : `0 ${isSm ? 2 : 4}px ${isSm ? 8 : 14}px ${hexToRgba(shadowColor, isSm ? 0.06 : 0.09)}`,
        },
    });
}

/**
 * Resolves a habit/category's accent swatch using the exact same theme logic
 * as the home page (`getTaskAccent`).
 */
export function getSetupTaskAccent(
    theme: Pick<GeneratedTheme, "isSpectrumTheme" | "colors">,
    categoryKey?: string | null,
    fallbackTitle?: string | null
): AccentSwatch {
    return getTaskAccent(theme, categoryKey || fallbackTitle);
}
