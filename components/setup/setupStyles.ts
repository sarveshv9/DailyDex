import { Platform } from "react-native";
import { FALLBACK_CATEGORY_COLORS, getCategoryColor } from "../../constants/categoryColors";
import { hexToRgba } from "../../utils/color";

const CATEGORY_ALIASES: Record<string, string> = {
    deep_work: "study",
    work: "study",
    read: "reflect",
    family_time: "tea_journal",
};

/**
 * Shared borderless card elevation for setup screens.
 * Differentiates surfaces with soft shadows instead of 1px borders.
 */
export function getSetupCardShadow(
    isDarkMode: boolean,
    shadowColor: string = "#000000",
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
 * Resolves a habit/category's accent color and soft background tint.
 */
export function getActivityColorPair(
    categoryKey: string | undefined,
    isDarkMode: boolean,
    fallbackColor: string
): { color: string; softBg: string } {
    const normalized = categoryKey ? (CATEGORY_ALIASES[categoryKey] ?? categoryKey) : undefined;
    let resolved = normalized ? getCategoryColor(normalized, isDarkMode) : undefined;
    if (!resolved && categoryKey) {
        let hash = 0;
        for (let i = 0; i < categoryKey.length; i++) {
            hash = (hash * 31 + categoryKey.charCodeAt(i)) >>> 0;
        }
        resolved = FALLBACK_CATEGORY_COLORS[hash % FALLBACK_CATEGORY_COLORS.length];
    }
    const finalColor = resolved ?? fallbackColor;
    return {
        color: finalColor,
        softBg: hexToRgba(finalColor, isDarkMode ? 0.13 : 0.08),
    };
}
