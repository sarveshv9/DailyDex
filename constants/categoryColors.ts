/**
 * constants/categoryColors.ts
 *
 * Single source of truth for routine and task category colors.
 * Keeps vibrant, distinctive hues while avoiding muddy clusters.
 *
 * CRITICAL: Zero imports from react-native, expo, or stores.
 */

import {
  blendOpaque,
  clampForContrast,
  contrastRatio,
  derivePrimaryText,
} from "../utils/color";
import {
  AccentSwatch,
  GeneratedTheme,
  HueKey,
  SPECTRUM,
  SURFACE_NEUTRALS,
  SpectrumPalette,
} from "./themeGenerator";

export type { AccentSwatch, HueKey, SpectrumPalette };

export type CategoryKey =
  | "wakeup"
  | "sleep"
  | "water"
  | "tea_journal"
  | "breakfast"
  | "lunch"
  | "dinner"
  | "study"
  | "reflect"
  | "walk"
  | "breathe"
  | "yoga"
  | "prepare_sleep"
  | "commute"
  | "gym"
  | "cleaning"
  | "pet"
  | "shopping"
  | "coding"
  | "gaming"
  | "finances"
  | "laundry"
  | "travel"
  | "health"
  | "podcast";

export type ThemeMode = 'light' | 'dark';

export interface DualColorToken {
  dark: string;
  light: string;
}

export const CATEGORY_HUE: Record<CategoryKey, HueKey> = {
  wakeup: "sun",
  lunch: "sun",
  finances: "sun",
  breakfast: "flame",
  pet: "flame",
  travel: "flame",
  dinner: "pokered",
  gym: "pokered",
  health: "pokered",
  yoga: "blossom",
  shopping: "blossom",
  podcast: "blossom",
  sleep: "violet",
  prepare_sleep: "violet",
  reflect: "violet",
  gaming: "violet",
  water: "sky",
  study: "sky",
  commute: "sky",
  laundry: "sky",
  cleaning: "sky",
  walk: "mint",
  breathe: "mint",
  tea_journal: "mint",
  coding: "mint",
};

const HUE_KEYS: readonly HueKey[] = [
  "sun",
  "flame",
  "pokered",
  "blossom",
  "violet",
  "sky",
  "mint",
];

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function getHueForCategory(categoryKeyOrId?: string | null): HueKey {
  if (!categoryKeyOrId) return "violet";
  const trimmed = categoryKeyOrId.trim();
  if (!trimmed) return "violet";
  const lower = trimmed.toLowerCase();
  if (lower in CATEGORY_HUE) {
    return CATEGORY_HUE[lower as CategoryKey];
  }
  if (lower === "work") {
    return "sky";
  }
  return HUE_KEYS[hashString(lower) % HUE_KEYS.length];
}

/**
 * Distinct Pokémon-inspired seed colors per task category.
 * Similar tasks (e.g. sleep & prepare_sleep -> Snorlax) share a Pokémon colour;
 * all other distinct tasks get their own unique Pokémon hue.
 */
export const CATEGORY_POKEMON_SEEDS: Record<
  CategoryKey,
  { pokemon: string; lightFill: string; darkFill: string }
