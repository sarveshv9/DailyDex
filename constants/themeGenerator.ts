/**
 * constants/themeGenerator.ts
 *
 * Theme GENERATOR ("Warm Tactile Sanctuary"):
 * Given an accent hex and a mode ('light' | 'dark'), produces a complete,
 * contrast-guaranteed, tactile Theme object with warm tinted neutrals.
 *
 * CRITICAL: Zero imports from react-native, expo, or stores.
 * Must run cleanly in plain Node.js / tsx environments.
 */

import {
  blendOpaque,
  clampForContrast,
  deriveOnPrimary,
  derivePrimaryText,
  normalizeHex,
  scaleChroma,
} from "../utils/color";
import { themeTokens } from "./themeTokens";

export interface ThemeColors {
  // Primary / accent tokens
  primary: string;
  onPrimary: string;
  primarySoft: string;
  primaryText: string;

  // Direction A surface scale (background -> surface -> surfaceMuted -> surfaceElevated)
  background: string;
  surface: string;
  surfaceMuted: string;
  surfaceElevated: string;
  border: string;
  divider: string;
  rimHighlight: string;
  text: string;
  textSecondary: string;
  track: string;
  switchTrackOff: string;
  shadow: string;
  scrim: string;

  // Semantic status
  danger: string;
  dangerSoft: string;
  dangerText: string;
  warning: string;
  warningSoft: string;
  warningText: string;
  success: string;
  successText: string;
  info: string;
  infoText: string;
}

export interface ThemeGlass {
  cardBg: string;
  borderColor: string;
  shadowOpacity: number;
  iconTintAlpha: string;
  neutralFill: string;
}

export interface GeneratedTheme {
  isDarkMode: boolean;
  accentInput: string;
  wasAdjusted: boolean;
  colors: ThemeColors;
  glass: ThemeGlass;
  fonts: {
    regular: string;
    medium: string;
    bold: string;
    lightItalic: string;
  };
  typography: typeof themeTokens.typography;
  spacing: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
  };
  borderRadius: {
    sm: number;
    md: number;
    lg: number;
    xl: number;
  };
  icons: {
    stroke: number;
    sm: number;
    md: number;
    lg: number;
  };
}

export const SURFACE_NEUTRALS = {
  dark: {
    baseBackground: "#0D0D0F",
    cardSurface: "#17171B",
    cardSurfaceMuted: "#212127",
    cardSurfaceElevated: "#26262D",
    cardBorder: "rgba(255, 252, 245, 0.09)",
    divider: "rgba(255, 252, 245, 0.08)",
    rimHighlight: "rgba(255, 252, 245, 0.10)",
    track: "rgba(255, 252, 245, 0.10)",
    switchTrackOff: "#3A3940",
    primaryText: "#F5F3EE",
    secondaryText: "#B3AFA6",
  },
  light: {
    baseBackground: "#F7F4EE",
    cardSurface: "#FFFFFF",
    cardSurfaceMuted: "#EFECE5",
    cardSurfaceElevated: "#FFFDF9",
    cardBorder: "rgba(24, 22, 18, 0.07)",
    divider: "rgba(24, 22, 18, 0.08)",
    rimHighlight: "rgba(255, 255, 255, 0.85)",
    track: "rgba(27, 25, 23, 0.08)",
    switchTrackOff: "#D6D2C9",
    primaryText: "#1B1917",
    secondaryText: "#5A554E",
  },
} as const;

// Global memoization cache: `${accentHex}|${mode}` -> GeneratedTheme
const themeCache = new Map<string, GeneratedTheme>();

// Track warned accents to warn only once in development
const warnedAccents = new Set<string>();

