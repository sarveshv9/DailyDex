/**
 * Zen App Design System Tokens
 * Central repository of colors, spacing, typography, radii, icons, and timing constants.
 */

export const themeTokens = {
  colors: {
    white: "#FFFFFF",
    black: "#000000",
    shadow: "#000000",
    ink: "#141416",
    gray: {
      50: "#F8F8F4",
      100: "#EFEFE9",
      200: "#E4E4DE",
      300: "#D4D4D8",
      400: "#A1A1AA",
      500: "#71717A",
      600: "#52525B",
      700: "#38383E",
      800: "#222227",
      850: "#1A1A1E",
      900: "#121214",
      950: "#000000",
    },
    // Semantic status colors
    danger: "#F75588",
    dangerDark: "#B7014D",
    dangerMuted: "#F87171",
    dangerSoftLight: "#FFE4EE",
    dangerSoftDark: "#350418",
    dangerSoft: {
      light: "#FFE4EE",
      dark: "#350418",
    },
    warning: "#C66B00",
    warningDark: "#924500",
    warningTextLight: "#924500",
    warningTextDark: "#FFB24F",
    warningSoftLight: "#FFECE1",
    warningSoftDark: "#3A2A28",
    warningLight: "#FFB24F",
    success: "#52DB9C",
    successDark: "#007D4D",
    info: "#5EC2FF",
    infoDark: "#006592",
  },

  spacing: {
    none: 0,
    xxs: 2,
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    xxl: 32,
    xxxl: 48,
  },

  borderRadius: {
    none: 0,
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    xxl: 28,
    full: 9999,
  },

  fonts: {
    family: {
      regular: "UbuntuRegular",
      medium: "UbuntuMedium",
      bold: "UbuntuBold",
      lightItalic: "UbuntuLightI",
    },
    size: {
      xs: 12,
      sm: 14,
      md: 16,
      lg: 18,
      xl: 20,
      xxl: 24,
      display: 28,
      hero: 34,
    },
    lineHeight: {
      tight: 1.2,
      normal: 1.4,
      relaxed: 1.6,
    },
  },

  typography: {
    hero: {
      fontSize: 34,
      lineHeight: 40,
      letterSpacing: -0.7,
      fontFamily: "UbuntuBold",
    },
    display: {
      fontSize: 28,
      lineHeight: 34,
      letterSpacing: -0.6,
      fontFamily: "UbuntuBold",
    },
    h2: {
      fontSize: 20,
      lineHeight: 26,
      letterSpacing: -0.3,
      fontFamily: "UbuntuBold",
    },
    h3: {
      fontSize: 17,
      lineHeight: 22,
      letterSpacing: -0.2,
      fontFamily: "UbuntuBold",
    },
    body: {
      fontSize: 15,
      lineHeight: 22,
      letterSpacing: 0,
      fontFamily: "UbuntuRegular",
    },
    bodyMedium: {
      fontSize: 15,
      lineHeight: 22,
      letterSpacing: 0,
      fontFamily: "UbuntuMedium",
    },
    caption: {
      fontSize: 13,
      lineHeight: 18,
      letterSpacing: 0.1,
      fontFamily: "UbuntuRegular",
    },
    eyebrow: {
      fontSize: 12,
      lineHeight: 16,
      letterSpacing: 0.3,
      fontFamily: "UbuntuBold",
    },
    whisper: {
      fontSize: 13,
      lineHeight: 19,
      letterSpacing: 0.1,
      fontFamily: "UbuntuLightI",
    },
    tabular: {
      fontVariant: ["tabular-nums"] as ("tabular-nums")[],
    },
  },

  icons: {
    stroke: 1.75,
    xs: 14,
    sm: 16,
    md: 20,
    lg: 22,
    xl: 28,
  },

  glass: {
    light: {
      cardBg: "#FFFFFF",
      borderColor: "rgba(20, 20, 28, 0.08)",
      shadowOpacity: 0.05,
      iconTintAlpha: "1C",
      neutralFill: "#E7E9F3",
    },
    dark: {
      cardBg: "#0E0E10",
      borderColor: "rgba(255, 255, 255, 0.08)",
      shadowOpacity: 0,
      iconTintAlpha: "29",
      neutralFill: "#18181B",
    },
  },

  timing: {
    fast: 150,
    normal: 250,
    slow: 400,
  },
} as const;

export type ThemeTokens = typeof themeTokens;

/**
 * 12-stop sunrise-to-night gradient shared by the setup Wake/Sleep anchor cards.
 */
export const ANCHOR_SKY_GRADIENT = {
  colors: [
    "#FCD34D",
    "#FDE68A",
    "#FDECC8",
    "#EFF6FF",
    "#DBEAFE",
    "#BFDBFE",
    "#93C5FD",
    "#60A5FA",
    "#3B82F6",
    "#2563EB",
    "#1E3A8A",
    "#0F172A",
  ] as const,
  locations: [0, 0.09, 0.17, 0.25, 0.34, 0.43, 0.52, 0.62, 0.72, 0.82, 0.91, 1] as const,
};