> = {
  // Pikachu — electric yellow
  wakeup: { pokemon: "Pikachu", lightFill: "#FFD335", darkFill: "#FFD84A" },
  // Squirtle — cool azure blue
  water: { pokemon: "Squirtle", lightFill: "#2BB7FF", darkFill: "#5EC2FF" },
  // Snorlax — calm deep teal (shared by sleep & prepare_sleep)
  sleep: { pokemon: "Snorlax", lightFill: "#46B5BC", darkFill: "#64CBD1" },
  prepare_sleep: { pokemon: "Snorlax", lightFill: "#46B5BC", darkFill: "#64CBD1" },
  // Bulbasaur — fresh emerald green
  walk: { pokemon: "Bulbasaur", lightFill: "#2FCF8D", darkFill: "#4AD496" },
  // Charizard — radiant flame orange
  dinner: { pokemon: "Charizard", lightFill: "#F88A3D", darkFill: "#FF9B5A" },
  // Gengar — mystic violet
  reflect: { pokemon: "Gengar", lightFill: "#B296FF", darkFill: "#BDA7FF" },
  // Jigglypuff — blossom pink
  shopping: { pokemon: "Jigglypuff", lightFill: "#F47DB9", darkFill: "#FE8DC5" },
  // Pokéball / Scizor — crimson coral
  gym: { pokemon: "Scizor", lightFill: "#FF7F73", darkFill: "#FF968A" },
  // Chansey — warm rose
  health: { pokemon: "Chansey", lightFill: "#FF85A1", darkFill: "#FF9BB3" },
  // Espeon — soft lilac
  yoga: { pokemon: "Espeon", lightFill: "#D496FF", darkFill: "#DDA9FF" },
  // Lapras — ocean cyan
  breathe: { pokemon: "Lapras", lightFill: "#38C8D4", darkFill: "#5AD6E0" },
  // Eevee — warm caramel gold
  tea_journal: { pokemon: "Eevee", lightFill: "#E8AE58", darkFill: "#F0BC6C" },
  // Torchic — bright tangerine
  breakfast: { pokemon: "Torchic", lightFill: "#FFA23A", darkFill: "#FFB257" },
  // Chikorita — meadow lime
  lunch: { pokemon: "Chikorita", lightFill: "#7ED957", darkFill: "#92E36E" },
  // Alakazam — scholar gold
  study: { pokemon: "Alakazam", lightFill: "#E6BC2F", darkFill: "#F0CA4A" },
  // Latios — sky cobalt
  commute: { pokemon: "Latios", lightFill: "#64AEFF", darkFill: "#7DBDFF" },
  // Poliwag — crisp periwinkle
  cleaning: { pokemon: "Poliwag", lightFill: "#7B9EFF", darkFill: "#94B1FF" },
  // Growlithe — warm apricot
  pet: { pokemon: "Growlithe", lightFill: "#FF9466", darkFill: "#FFA780" },
  // Rotom — electric mint-cyan
  coding: { pokemon: "Rotom", lightFill: "#2ED4B5", darkFill: "#4FE0C4" },
  // Mewtwo — psychic orchid
  gaming: { pokemon: "Mewtwo", lightFill: "#C78DFF", darkFill: "#D3A3FF" },
  // Meowth — coin brass
  finances: { pokemon: "Meowth", lightFill: "#D9C34A", darkFill: "#E3CF64" },
  // Vaporeon — powder ice blue
  laundry: { pokemon: "Vaporeon", lightFill: "#54C7E8", darkFill: "#73D4F0" },
  // Dragonite — sunset coral
  travel: { pokemon: "Dragonite", lightFill: "#FF8A65", darkFill: "#FFA082" },
  // Gardevoir — sage mint
  podcast: { pokemon: "Gardevoir", lightFill: "#5CD693", darkFill: "#77E0A6" },
};

function buildCategorySwatch(rawFill: string, mode: ThemeMode): AccentSwatch {
  const isDark = mode === "dark";
  const surface = isDark
    ? SURFACE_NEUTRALS.dark.cardSurface
    : SURFACE_NEUTRALS.light.cardSurface;
  const background = isDark
    ? SURFACE_NEUTRALS.dark.baseBackground
    : SURFACE_NEUTRALS.light.baseBackground;

  // Ensure #14141C onFill achieves >= 7:1 on fill
  let fill = rawFill;
  if (contrastRatio("#14141C", fill) < 7.0) {
    fill = clampForContrast(fill, "#14141C", 7.0, "dark").hex;
  }

  const soft = blendOpaque(fill, surface, isDark ? 0.16 : 0.15);
  const text = derivePrimaryText(fill, surface, soft, background, mode);
  return {
    fill,
    onFill: "#14141C",
    soft,
    text,
  };
}

const CATEGORY_SWATCH_CACHE: {
  light: Partial<Record<CategoryKey, AccentSwatch>>;
  dark: Partial<Record<CategoryKey, AccentSwatch>>;
} = { light: {}, dark: {} };

