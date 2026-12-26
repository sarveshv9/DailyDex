import { useCallback, useMemo } from "react";
import { useSettingsStore } from "../stores/settingsStore";
import * as Haptics from "../utils/haptics";
import { ImpactFeedbackStyle, NotificationFeedbackType } from "../utils/haptics";

export { ImpactFeedbackStyle, NotificationFeedbackType };

export function useAppHaptics() {
  const isEnabled = useSettingsStore((s) => s.settings.hapticsEnabled);

  const impact = useCallback(
    async (style: ImpactFeedbackStyle = ImpactFeedbackStyle.Medium) => {
      if (!isEnabled) return;
      return Haptics.impactAsync(style);
    },
    [isEnabled]
  );

  const light = useCallback(() => impact(ImpactFeedbackStyle.Light), [impact]);
  const medium = useCallback(() => impact(ImpactFeedbackStyle.Medium), [impact]);
  const heavy = useCallback(() => impact(ImpactFeedbackStyle.Heavy), [impact]);
  const soft = useCallback(
    () => impact(ImpactFeedbackStyle.Soft ?? ImpactFeedbackStyle.Light),
    [impact]
  );
  const rigid = useCallback(
    () => impact(ImpactFeedbackStyle.Rigid ?? ImpactFeedbackStyle.Medium),
    [impact]
  );

  const selection = useCallback(async () => {
    if (!isEnabled) return;
    return Haptics.selectionAsync();
  }, [isEnabled]);

  const notification = useCallback(
    async (type: NotificationFeedbackType = NotificationFeedbackType.Success) => {
      if (!isEnabled) return;
      return Haptics.notificationAsync(type);
    },
    [isEnabled]
  );

  const success = useCallback(
    () => notification(NotificationFeedbackType.Success),
    [notification]
  );
  const warning = useCallback(
    () => notification(NotificationFeedbackType.Warning),
    [notification]
  );
  const error = useCallback(
    () => notification(NotificationFeedbackType.Error),
    [notification]
  );

  const celebrate = useCallback(async () => {
    if (!isEnabled) return;
    await notification(NotificationFeedbackType.Success);
    setTimeout(() => {
      void soft();
    }, 140);
  }, [isEnabled, notification, soft]);

  return useMemo(
    () => ({
      isEnabled,
      impact,
      light,
      medium,
      heavy,
      soft,
      rigid,
      selection,
      notification,
      success,
      warning,
      error,
      celebrate,
    }),
    [
      isEnabled,
      impact,
      light,
      medium,
      heavy,
      soft,
      rigid,
      selection,
      notification,
      success,
      warning,
      error,
      celebrate,
    ]
  );
}
