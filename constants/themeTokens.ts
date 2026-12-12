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
    danger: "#FF4545",
    dangerDark: "#B91C1C",
    dangerMuted: "#F87171",
    dangerSoftLight: "#FFE4E6",
    dangerSoftDark: "#350410",
    dangerSoft: {
      light: "#FFE4E6",
      dark: "#350410",
    },
    warning: "#FFB020",
    warningDark: "#854D0E",
    warningTextLight: "#92400E",
    warningTextDark: "#FCD34D",
    warningSoftLight: "#FEF3C7",
    warningSoftDark: "#2D1E0F",
    warningLight: "#FDE047",
    success: "#2FD170",
    successDark: "#166534",
    info: "#2FA8FF",
    infoDark: "#0369A1",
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
      borderColor: "rgba(24, 22, 18, 0.08)",
      shadowOpacity: 0.05,
      iconTintAlpha: "1C",
      neutralFill: "#EFECE5",
    },
    dark: {
      cardBg: "#17171B",
      borderColor: "rgba(255, 252, 245, 0.09)",
      shadowOpacity: 0,
      iconTintAlpha: "29",
      neutralFill: "#212127",
    },
  },

  timing: {
    fast: 150,
    normal: 250,
    slow: 400,
  },
} as const;

export type ThemeTokens = typeof themeTokens;