export function getCategorySwatch(
  categoryKeyOrId?: string | null,
  mode: ThemeMode = "light"
): AccentSwatch | null {
  if (!categoryKeyOrId) return null;
  const lower = categoryKeyOrId.trim().toLowerCase();
  if (!(lower in CATEGORY_POKEMON_SEEDS)) return null;
  const key = lower as CategoryKey;
  const cached = CATEGORY_SWATCH_CACHE[mode][key];
  if (cached) return cached;

  const seed = CATEGORY_POKEMON_SEEDS[key];
  const swatch = buildCategorySwatch(
    mode === "dark" ? seed.darkFill : seed.lightFill,
    mode
  );
  CATEGORY_SWATCH_CACHE[mode][key] = swatch;
  return swatch;
}

export function getAccentFor(
  accents: SpectrumPalette,
  categoryKeyOrId?: string | null
): AccentSwatch {
  const isDark = accents.sun.soft === SPECTRUM.dark.sun.soft;
  const pokemonSwatch = getCategorySwatch(
    categoryKeyOrId,
    isDark ? "dark" : "light"
  );
  if (pokemonSwatch) return pokemonSwatch;
  return accents[getHueForCategory(categoryKeyOrId)];
}

/**
 * Resolves the accent swatch for a task/category:
 * - On the default spectrum theme: returns the task's unique Pokémon colour.
 * - On any other theme: returns that theme's primary colour tokens.
 */
export function getTaskAccent(
  theme: Pick<GeneratedTheme, "isSpectrumTheme" | "colors">,
  categoryKeyOrId?: string | null
): AccentSwatch {
  if (theme.isSpectrumTheme) {
    return getAccentFor(theme.colors.accents, categoryKeyOrId);
  }
  return {
    fill: theme.colors.primary,
    onFill: theme.colors.onPrimary,
    soft: theme.colors.primarySoft,
    text: theme.colors.primaryText,
  };
}

/** @deprecated Use CATEGORY_HUE + theme.colors.accents instead. */
export const HABIT_PALETTE = {
  wakeup: { dark: '#F4B342', light: '#FF8000' },
  sleep: { dark: '#818CF8', light: '#584EE6' },
  water: { dark: '#38BDF8', light: '#0077C2' },
  tea_journal: { dark: '#74C69D', light: '#00824D' },
  breakfast: { dark: '#FB923C', light: '#CC4C00' },
  lunch: { dark: '#7EC850', light: '#358500' },
  dinner: { dark: '#F07167', light: '#DB2E2E' },
  study: { dark: '#60A5FA', light: '#1D66E5' },
  reflect: { dark: '#C084FC', light: '#9033D6' },
  walk: { dark: '#46C97E', light: '#008542' },
  breathe: { dark: '#4CD4C0', light: '#00857A' },
  yoga: { dark: '#F48FB1', light: '#D6296E' },
  prepare_sleep: { dark: '#93A8E8', light: '#3B59D9' },
  commute: { dark: '#7FA6C4', light: '#0073A8' },
  gym: { dark: '#F87171', light: '#E01B1B' },
  cleaning: { dark: '#64C9CF', light: '#007D8A' },
  pet: { dark: '#E09F5A', light: '#BD5B00' },
  shopping: { dark: '#EC7AA0', light: '#D12462' },
  coding: { dark: '#2DD4BF', light: '#008573' },
  gaming: { dark: '#A87FFB', light: '#7231E6' },
  finances: { dark: '#52B788', light: '#00824A' },
  laundry: { dark: '#74A9F5', light: '#1A6BE0' },
  travel: { dark: '#F78C58', light: '#CC4700' },
  health: { dark: '#F46B84', light: '#DB234B' },
  podcast: { dark: '#D884E8', light: '#9E25BA' },
} as const satisfies Record<CategoryKey, DualColorToken>;

