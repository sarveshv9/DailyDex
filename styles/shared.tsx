// styles/shared.tsx
import { Platform, StyleSheet } from "react-native";

import { themeTokens } from "../constants/themeTokens";
import { createTheme, GeneratedTheme } from "../constants/themeGenerator";
import {
  DEFAULT_THEME_NAME,
  THEME_ACCENTS,
  ThemeName,
  themeNames,
} from "../constants/themeRegistry";

export { themeTokens, createTheme, THEME_ACCENTS, themeNames, DEFAULT_THEME_NAME };
export type { ThemeName };

export type Theme = GeneratedTheme;

// --- LIGHT & DARK THEME PRESET REGISTRIES (Dynamic from THEME_ACCENTS) ---
export const lightThemes: Record<string, Theme> = Object.fromEntries(
  Object.entries(THEME_ACCENTS).map(([key, config]) => [
    key,
    createTheme(config.lightAccent || config.accent, "light", config.palette?.light, {
      exact: config.exact,
    }),
  ])
);

export const darkThemes: Record<string, Theme> = Object.fromEntries(
  Object.entries(THEME_ACCENTS).map(([key, config]) => [
    key,
    createTheme(config.accent, "dark", config.palette?.dark, {
      exact: config.exact,
    }),
  ])
);

// Backward-compatibility alias
export const themes: Record<string, Theme> = { ...lightThemes };

