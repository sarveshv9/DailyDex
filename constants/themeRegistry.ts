/**
 * constants/themeRegistry.ts
 *
 * Single source of truth for preset theme accents.
 * Adding a Pokémon theme is a one-line entry.
 *
 * CRITICAL: Zero imports from react-native, expo, or stores.
 */

import type { ThemeColors } from "./themeGenerator";

export type ThemeMode = 'light' | 'dark';

export interface DualColorToken {
  dark: string;
  light: string;
}

export const POKEMON_THEMES = {
  pokeball: { dark: '#ff4b44ff', light: '#fb3e38ff' },
  pikachu: { dark: '#F5B731', light: '#ffc926ff' },
  squirtle: { dark: '#48B8E8', light: '#00A6FF' },
  bulbasaur: { dark: '#3CC88E', light: '#00ffaaff' },
  gengar: { dark: '#9D7FEA', light: '#8040CC' },
  charizard: { dark: '#FF6928', light: '#FF5500' },
  snorlax: { dark: '#5CA4A9', light: '#007A87' },
} as const satisfies Record<string, DualColorToken>;

export interface ThemePresetConfig {
  accent: string;
  lightAccent?: string;
  label: string;
  pokemonId?: number;
  spriteUrl?: string;
  description?: string;
  exact?: boolean;
  palette?: {
    light: Partial<ThemeColors>;
    dark: Partial<ThemeColors>;
  };
}

export const THEME_ACCENTS: Record<string, ThemePresetConfig> = {
  trainer: {
    accent: "#5C9CFF",
    lightAccent: "#2F66D9",
    label: "Kanto Spectrum",
    spriteUrl: "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/rainbow-wing.png",
    description: "Adapts to your active task",
    exact: true,
    palette: {
      light: {
        primary: "#2F66D9",
        onPrimary: "#FFFFFF",
        primarySoft: "#EAF0FB",
        primaryText: "#154FC3",
      },
      dark: {
        primary: "#5C9CFF",
        onPrimary: "#000000",
        primarySoft: "#1A2B47",
        primaryText: "#8AC0FF",
      },
    },
  },
  pokeball: {
    accent: POKEMON_THEMES.pokeball.dark,
    lightAccent: POKEMON_THEMES.pokeball.light,
    label: "Classic Pokéball",
    spriteUrl: "https://archives.bulbagarden.net/media/upload/7/79/Dream_Pok%C3%A9_Ball_Sprite.png",
    description: "Vibrant Crimson Red",
  },
  pikachu: {
    accent: POKEMON_THEMES.pikachu.dark,
    lightAccent: POKEMON_THEMES.pikachu.light,
    label: "Pikachu",
    pokemonId: 25,
    description: "Electric energy",
  },
  squirtle: {
    accent: POKEMON_THEMES.squirtle.dark,
    lightAccent: POKEMON_THEMES.squirtle.light,
    label: "Squirtle",
    pokemonId: 7,
    description: "Cool azure vibes",
  },
  bulbasaur: {
    accent: POKEMON_THEMES.bulbasaur.dark,
    lightAccent: POKEMON_THEMES.bulbasaur.light,
    label: "Bulbasaur",
    pokemonId: 1,
    description: "Fresh emerald",
  },
  gengar: {
    accent: POKEMON_THEMES.gengar.dark,
    lightAccent: POKEMON_THEMES.gengar.light,
    label: "Gengar",
    pokemonId: 94,
    description: "Electric violet",
  },
  charizard: {
    accent: POKEMON_THEMES.charizard.dark,
    lightAccent: POKEMON_THEMES.charizard.light,
    label: "Charizard",
    pokemonId: 6,
    description: "Radiant flame",
  },
  snorlax: {
    accent: POKEMON_THEMES.snorlax.dark,
    lightAccent: POKEMON_THEMES.snorlax.light,
    label: "Snorlax",
    pokemonId: 143,
    description: "Calm deep teal",
  },
} as const;

export type PresetThemeName = keyof typeof THEME_ACCENTS;
export type ThemeName = PresetThemeName | string;

export const themeNames = Object.keys(THEME_ACCENTS) as PresetThemeName[];
export const DEFAULT_THEME_NAME: PresetThemeName = "trainer";

/** Maps PokeAPI species color names to seed hexes for custom themes. */
export const SPECIES_COLORS: Record<string, string> = {
  black: "#333333",
  blue: "#007AFF",
  brown: "#A0522D",
  gray: "#8E8E93",
  green: "#34C759",
  pink: "#FF2D55",
  purple: "#AF52DE",
  red: "#FF3B30",
  white: "#9CA3AF",
  yellow: "#FFCC00",
};