/** @deprecated Use CATEGORY_HUE + theme.colors.accents instead. */
export const CATEGORY_COLORS: Record<CategoryKey, string> = {
  wakeup: HABIT_PALETTE.wakeup.dark,
  sleep: HABIT_PALETTE.sleep.dark,
  water: HABIT_PALETTE.water.dark,
  tea_journal: HABIT_PALETTE.tea_journal.dark,
  breakfast: HABIT_PALETTE.breakfast.dark,
  lunch: HABIT_PALETTE.lunch.dark,
  dinner: HABIT_PALETTE.dinner.dark,
  study: HABIT_PALETTE.study.dark,
  reflect: HABIT_PALETTE.reflect.dark,
  walk: HABIT_PALETTE.walk.dark,
  breathe: HABIT_PALETTE.breathe.dark,
  yoga: HABIT_PALETTE.yoga.dark,
  prepare_sleep: HABIT_PALETTE.prepare_sleep.dark,
  commute: HABIT_PALETTE.commute.dark,
  gym: HABIT_PALETTE.gym.dark,
  cleaning: HABIT_PALETTE.cleaning.dark,
  pet: HABIT_PALETTE.pet.dark,
  shopping: HABIT_PALETTE.shopping.dark,
  coding: HABIT_PALETTE.coding.dark,
  gaming: HABIT_PALETTE.gaming.dark,
  finances: HABIT_PALETTE.finances.dark,
  laundry: HABIT_PALETTE.laundry.dark,
  travel: HABIT_PALETTE.travel.dark,
  health: HABIT_PALETTE.health.dark,
  podcast: HABIT_PALETTE.podcast.dark,
};

/**
 * @deprecated Use CATEGORY_HUE + theme.colors.accents instead.
 * Deeper variations for bright colors to achieve >= 4.5:1 WCAG AA contrast on pure white in light mode
 */
export const CATEGORY_COLORS_LIGHT: Record<CategoryKey, string> = {
  wakeup: HABIT_PALETTE.wakeup.light,
  sleep: HABIT_PALETTE.sleep.light,
  water: HABIT_PALETTE.water.light,
  tea_journal: HABIT_PALETTE.tea_journal.light,
  breakfast: HABIT_PALETTE.breakfast.light,
  lunch: HABIT_PALETTE.lunch.light,
  dinner: HABIT_PALETTE.dinner.light,
  study: HABIT_PALETTE.study.light,
  reflect: HABIT_PALETTE.reflect.light,
  walk: HABIT_PALETTE.walk.light,
  breathe: HABIT_PALETTE.breathe.light,
  yoga: HABIT_PALETTE.yoga.light,
  prepare_sleep: HABIT_PALETTE.prepare_sleep.light,
  commute: HABIT_PALETTE.commute.light,
  gym: HABIT_PALETTE.gym.light,
  cleaning: HABIT_PALETTE.cleaning.light,
  pet: HABIT_PALETTE.pet.light,
  shopping: HABIT_PALETTE.shopping.light,
  coding: HABIT_PALETTE.coding.light,
  gaming: HABIT_PALETTE.gaming.light,
  finances: HABIT_PALETTE.finances.light,
  laundry: HABIT_PALETTE.laundry.light,
  travel: HABIT_PALETTE.travel.light,
  health: HABIT_PALETTE.health.light,
  podcast: HABIT_PALETTE.podcast.light,
};

/**
 * Generates a subtle background tint for habit icon badges and active pills
 * (16% opacity in Dark Mode, 12% opacity in Light Mode)
 */
/** @deprecated Use theme.colors.accents[hue].soft instead. */
export const getSoftTint = (hex: string, mode: ThemeMode): string => {
  const baseHex = hex.startsWith('#') ? hex.slice(0, 7) : `#${hex.slice(0, 6)}`;
  const alphaHex = mode === 'dark' ? '29' : '1F';
  return `${baseHex}${alphaHex}`;
};

/** @deprecated Use getHueForCategory + SPECTRUM instead. */
export const FALLBACK_CATEGORY_COLORS = [
  "#7B8CDE",
  "#C084FC",
  "#4DA8DA",
  "#6BCB77",
  "#E8975E",
  "#B89B72",
] as const;

export function getCategoryColor(
  categoryKey?: string | null,
  isDark: boolean = true
): string | undefined {
  if (!categoryKey) return undefined;
  const mode: ThemeMode = isDark ? "dark" : "light";
  const pokemonSwatch = getCategorySwatch(categoryKey, mode);
  if (pokemonSwatch) return pokemonSwatch.text;
  const hue = getHueForCategory(categoryKey);
  const palette = isDark ? SPECTRUM.dark : SPECTRUM.light;
  return palette[hue].text;
}