export const getSharedStyles = (theme: Theme) => {
  return StyleSheet.create({
    container: { flex: 1, width: "100%", height: "100%", backgroundColor: theme.colors.background },
    safeArea: { flex: 1, width: "100%", height: "100%", backgroundColor: theme.colors.background },
    centeredContainer: { flex: 1, justifyContent: "center", alignItems: "center", padding: theme.spacing.xl },
    heading: { fontSize: 28, fontFamily: theme.fonts.bold, color: theme.colors.text, textAlign: "center" },
    headerContainer: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
      backgroundColor: theme.colors.background,
    },
    headerTitle: { fontSize: 22, fontFamily: theme.fonts.bold, color: theme.colors.text },
    primaryButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: theme.colors.primary,
      paddingVertical: 14,
      paddingHorizontal: theme.spacing.xl,
      borderRadius: 999,
      minHeight: 50,
      ...Platform.select({
        ios: {
          shadowColor: theme.colors.primary,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.22,
          shadowRadius: 10,
        },
        android: { elevation: 2 },
        web: { boxShadow: "0 4px 14px rgba(0, 0, 0, 0.12)" },
      }),
    },
    primaryButtonText: { color: theme.colors.onPrimary, fontSize: 15, fontFamily: theme.fonts.bold, textAlign: "center" },
    secondaryButton: {
      backgroundColor: theme.colors.surfaceMuted,
      paddingVertical: 14,
      paddingHorizontal: theme.spacing.xl,
      borderRadius: 999,
      alignItems: "center",
      justifyContent: "center",
      minHeight: 50,
      borderWidth: 0,
    },
    secondaryButtonText: { color: theme.colors.text, fontSize: 15, fontFamily: theme.fonts.medium, textAlign: "center" },
    ghostButton: { backgroundColor: "transparent", paddingVertical: theme.spacing.sm, paddingHorizontal: theme.spacing.md, alignItems: "center", justifyContent: "center", minHeight: 44 },
    destructiveButton: {
      backgroundColor: theme.colors.dangerSoft,
      paddingVertical: 14,
      paddingHorizontal: theme.spacing.xl,
      borderRadius: 999,
      alignItems: "center",
      justifyContent: "center",
      minHeight: 50,
      borderWidth: 0,
    },
    glassCard: {
      backgroundColor: theme.colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.isDarkMode ? theme.colors.rimHighlight : theme.colors.border,
      borderRadius: 24,
      borderCurve: "continuous",
      ...Platform.select({
        ios: {
          shadowColor: theme.colors.shadow,
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.04,
          shadowRadius: 8,
        },
        android: { elevation: 0 },
        web: { boxShadow: "0 2px 10px rgba(0,0,0,0.04)" },
      }),
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: theme.colors.scrim,
      justifyContent: "center",
      alignItems: "center",
      padding: theme.spacing.lg,
    },
    modalBackdrop: {
      ...StyleSheet.absoluteFill,
      backgroundColor: theme.colors.scrim,
    },
    modalContent: {
      width: "100%",
      maxWidth: 480,
      backgroundColor: theme.colors.surfaceElevated,
      borderRadius: theme.borderRadius.lg + 8,
      borderCurve: "continuous",
      borderWidth: theme.isDarkMode ? 1 : 0,
      borderColor: theme.colors.rimHighlight,
      padding: theme.spacing.xl,
      ...Platform.select({
        ios: {
          shadowColor: theme.colors.shadow,
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.15,
          shadowRadius: 20,
        },
        android: {
          elevation: 10,
        },
        web: {
          boxShadow: "0px 8px 24px rgba(0, 0, 0, 0.15)",
        },
      }),
    },
    modalHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: theme.spacing.sm,
      marginBottom: theme.spacing.xs,
    },
    modalTitle: {
      fontSize: 20,
      fontFamily: theme.fonts.bold,
      color: theme.colors.text,
    },
    modalSubtitle: {
      fontSize: 13,
      fontFamily: theme.fonts.regular,
      color: theme.colors.textSecondary,
      marginTop: 2,
    },
    modalCloseButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: theme.colors.surfaceMuted,
      alignItems: "center",
      justifyContent: "center",
    },
    modalHandle: {
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: theme.colors.border,
      alignSelf: "center",
      marginBottom: theme.spacing.sm,
    },
    inputContainer: {
      marginBottom: theme.spacing.md,
      width: "100%",
    },
    inputLabel: {
      ...theme.typography.eyebrow,
      color: theme.colors.textSecondary,
      marginBottom: 8,
    },
    inputWrapper: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.surfaceMuted,
      borderRadius: 18,
      borderCurve: "continuous",
      borderWidth: 0,
      paddingHorizontal: 16,
    },
    textInput: {
      flex: 1,
      height: 48,
      fontSize: 15,
      fontFamily: theme.fonts.medium,
      color: theme.colors.text,
    },
    sectionLabel: {
      ...theme.typography.eyebrow,
      color: theme.colors.textSecondary,
    },
    sectionTitle: {
      fontSize: 18,
      fontFamily: theme.fonts.bold,
      color: theme.colors.text,
    },
    chip: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: theme.spacing.xs,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: 999,
      backgroundColor: theme.colors.surfaceMuted,
      borderWidth: 0,
    },
    chipText: {
      fontSize: 12,
      fontFamily: theme.fonts.medium,
      color: theme.colors.text,
    },
    badge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 12,
      borderCurve: "continuous",
      backgroundColor: theme.colors.primarySoft,
    },
    badgeText: {
      fontSize: 12,
      fontFamily: theme.fonts.bold,
      color: theme.colors.primaryText,
    },
    iconCircle: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: theme.colors.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    iconTile: {
      width: 40,
      height: 40,
      borderRadius: 12,
      borderCurve: "continuous",
      backgroundColor: theme.colors.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    divider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.colors.divider,
      width: "100%",
    },
    bodyText: {
      fontSize: 14,
      fontFamily: theme.fonts.regular,
      color: theme.colors.textSecondary,
      lineHeight: 20,
    },
    settingItem: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 14,
      paddingHorizontal: 16,
      minHeight: 56,
    },
    settingItemText: {
      fontSize: 15,
      fontFamily: theme.fonts.medium,
      color: theme.colors.text,
      letterSpacing: -0.2,
    },
    settingItemSubtext: {
      fontSize: 12,
      fontFamily: theme.fonts.regular,
      color: theme.colors.textSecondary,
      marginTop: 2,
    },
    toggleRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: theme.spacing.md,
    },
  });
};
