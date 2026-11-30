// context/SettingsContext.tsx
import { useSettingsStore, Settings } from '../stores/settingsStore';

export type { Settings };

export const useSettings = () => {
  const storeSettings = useSettingsStore((s) => s.settings);
  const isLoading = useSettingsStore((s) => s.isLoading);
  const toggleNotification = useSettingsStore((s) => s.toggleNotification);
  const setHapticsEnabled = useSettingsStore((s) => s.setHapticsEnabled);
  const setMusicPreference = useSettingsStore((s) => s.setMusicPreference);

  return {
    settings: storeSettings,
    toggleNotification,
    setHapticsEnabled,
    setMusicPreference,
    isLoading,
  };
};
