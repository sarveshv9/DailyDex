import {
  CATEGORY_HUE,
  CATEGORY_POKEMON_SEEDS,
  CategoryKey,
  getAccentFor,
  getHueForCategory,
  getTaskAccent,
} from "../constants/categoryColors";
import { SPECTRUM } from "../constants/themeGenerator";
import { DEFAULT_THEME_NAME, THEME_ACCENTS, themeNames } from "../constants/themeRegistry";
import { computeTheme, useThemeStore } from "../stores/themeStore";
import { darkThemes, lightThemes } from "../styles/shared";

jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock")
);

describe("Kanto Spectrum & Trainer Violet Default Theme", () => {
  it("sets trainer as default and lists it first in themeNames", () => {
    expect(DEFAULT_THEME_NAME).toBe("trainer");
    expect(themeNames[0]).toBe("trainer");
    expect(THEME_ACCENTS.trainer).toBeDefined();
    expect(THEME_ACCENTS.trainer.label).toBe("Kanto Spectrum");
    expect(THEME_ACCENTS.trainer.spriteUrl).toContain("rainbow-wing.png");
    expect(useThemeStore.getState().themeName).toBe("trainer");
  });

  it("applies exact Trainer Blue and neutral colors in light mode", () => {
    const theme = lightThemes.trainer;
    expect(theme.colors.primary).toBe("#2F66D9");
    expect(theme.colors.onPrimary).toBe("#FFFFFF");
    expect(theme.colors.primarySoft).toBe("#EAF0FB");
    expect(theme.colors.primaryText).toBe("#154FC3");
    expect(theme.colors.background).toBe("#F1F2F8");
    expect(theme.colors.surface).toBe("#FFFFFF");
    expect(theme.colors.surfaceMuted).toBe("#E7E9F3");
    expect(theme.colors.text).toBe("#14141C");
    expect(theme.colors.textSecondary).toBe("#5B5A70");
    expect(theme.colors.textTertiary).toBe("#85849A");
    expect(theme.colors.accents).toEqual(SPECTRUM.light);
    expect(computeTheme("trainer", false).colors).toEqual(theme.colors);
  });

  it("applies exact Trainer Blue and neutral colors in dark mode", () => {
    const theme = darkThemes.trainer;
    expect(theme.colors.primary).toBe("#5C9CFF");
    expect(theme.colors.onPrimary).toBe("#000000");
    expect(theme.colors.primarySoft).toBe("#1A2B47");
    expect(theme.colors.primaryText).toBe("#8AC0FF");
    expect(theme.colors.background).toBe("#000000");
    expect(theme.colors.surface).toBe("#0E0E10");
    expect(theme.colors.surfaceMuted).toBe("#18181B");
    expect(theme.colors.surfaceElevated).toBe("#222226");
    expect(theme.colors.text).toBe("#FAFAFA");
    expect(theme.colors.textSecondary).toBe("#A1A1AA");
    expect(theme.colors.textTertiary).toBe("#71717A");
    expect(theme.colors.accents).toEqual(SPECTRUM.dark);
    expect(computeTheme("trainer", true).colors).toEqual(theme.colors);
  });

  it("maps categories and Work to the 7-hue spectrum", () => {
    expect(CATEGORY_HUE.wakeup).toBe("sun");
    expect(CATEGORY_HUE.breakfast).toBe("flame");
    expect(CATEGORY_HUE.gym).toBe("pokered");
    expect(CATEGORY_HUE.yoga).toBe("blossom");
    expect(CATEGORY_HUE.sleep).toBe("violet");
    expect(CATEGORY_HUE.water).toBe("sky");
    expect(CATEGORY_HUE.walk).toBe("mint");
    expect(getHueForCategory("Work")).toBe("sky");
    expect(getHueForCategory("custom-task-123")).toBe(getHueForCategory("custom-task-123"));
  });

  it("assigns unique Pokemon colors to distinct tasks and shares Snorlax for sleep tasks", () => {
    const lightAccents = lightThemes.trainer.colors.accents;
    expect(CATEGORY_POKEMON_SEEDS.water.pokemon).toBe("Squirtle");
    expect(CATEGORY_POKEMON_SEEDS.sleep.pokemon).toBe("Snorlax");
    expect(CATEGORY_POKEMON_SEEDS.prepare_sleep.pokemon).toBe("Snorlax");

    expect(getAccentFor(lightAccents, "sleep")).toEqual(
      getAccentFor(lightAccents, "prepare_sleep")
    );

    const keys = (Object.keys(CATEGORY_POKEMON_SEEDS) as CategoryKey[]).filter(
      (k) => k !== "prepare_sleep"
    );
    const fills = keys.map((k) => CATEGORY_POKEMON_SEEDS[k].lightFill);
    expect(new Set(fills).size).toBe(keys.length);
  });

  it("uses task-specific Pokemon colors only on default theme and primary color on other themes", () => {
    const trainerTheme = lightThemes.trainer;
    const pikachuTheme = lightThemes.pikachu;

    expect(trainerTheme.isSpectrumTheme).toBe(true);
    expect(pikachuTheme.isSpectrumTheme).toBe(false);

    expect(getTaskAccent(trainerTheme, "water").fill).not.toBe(
      getTaskAccent(trainerTheme, "sleep").fill
    );

    const pikachuWater = getTaskAccent(pikachuTheme, "water");
    const pikachuSleep = getTaskAccent(pikachuTheme, "sleep");
    expect(pikachuWater).toEqual({
      fill: pikachuTheme.colors.primary,
      onFill: pikachuTheme.colors.onPrimary,
      soft: pikachuTheme.colors.primarySoft,
      text: pikachuTheme.colors.primaryText,
    });
    expect(pikachuSleep).toEqual(pikachuWater);
  });

  it("updates default theme primary colour to the current task colour when activeTaskAccentKey changes", () => {
    const store = useThemeStore.getState();
    store.setActiveTaskAccentKey("water");
    const waterState = useThemeStore.getState();
    const waterSwatch = getTaskAccent(lightThemes.trainer, "water");
    expect(waterState.theme.colors.primary).toBe(waterSwatch.fill);
    expect(waterState.theme.colors.onPrimary).toBe(waterSwatch.onFill);
    expect(waterState.theme.colors.primarySoft).toBe(waterSwatch.soft);
    expect(waterState.theme.colors.primaryText).toBe(waterSwatch.text);

    // Non-default themes ignore activeTaskAccentKey and keep their own primary
    const pikachuWithWater = computeTheme("pikachu", false, {}, "water");
    expect(pikachuWithWater.colors.primary).toBe(lightThemes.pikachu.colors.primary);

    store.setActiveTaskAccentKey(null);
  });
});
