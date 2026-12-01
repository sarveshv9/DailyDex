/**
 * Cross-platform haptics wrapper.
 * On web, all haptic calls are silently no-oped.
 * On iOS/Android, they proxy to expo-haptics.
 */
import { Platform } from "react-native";

import {
  ImpactFeedbackStyle,
  NotificationFeedbackType,
} from "expo-haptics";
import { useSettingsStore } from "../stores/settingsStore";

// Re-export the types so consumers can still reference them
export { ImpactFeedbackStyle, NotificationFeedbackType };

type ExpoHapticsModule = typeof import("expo-haptics");

let cachedHaptics: ExpoHapticsModule | null = null;
let loadPromise: Promise<ExpoHapticsModule | null> | null = null;

const getHapticsModule = async (): Promise<ExpoHapticsModule | null> => {
  if (cachedHaptics) return cachedHaptics;
  if (!loadPromise) {
    loadPromise = import("expo-haptics")
      .then((mod) => {
        cachedHaptics = mod;
        return mod;
      })
      .catch(() => null);
  }
  return loadPromise;
};

if (Platform.OS !== "web") {
  void getHapticsModule();
}

const isHapticsAllowed = (): boolean => {
  if (Platform.OS === "web") return false;
  return useSettingsStore.getState().settings.hapticsEnabled;
};

export const selectionAsync = async (): Promise<void> => {
  if (!isHapticsAllowed()) return;
  try {
    const Haptics = cachedHaptics ?? (await getHapticsModule());
    await Haptics?.selectionAsync();
  } catch {}
};

export const impactAsync = async (
  style: ImpactFeedbackStyle = ImpactFeedbackStyle.Medium
): Promise<void> => {
  if (!isHapticsAllowed()) return;
  try {
    const Haptics = cachedHaptics ?? (await getHapticsModule());
    await Haptics?.impactAsync(style);
  } catch {}
};

export const notificationAsync = async (
  type: NotificationFeedbackType = NotificationFeedbackType.Success
): Promise<void> => {
  if (!isHapticsAllowed()) return;
  try {
    const Haptics = cachedHaptics ?? (await getHapticsModule());
    await Haptics?.notificationAsync(type);
  } catch {}
};

export const softAsync = (): Promise<void> =>
  impactAsync(ImpactFeedbackStyle.Soft ?? ImpactFeedbackStyle.Light);

export const rigidAsync = (): Promise<void> =>
  impactAsync(ImpactFeedbackStyle.Rigid ?? ImpactFeedbackStyle.Medium);

export const successAsync = (): Promise<void> =>
  notificationAsync(NotificationFeedbackType.Success);

export const warningAsync = (): Promise<void> =>
  notificationAsync(NotificationFeedbackType.Warning);

export const errorAsync = (): Promise<void> =>
  notificationAsync(NotificationFeedbackType.Error);

/**
 * Two-beat celebration pattern for major milestones (e.g. completing a focus
 * session or finishing onboarding).
 */
export const celebrateAsync = async (): Promise<void> => {
  if (!isHapticsAllowed()) return;
  await notificationAsync(NotificationFeedbackType.Success);
  setTimeout(() => {
    void softAsync();
  }, 140);
};

