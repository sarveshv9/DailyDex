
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

export const CATEGORY_POKEMON_SEEDS: Record<
  CategoryKey,
  { pokemon: string; lightFill: string; darkFill: string }
> = {
  wakeup: { pokemon: "Pikachu", lightFill: "#FFD335", darkFill: "#FFD84A" },
  water: { pokemon: "Squirtle", lightFill: "#2BB7FF", darkFill: "#5EC2FF" },
  sleep: { pokemon: "Snorlax", lightFill: "#46B5BC", darkFill: "#64CBD1" },
  prepare_sleep: { pokemon: "Snorlax", lightFill: "#46B5BC", darkFill: "#64CBD1" },
  walk: { pokemon: "Bulbasaur", lightFill: "#2FCF8D", darkFill: "#4AD496" },
  dinner: { pokemon: "Charizard", lightFill: "#F88A3D", darkFill: "#FF9B5A" },
  reflect: { pokemon: "Gengar", lightFill: "#B296FF", darkFill: "#BDA7FF" },
  shopping: { pokemon: "Jigglypuff", lightFill: "#F47DB9", darkFill: "#FE8DC5" },
  gym: { pokemon: "Scizor", lightFill: "#FF7F73", darkFill: "#FF968A" },
  health: { pokemon: "Chansey", lightFill: "#FF85A1", darkFill: "#FF9BB3" },
  yoga: { pokemon: "Espeon", lightFill: "#D496FF", darkFill: "#DDA9FF" },
  breathe: { pokemon: "Lapras", lightFill: "#38C8D4", darkFill: "#5AD6E0" },
  tea_journal: { pokemon: "Eevee", lightFill: "#E8AE58", darkFill: "#F0BC6C" },
  breakfast: { pokemon: "Torchic", lightFill: "#FFA23A", darkFill: "#FFB257" },
  lunch: { pokemon: "Chikorita", lightFill: "#7ED957", darkFill: "#92E36E" },
  study: { pokemon: "Alakazam", lightFill: "#E6BC2F", darkFill: "#F0CA4A" },
  commute: { pokemon: "Latios", lightFill: "#64AEFF", darkFill: "#7DBDFF" },
  cleaning: { pokemon: "Poliwag", lightFill: "#7B9EFF", darkFill: "#94B1FF" },
  pet: { pokemon: "Growlithe", lightFill: "#FF9466", darkFill: "#FFA780" },
  coding: { pokemon: "Rotom", lightFill: "#2ED4B5", darkFill: "#4FE0C4" },
  gaming: { pokemon: "Mewtwo", lightFill: "#C78DFF", darkFill: "#D3A3FF" },
  finances: { pokemon: "Meowth", lightFill: "#D9C34A", darkFill: "#E3CF64" },
  laundry: { pokemon: "Vaporeon", lightFill: "#54C7E8", darkFill: "#73D4F0" },
  travel: { pokemon: "Dragonite", lightFill: "#FF8A65", darkFill: "#FFA082" },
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
