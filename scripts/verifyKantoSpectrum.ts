/**
 * scripts/verifyKantoSpectrum.ts
 *
 * Verifies WCAG contrast ratios, exact Kanto Spectrum tokens,
 * category->hue mapping, and preset isolation in plain Node/tsx.
 */

import {
  CATEGORY_HUE,
  CATEGORY_POKEMON_SEEDS,
  CategoryKey,
  getAccentFor,
  getHueForCategory,
} from "../constants/categoryColors";
import {
  HueKey,
  SPECTRUM,
  SURFACE_NEUTRALS,
  createTheme,
} from "../constants/themeGenerator";
import {
  DEFAULT_THEME_NAME,
  THEME_ACCENTS,
} from "../constants/themeRegistry";
import { contrastRatio } from "../utils/color";

interface CheckResult {
  label: string;
  ratio?: number;
  min?: number;
  passed: boolean;
  detail?: string;
}

const results: CheckResult[] = [];
let failures = 0;

function assertRatio(label: string, fg: string, bg: string, min: number) {
  const ratio = contrastRatio(fg, bg);
  const passed = ratio >= min;
  if (!passed) failures++;
  results.push({
    label,
    ratio: Number(ratio.toFixed(2)),
    min,
    passed,
    detail: `${fg} on ${bg}`,
  });
}

function assertEqual(label: string, actual: unknown, expected: unknown) {
  const passed = JSON.stringify(actual) === JSON.stringify(expected);
  if (!passed) failures++;
  results.push({
    label,
    passed,
    detail: passed ? "OK" : `expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
  });
}

assertEqual("DEFAULT_THEME_NAME is trainer", DEFAULT_THEME_NAME, "trainer");
assertEqual("Work maps to sky", getHueForCategory("Work"), "sky");
assertEqual("Unknown category hash is stable", getHueForCategory("meditation-custom"), getHueForCategory("meditation-custom"));
assertEqual("CATEGORY_HUE has 25 entries", Object.keys(CATEGORY_HUE).length, 25);

const trainerConfig = THEME_ACCENTS.trainer;

for (const mode of ["light", "dark"] as const) {
  const theme = createTheme(
    mode === "light" ? trainerConfig.lightAccent! : trainerConfig.accent,
    mode,
    trainerConfig.palette?.[mode],
    { exact: trainerConfig.exact }
  );
  const { colors, gradients } = theme;

  // Primary checks
  assertRatio(`[${mode}] onPrimary on primary`, colors.onPrimary, colors.primary, 4.5);
  assertRatio(`[${mode}] primaryText on surface`, colors.primaryText, colors.surface, 4.5);
  assertRatio(`[${mode}] primaryText on primarySoft`, colors.primaryText, colors.primarySoft, 4.5);

  // Neutrals checks
  assertRatio(`[${mode}] text on surface`, colors.text, colors.surface, 4.5);
  assertRatio(`[${mode}] text on background`, colors.text, colors.background, 4.5);
  assertRatio(`[${mode}] textSecondary on surface`, colors.textSecondary, colors.surface, 4.5);
  assertRatio(`[${mode}] textSecondary on background`, colors.textSecondary, colors.background, 4.5);

  // Status checks
  assertRatio(`[${mode}] successText on surface`, colors.successText, colors.surface, 4.5);
  assertRatio(`[${mode}] warningText on surface`, colors.warningText, colors.surface, 4.5);
  assertRatio(`[${mode}] dangerText on surface`, colors.dangerText, colors.surface, 4.5);

  // Spectrum checks
  for (const hue of Object.keys(SPECTRUM[mode]) as HueKey[]) {
    const swatch = colors.accents[hue];
    assertRatio(`[${mode}] accents.${hue}.text on surface`, swatch.text, colors.surface, 4.5);
    assertRatio(`[${mode}] accents.${hue}.text on .soft`, swatch.text, swatch.soft, 4.5);
    assertRatio(`[${mode}] accents.${hue}.onFill on .fill`, swatch.onFill, swatch.fill, 7.0);
    assertEqual(`[${mode}] accents.${hue}.onFill is #14141C`, swatch.onFill, "#14141C");
  }

  // All 25 Pokémon-matched category swatches pass contrast checks
  for (const catKey of Object.keys(CATEGORY_POKEMON_SEEDS) as CategoryKey[]) {
    const swatch = getAccentFor(colors.accents, catKey);
    assertRatio(`[${mode}] category.${catKey}.text on surface`, swatch.text, colors.surface, 4.5);
    assertRatio(`[${mode}] category.${catKey}.text on .soft`, swatch.text, swatch.soft, 4.5);
    assertRatio(`[${mode}] category.${catKey}.onFill on .fill`, swatch.onFill, swatch.fill, 7.0);
  }

  // Preset isolation check (e.g. pikachu keeps same neutrals, spectrum, status, header gradients)
  const pikachuConfig = THEME_ACCENTS.pikachu;
  const pikachu = createTheme(
    mode === "light" ? pikachuConfig.lightAccent! : pikachuConfig.accent,
    mode
  );
  assertEqual(`[${mode}] pikachu keeps background`, pikachu.colors.background, SURFACE_NEUTRALS[mode].baseBackground);
  assertEqual(`[${mode}] pikachu keeps spectrum`, pikachu.colors.accents, colors.accents);
  assertEqual(`[${mode}] pikachu keeps dawn gradient`, pikachu.gradients.dawn, gradients.dawn);
  assertEqual(`[${mode}] pikachu keeps status success`, pikachu.colors.success, colors.success);
}

console.log("=== KANTO SPECTRUM VERIFICATION ===");
for (const r of results) {
  const status = r.passed ? "PASS" : "FAIL";
  const ratioStr = r.ratio !== undefined ? ` (${r.ratio}:1 >= ${r.min}:1)` : "";
  console.log(`${status} | ${r.label}${ratioStr} | ${r.detail}`);
}
console.log(`\nTotal: ${results.length} checks, ${failures} failures.`);
if (failures > 0) {
  process.exit(1);
}