export function createTheme(
  rawAccentHex: string,
  mode: "light" | "dark"
): GeneratedTheme {
  const normAccent = normalizeHex(rawAccentHex);
  const cacheKey = `${normAccent}|${mode}`;

  const cached = themeCache.get(cacheKey);
  if (cached) return cached;

  const isDark = mode === "dark";
  const neutrals = isDark ? SURFACE_NEUTRALS.dark : SURFACE_NEUTRALS.light;

  // 1. ACCENT DERIVATION (computed against base neutral first so we can safely tint surfaces)
  const tunedAccent = isDark ? scaleChroma(normAccent, 0.9) : scaleChroma(normAccent, 0.92);
  const fillMinContrast = isDark ? 3.0 : 2.0;
  const clamped = clampForContrast(tunedAccent, neutrals.baseBackground, fillMinContrast, mode);
  const primary = clamped.hex;
  const wasAdjusted = clamped.wasAdjusted;

  if (
    wasAdjusted &&
    typeof __DEV__ !== "undefined" &&
    __DEV__ &&
    !warnedAccents.has(cacheKey)
  ) {
    warnedAccents.add(cacheKey);
    console.warn(
      `[ZenThemeGenerator] Accent ${normAccent} adjusted to ${primary} in ${mode} mode for WCAG readability.`
    );
  }

  // 2. DIRECTION A NEUTRALS WITH SUBTLE ACCENT WARMTH TINT
  const background = blendOpaque(primary, neutrals.baseBackground, isDark ? 0.02 : 0.025);
  const surface = isDark ? blendOpaque(primary, neutrals.cardSurface, 0.02) : neutrals.cardSurface;
  const surfaceMuted = blendOpaque(primary, neutrals.cardSurfaceMuted, isDark ? 0.025 : 0.035);
  const surfaceElevated = isDark
    ? blendOpaque(primary, neutrals.cardSurfaceElevated, 0.03)
    : neutrals.cardSurfaceElevated;

  const border = neutrals.cardBorder;
  const divider = neutrals.divider;
  const rimHighlight = neutrals.rimHighlight;
  const text = neutrals.primaryText;
  const textSecondary = neutrals.secondaryText;
  const track = neutrals.track;
  const switchTrackOff = neutrals.switchTrackOff;
  const shadow = themeTokens.colors.shadow;
  const scrim = isDark ? "rgba(0, 0, 0, 0.78)" : "rgba(24, 22, 18, 0.45)";

  const danger = isDark ? themeTokens.colors.danger : themeTokens.colors.dangerDark;
  const dangerSoft = isDark ? themeTokens.colors.dangerSoftDark : themeTokens.colors.dangerSoftLight;
  const dangerText = isDark ? themeTokens.colors.danger : themeTokens.colors.dangerDark;

  const warning = themeTokens.colors.warning;
  const warningSoft = isDark ? themeTokens.colors.warningSoftDark : themeTokens.colors.warningSoftLight;
  const warningText = isDark ? themeTokens.colors.warningTextDark : themeTokens.colors.warningTextLight;

  const success = themeTokens.colors.success;
  const successText = isDark ? themeTokens.colors.success : themeTokens.colors.successDark;

  const info = themeTokens.colors.info;
  const infoText = isDark ? themeTokens.colors.info : themeTokens.colors.infoDark;

  // onPrimary: high contrast text on primary fill (>= 4.5:1)
  const onPrimary = deriveOnPrimary(primary);

  // primarySoft: Opaque blend over surface (12% light, 15% dark to preserve >= 4.5:1 secondary text)
  const primarySoft = blendOpaque(primary, surface, isDark ? 0.15 : 0.12);

  // primaryText: Accent used as text/icons (>= 4.5:1 on surface, primarySoft, background)
  const primaryText = derivePrimaryText(primary, surface, primarySoft, background, mode);

  // 3. SURFACE / GLASS CONFIG
  const glassTokens = isDark ? themeTokens.glass.dark : themeTokens.glass.light;
  const glass: ThemeGlass = {
    cardBg: surface,
    borderColor: border,
    shadowOpacity: glassTokens.shadowOpacity,
    iconTintAlpha: glassTokens.iconTintAlpha,
    neutralFill: surfaceMuted,
  };

  const theme: GeneratedTheme = {
    isDarkMode: isDark,
    accentInput: normAccent,
    wasAdjusted,
    colors: {
      primary,
      onPrimary,
      primarySoft,
      primaryText,
      background,
      surface,
      surfaceMuted,
      surfaceElevated,
      border,
      divider,
      rimHighlight,
      text,
      textSecondary,
      track,
      switchTrackOff,
      shadow,
      scrim,
      danger,
      dangerSoft,
      dangerText,
      warning,
      warningSoft,
      warningText,
      success,
      successText,
      info,
      infoText,
    },
    glass,
    fonts: {
      regular: themeTokens.fonts.family.regular,
      medium: themeTokens.fonts.family.medium,
      bold: themeTokens.fonts.family.bold,
      lightItalic: themeTokens.fonts.family.lightItalic,
    },
    typography: themeTokens.typography,
    spacing: {
      xs: themeTokens.spacing.xs,
      sm: themeTokens.spacing.sm,
      md: themeTokens.spacing.md,
      lg: themeTokens.spacing.lg,
      xl: themeTokens.spacing.xl,
    },
    borderRadius: {
      sm: themeTokens.borderRadius.sm,
      md: themeTokens.borderRadius.md,
      lg: themeTokens.borderRadius.lg,
      xl: themeTokens.borderRadius.xl,
    },
    icons: {
      stroke: themeTokens.icons.stroke,
      sm: themeTokens.icons.sm,
      md: themeTokens.icons.md,
      lg: themeTokens.icons.lg,
    },
  };

  themeCache.set(cacheKey, theme);
  return theme;
}
