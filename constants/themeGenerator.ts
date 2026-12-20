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

export type HueKey =
  | "sun"
  | "flame"
  | "pokered"
  | "blossom"
  | "violet"
  | "sky"
  | "mint";

export interface AccentSwatch {
  fill: string;
  onFill: string;
  soft: string;
  text: string;
}

export type SpectrumPalette = Record<HueKey, AccentSwatch>;

export const SPECTRUM: { light: SpectrumPalette; dark: SpectrumPalette } = {
  light: {
    sun: { fill: "#FFD335", onFill: "#14141C", soft: "#F8F0D6", text: "#6B5600" },
    flame: { fill: "#F88A3D", onFill: "#14141C", soft: "#FFECE1", text: "#924500" },
    pokered: { fill: "#FF7F73", onFill: "#14141C", soft: "#FFEBE8", text: "#A52A26" },
    blossom: { fill: "#F47DB9", onFill: "#14141C", soft: "#FFE9F3", text: "#9B2B6A" },
    violet: { fill: "#B296FF", onFill: "#14141C", soft: "#F1EDFF", text: "#6744AC" },
    sky: { fill: "#2BB7FF", onFill: "#14141C", soft: "#E2F3FF", text: "#006592" },
    mint: { fill: "#2FCF8D", onFill: "#14141C", soft: "#DDF8E8", text: "#007048" },
  },
  dark: {
    sun: { fill: "#FFD84A", onFill: "#14141C", soft: "#302A19", text: "#FFE06B" },
    flame: { fill: "#FF9B5A", onFill: "#14141C", soft: "#35241D", text: "#FFB382" },
    pokered: { fill: "#FF8F85", onFill: "#14141C", soft: "#352026", text: "#FFABA3" },
    blossom: { fill: "#FF8AC6", onFill: "#14141C", soft: "#332033", text: "#FFA8D5" },
    violet: { fill: "#BCA6FF", onFill: "#14141C", soft: "#27233D", text: "#CEBEFF" },
    sky: { fill: "#5CC4FF", onFill: "#14141C", soft: "#192C3E", text: "#85D4FF" },
    mint: { fill: "#48D99B", onFill: "#14141C", soft: "#17302C", text: "#7CE6B7" },
  },
} as const;

export interface ThemeColors {
  // Primary / accent / secondary tokens
  primary: string;
  onPrimary: string;
  primarySoft: string;
  primaryText: string;
  secondary: string;
  onSecondary: string;
  secondarySoft: string;
  secondaryText: string;
  accent: string;
  redText: string;
  accents: SpectrumPalette;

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
  textTertiary: string;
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

export interface GradientSpec {
  colors: readonly [string, string, string];
  locations: readonly [number, number, number];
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
  dawn: GradientSpec;
  dusk: GradientSpec;
  meadow: GradientSpec;
  sunrise: GradientSpec;
  aurora: GradientSpec;
}

export interface GeneratedTheme {
  isDarkMode: boolean;
  isSpectrumTheme: boolean;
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
    cardSurface: "#0E0E10",
    cardSurfaceMuted: "#18181B",
    cardSurfaceElevated: "#222226",
    cardBorder: "rgba(255, 255, 255, 0.08)",
    divider: "rgba(255, 255, 255, 0.09)",
    rimHighlight: "rgba(255, 255, 255, 0.10)",
    track: "rgba(255, 255, 255, 0.14)",
    switchTrackOff: "#34343A",
    primaryText: "#FAFAFA",
    secondaryText: "#A1A1AA",
    tertiaryText: "#71717A",
  },
  light: {
    baseBackground: "#F1F2F8",
    cardSurface: "#FFFFFF",
    cardSurfaceMuted: "#E7E9F3",
    cardSurfaceElevated: "#FFFFFF",
    cardBorder: "rgba(20, 20, 28, 0.08)",
    divider: "rgba(20, 20, 28, 0.08)",
    rimHighlight: "rgba(255, 255, 255, 0.90)",
    track: "rgba(20, 20, 28, 0.08)",
    switchTrackOff: "#D4D4DF",
    primaryText: "#14141C",
    secondaryText: "#5B5A70",
    tertiaryText: "#85849A",
  },
} as const;

// Global memoization cache: `${accentHex}|${mode}` -> GeneratedTheme
const themeCache = new Map<string, GeneratedTheme>();

// Track warned accents to warn only once in development
const warnedAccents = new Set<string>();

export function maxSafeBlend(
  fg: string,
  bg: string,
  textHex: string,
  targetAlpha: number
): string {
  for (let a = targetAlpha; a >= 0.1; a -= 0.02) {
    const hex = blendOpaque(fg, bg, a);
    if (contrastRatio(textHex, hex) >= 4.5) {
      return hex;
    }
  }
  return bg;
}

export function buildHeaderGradient(
  accentHex: string,
  background: string,
  textHex: string,
  isDark: boolean
): readonly [string, string, string] {
  const start = maxSafeBlend(accentHex, background, textHex, isDark ? 0.58 : 0.65);
  const mid = blendOpaque(accentHex, background, isDark ? 0.24 : 0.28);
  return [start, mid, background];
}

