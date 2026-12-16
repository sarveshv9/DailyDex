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
  contrastRatio,
  deriveOnPrimary,
  derivePrimaryText,
  hexToOklch,
  normalizeHex,
  oklchToHex,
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

export interface ThemeGradientDirection {
  start: { x: number; y: number };
  end: { x: number; y: number };
}

export interface ThemeGradients {
  direction: ThemeGradientDirection;
  headerDirection: ThemeGradientDirection;
  primary: readonly [string, string, string];
  primaryLocations: readonly [number, number, number];
  hero: readonly [string, string, string];
  heroLocations: readonly [number, number, number];
  header: readonly [string, string, string];
  headerLocations: readonly [number, number, number];
}

export interface GeneratedTheme {
  isDarkMode: boolean;
  accentInput: string;
  wasAdjusted: boolean;
  colors: ThemeColors;
  gradients: ThemeGradients;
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
    baseBackground: "#000000",
    cardSurface: "#121214",
    cardSurfaceMuted: "#1A1A1E",
    cardSurfaceElevated: "#222227",
    cardBorder: "transparent",
    divider: "rgba(255, 255, 255, 0.08)",
    rimHighlight: "transparent",
    track: "rgba(255, 255, 255, 0.12)",
    switchTrackOff: "#38383E",
    primaryText: "#FAFAFA",
    secondaryText: "#A1A1AA",
  },
  light: {
    baseBackground: "#F8F8F4",
    cardSurface: "#FFFFFF",
    cardSurfaceMuted: "#EFEFE9",
    cardSurfaceElevated: "#FFFFFC",
    cardBorder: "rgba(20, 20, 22, 0.08)",
    divider: "rgba(20, 20, 22, 0.08)",
    rimHighlight: "rgba(255, 255, 255, 0.90)",
    track: "rgba(20, 20, 22, 0.08)",
    switchTrackOff: "#D4D4D8",
    primaryText: "#141416",
    secondaryText: "#52525B",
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

  // 2. CRISP SURFACE SCALE (pure #000000 dark & crisp ivory light without muddy tinting)
  const background = neutrals.baseBackground;
  const surface = neutrals.cardSurface;
  const surfaceMuted = neutrals.cardSurfaceMuted;
  const surfaceElevated = neutrals.cardSurfaceElevated;

  const border = neutrals.cardBorder;
  const divider = neutrals.divider;
  const rimHighlight = neutrals.rimHighlight;
  const text = neutrals.primaryText;
  const textSecondary = neutrals.secondaryText;
  const track = neutrals.track;
  const switchTrackOff = neutrals.switchTrackOff;
  const shadow = themeTokens.colors.shadow;
  const scrim = isDark ? "rgba(0, 0, 0, 0.80)" : "rgba(20, 20, 22, 0.45)";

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

  // 2b. REUSABLE 3-STOP GRADIENT TOKENS (consistent top-left -> bottom-right direction)
  const [pL, pC, pH] = hexToOklch(primary);
  const clampStopForOnPrimary = (hex: string): string => {
    if (contrastRatio(onPrimary, hex) >= 4.5) return hex;
    const clampDir = onPrimary === "#121212" ? "dark" : "light";
    return clampForContrast(hex, onPrimary, 4.5, clampDir).hex;
  };
  const primaryGradStart = clampStopForOnPrimary(
    oklchToHex(Math.min(0.92, pL + 0.03), pC, (pH - 14 + 360) % 360)
  );
  const primaryGradMid = clampStopForOnPrimary(primary);
  const primaryGradEnd = clampStopForOnPrimary(
    oklchToHex(Math.max(0.18, pL - 0.04), pC, (pH + 14) % 360)
  );

  const maxSafeBlend = (fg: string, bg: string, targetAlpha: number): string => {
    for (let a = targetAlpha; a >= 0.1; a -= 0.02) {
      const hex = blendOpaque(fg, bg, a);
      if (contrastRatio(text, hex) >= 4.5) {
        return hex;
      }
    }
    return bg;
  };

  // Two-tone gradient: actual theme color (`primary`) -> lighter tint of same hue -> neutral
  const headerStart = maxSafeBlend(primary, background, isDark ? 0.68 : 0.78);
  const headerMid = blendOpaque(primary, background, isDark ? 0.24 : 0.28);

  const heroStart = maxSafeBlend(primary, surface, isDark ? 0.48 : 0.55);
  const heroMid = blendOpaque(primary, surface, isDark ? 0.16 : 0.18);

  const gradients: ThemeGradients = {
    direction: {
      start: { x: 0, y: 0 },
      end: { x: 1, y: 1 },
    },
    headerDirection: {
      start: { x: 0.5, y: 0 },
      end: { x: 0.5, y: 1 },
    },
    primary: [primaryGradStart, primaryGradMid, primaryGradEnd],
    primaryLocations: [0, 0.5, 1],
    hero: [heroStart, heroMid, surface],
    heroLocations: [0, 0.48, 1],
    header: [headerStart, headerMid, background],
    headerLocations: [0, 0.42, 1],
  };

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
    gradients,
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
