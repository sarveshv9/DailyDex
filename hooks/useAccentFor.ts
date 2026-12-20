import { AccentSwatch, getAccentFor } from "../constants/categoryColors";
import { useTheme } from "../context/ThemeContext";

export function useAccentFor(categoryKeyOrId?: string | null): AccentSwatch {
  const { theme } = useTheme();
  return getAccentFor(theme.colors.accents, categoryKeyOrId);
}