export function createTheme(
  rawAccentHex: string,
  mode: "light" | "dark",
  colorOverrides?: Partial<ThemeColors>,
  options?: { exact?: boolean }
): GeneratedTheme {
  const normAccent = normalizeHex(rawAccentHex);
  const isExact = Boolean(options?.exact);
  const overrideKey = colorOverrides ? JSON.stringify(colorOverrides) : "";
  const cacheKey = `${normAccent}|${mode}|${isExact ? "exact" : "tuned"}${overrideKey ? `|${overrideKey}` : ""}`;

  const cached = themeCache.get(cacheKey);
  if (cached) return cached;

  const isDark = mode === "dark";
  const neutrals = isDark ? SURFACE_NEUTRALS.dark : SURFACE_NEUTRALS.light;
  const accents = isDark ? SPECTRUM.dark : SPECTRUM.light;

  // 1. ACCENT DERIVATION (computed against base neutral first so we can safely tint surfaces)
  const background = colorOverrides?.background ?? neutrals.baseBackground;
  const fillMinContrast = isDark ? 3.0 : 2.0;
  let primary: string;
  let wasAdjusted = false;

  if (colorOverrides?.primary) {
    const candidate = normalizeHex(colorOverrides.primary);
    const clamped = clampForContrast(candidate, background, fillMinContrast, mode);
    primary = clamped.hex;
    wasAdjusted = clamped.wasAdjusted;
  } else {
    const tunedAccent = isExact
      ? normAccent
      : isDark
        ? scaleChroma(normAccent, 0.9)
        : scaleChroma(normAccent, 0.92);
    const clamped = clampForContrast(tunedAccent, background, fillMinContrast, mode);
    primary = clamped.hex;
    wasAdjusted = clamped.wasAdjusted;
  }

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
  const surface = colorOverrides?.surface ?? neutrals.cardSurface;
  const surfaceMuted = colorOverrides?.surfaceMuted ?? neutrals.cardSurfaceMuted;
  const surfaceElevated = colorOverrides?.surfaceElevated ?? neutrals.cardSurfaceElevated;

  const border = colorOverrides?.border ?? neutrals.cardBorder;
  const divider = colorOverrides?.divider ?? neutrals.divider;
  const rimHighlight = colorOverrides?.rimHighlight ?? neutrals.rimHighlight;
  const text = colorOverrides?.text ?? neutrals.primaryText;
  const textSecondary = colorOverrides?.textSecondary ?? neutrals.secondaryText;
  const textTertiary = colorOverrides?.textTertiary ?? neutrals.tertiaryText;
  const track = colorOverrides?.track ?? neutrals.track;
  const switchTrackOff = colorOverrides?.switchTrackOff ?? neutrals.switchTrackOff;
  const shadow = colorOverrides?.shadow ?? themeTokens.colors.shadow;
  const scrim = colorOverrides?.scrim ?? (isDark ? "rgba(0, 0, 0, 0.80)" : "rgba(20, 20, 22, 0.45)");

  const danger = colorOverrides?.danger ?? (isDark ? themeTokens.colors.danger : themeTokens.colors.dangerDark);
  const dangerSoft =
    colorOverrides?.dangerSoft ??
    (colorOverrides?.danger
      ? blendOpaque(danger, surface, isDark ? 0.2 : 0.12)
      : isDark
        ? themeTokens.colors.dangerSoftDark
        : themeTokens.colors.dangerSoftLight);
  const dangerText = colorOverrides?.dangerText ?? danger;

  const warning =
    colorOverrides?.warning ??
    (isDark ? themeTokens.colors.warningLight : themeTokens.colors.warning);
  const warningSoft =
    colorOverrides?.warningSoft ??
    (colorOverrides?.warning
      ? blendOpaque(warning, surface, isDark ? 0.2 : 0.14)
      : isDark
        ? themeTokens.colors.warningSoftDark
        : themeTokens.colors.warningSoftLight);
  const warningText =
    colorOverrides?.warningText ??
    (colorOverrides?.warning
      ? warning
      : isDark
        ? themeTokens.colors.warningTextDark
        : themeTokens.colors.warningTextLight);

  const success =
    colorOverrides?.success ??
    (isDark ? themeTokens.colors.success : themeTokens.colors.successDark);
  const successText =
    colorOverrides?.successText ??
    (colorOverrides?.success
      ? success
      : isDark
        ? themeTokens.colors.success
        : themeTokens.colors.successDark);

  const info =
    colorOverrides?.info ??
    (isDark ? themeTokens.colors.info : themeTokens.colors.infoDark);
  const infoText =
    colorOverrides?.infoText ??
    (colorOverrides?.info
      ? info
      : isDark
        ? themeTokens.colors.info
        : themeTokens.colors.infoDark);

  // onPrimary: high contrast text on primary fill (>= 4.5:1)
  const onPrimary = colorOverrides?.onPrimary ?? deriveOnPrimary(primary);

  // primarySoft: Opaque blend over surface (12% light, 15% dark to preserve >= 4.5:1 secondary text)
  const primarySoft = colorOverrides?.primarySoft ?? blendOpaque(primary, surface, isDark ? 0.15 : 0.12);

  // primaryText: Accent used as text/icons (>= 4.5:1 on surface, primarySoft, background)
  const primaryText =
    colorOverrides?.primaryText ?? derivePrimaryText(primary, surface, primarySoft, background, mode);

  const secondary = colorOverrides?.secondary ?? (isDark ? "#FFD42E" : "#FFCB05");
  const onSecondary = colorOverrides?.onSecondary ?? "#1A1400";
  const secondarySoft = colorOverrides?.secondarySoft ?? (isDark ? "#353221" : "#FFF4C8");
  const secondaryText = colorOverrides?.secondaryText ?? (isDark ? "#FFD42E" : "#865900");
  const accent = colorOverrides?.accent ?? primary;
  const redText = colorOverrides?.redText ?? (isDark ? "#FF8577" : "#BB0A10");

  // 2b. REUSABLE 3-STOP GRADIENT TOKENS (consistent top-left -> bottom-right direction)
  const [pL, pC, pH] = hexToOklch(primary);
  const clampStopForOnPrimary = (hex: string): string => {
    if (contrastRatio(onPrimary, hex) >= 4.5) return hex;
    const clampDir = onPrimary === "#121212" || onPrimary === "#14141C" ? "dark" : "light";
    return clampForContrast(hex, onPrimary, 4.5, clampDir).hex;
  };
  const primaryGradStart = clampStopForOnPrimary(
    oklchToHex(Math.min(0.92, pL + 0.03), pC, (pH - 14 + 360) % 360)
  );
  const primaryGradMid = clampStopForOnPrimary(primary);
  const primaryGradEnd = clampStopForOnPrimary(
    oklchToHex(Math.max(0.18, pL - 0.04), pC, (pH + 14) % 360)
  );

  // Header wash: Primary-tinted for themes; task-colour override is applied on Home/Routine for default theme
  const headerColors = buildHeaderGradient(primary, background, text, isDark);
  const headerLocations: readonly [number, number, number] = [0, 0.48, 1];

  const dawnColors: readonly [string, string, string] = isDark
    ? [
        maxSafeBlend(accents.violet.fill, background, text, 0.62),
        maxSafeBlend(accents.sky.fill, background, text, 0.40),
        background,
      ]
    : [
        maxSafeBlend(accents.blossom.fill, background, text, 0.72),
        maxSafeBlend(accents.sun.fill, background, text, 0.55),
        background,
      ];
  const dawnLocations: readonly [number, number, number] = [0, 0.52, 1];

  const duskSpec: GradientSpec = {
    colors: isDark
      ? [
          maxSafeBlend(accents.violet.fill, background, text, 0.60),
          maxSafeBlend(accents.blossom.fill, background, text, 0.36),
          background,
        ]
      : [
          maxSafeBlend(accents.violet.fill, background, text, 0.68),
          maxSafeBlend(accents.sky.fill, background, text, 0.52),
          background,
        ],
    locations: [0, 0.52, 1],
  };
  const meadowSpec: GradientSpec = {
    colors: isDark
      ? [
          maxSafeBlend(accents.mint.fill, background, text, 0.56),
          maxSafeBlend(accents.sky.fill, background, text, 0.36),
          background,
        ]
      : [
          maxSafeBlend(accents.mint.fill, background, text, 0.65),
          maxSafeBlend(accents.sky.fill, background, text, 0.48),
          background,
        ],
    locations: [0, 0.52, 1],
  };
  const sunriseSpec: GradientSpec = {
    colors: [accents.sun.fill, accents.flame.fill, accents.blossom.fill],
    locations: [0, 0.5, 1],
  };
  const auroraSpec: GradientSpec = {
    colors: [accents.sky.fill, accents.violet.fill, accents.blossom.fill],
    locations: [0, 0.5, 1],
  };

  const heroStart = maxSafeBlend(primary, surface, text, isDark ? 0.48 : 0.55);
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
    header: headerColors,
    headerLocations,
    dawn: { colors: dawnColors, locations: dawnLocations },
    dusk: duskSpec,
    meadow: meadowSpec,
    sunrise: sunriseSpec,
    aurora: auroraSpec,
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
    isSpectrumTheme: isExact,
    accentInput: normAccent,
    wasAdjusted,
    colors: {
      primary,
      onPrimary,
      primarySoft,
      primaryText,
      secondary,
      onSecondary,
      secondarySoft,
      secondaryText,
      accent,
      redText,
      accents,
      background,
      surface,
      surfaceMuted,
      surfaceElevated,
      border,
      divider,
      rimHighlight,
      text,
      textSecondary,
      textTertiary,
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
