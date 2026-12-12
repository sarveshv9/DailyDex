import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { AndroidImportance, AndroidNotificationVisibility } from "expo-notifications";
import { NativeModules, Platform } from "react-native";
import { SETTINGS_STORAGE_KEY } from "../constants/storageKeys";
import { themeTokens } from "../constants/themeTokens";
import { parseTime, RoutineItem } from "./utils";

interface TaskCountdownNativeModule {
  scheduleCountdown(
    key: string,
    title: string,
    emoji: string,
    triggerAtMs: number,
    targetTimeMs: number,
    repeatType: "once" | "daily" | "weekly"
  ): Promise<boolean>;
  cancelAllCountdowns(): Promise<boolean>;
}

const getTaskCountdownModule = (): TaskCountdownNativeModule | undefined =>
  NativeModules.TaskCountdownModule as TaskCountdownNativeModule | undefined;

const FIVE_MINUTES_MS = 5 * 60 * 1000;

// Configure how notifications appear while app is in the foreground
// Skip on web - expo-notifications doesn't work on web
if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

// Normal reminder channel (replaces the older MAX-importance alarm channel).
export const CHANNEL_ID = "zen-task-reminders";
export const COUNTDOWN_CHANNEL_ID = "zen-live-countdown";
const NOTIFICATION_ID_PREFIX = "zen-routine-";
const COUNTDOWN_ID_PREFIX = "zen-countdown-";
export const FOCUS_CHANNEL_ID = "zen-focus-alarms";
export const FOCUS_NOTIFICATION_ID = "zen-focus-timer";

const getTaskEmoji = (imageKey?: string): string => {
  switch (imageKey) {
    case "wakeup":
      return "🌅";
    case "water":
      return "💧";
    case "yoga":
      return "🧘";
    case "tea_journal":
      return "🍵";
    case "breakfast":
      return "🥣";
    case "study":
      return "📚";
    case "lunch":
      return "🍱";
    case "walk":
      return "🚶";
    case "reflect":
      return "📓";
    case "dinner":
      return "🍽️";
    case "prepare_sleep":
      return "🌙";
    case "sleep":
      return "😴";
    default:
      return "⭐";
  }
};

const subtractFiveMinutes = (
  hours: number,
  mins: number
): { hour: number; minute: number; dayShift: number } => {
  const total = hours * 60 + mins - 5;
  if (total < 0) {
    const wrapped = total + 1440;
    return { hour: Math.floor(wrapped / 60), minute: wrapped % 60, dayShift: -1 };
  }
  return { hour: Math.floor(total / 60), minute: total % 60, dayShift: 0 };
};

const getNextTargetTimestamp = (
  hours: number,
  mins: number,
  dateStr?: string,
  weekday0to6?: number
): number => {
  const now = Date.now();
  if (dateStr) {
    const [y, m, d] = dateStr.split("-").map(Number);
    return new Date(y, m - 1, d, hours, mins, 0, 0).getTime();
  }

  const target = new Date();
  target.setHours(hours, mins, 0, 0);

  if (weekday0to6 !== undefined) {
    const diff = (weekday0to6 - target.getDay() + 7) % 7;
    target.setDate(target.getDate() + diff);
    if (target.getTime() <= now) {
      target.setDate(target.getDate() + 7);
    }
    return target.getTime();
  }

  if (target.getTime() <= now) {
    target.setDate(target.getDate() + 1);
  }
  return target.getTime();
};

/**
 * Request user permission for local notifications.
 * Should be called on app startup.
 */
export const requestNotificationPermissions = async (): Promise<boolean> => {
  if (Platform.OS === "web") return false;
  try {
    if (Platform.OS === "android") {
      try {
        await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
          name: "Task Reminders",
          importance: AndroidImportance.HIGH,
          lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
        });
      } catch (channelErr) {
        console.warn("Failed to create routine notification channel:", channelErr);
      }

      try {
        await Notifications.setNotificationChannelAsync(COUNTDOWN_CHANNEL_ID, {
          name: "Upcoming Task Countdown",
          importance: AndroidImportance.HIGH,
          lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
          showBadge: false,
        });
      } catch (countdownChannelErr) {
        console.warn("Failed to create countdown notification channel:", countdownChannelErr);
      }

      try {
        await Notifications.setNotificationChannelAsync(FOCUS_CHANNEL_ID, {
          name: "Focus Timer Alarms",
          importance: AndroidImportance.MAX,
          vibrationPattern: [0, 500, 250, 500],
          lightColor: themeTokens.colors.info,
          lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
        });
      } catch (focusChannelErr) {
        console.warn("Failed to create focus alarm channel:", focusChannelErr);
      }
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    if (existingStatus === "granted") return true;

    const { status } = await Notifications.requestPermissionsAsync();
    return status === "granted";
  } catch (e) {
    console.warn("Failed to request notification permissions:", e);
    return false;
  }
};

/**
 * Schedule normal task-start notifications and 5-minute-before live countdown
 * notifications for each routine item.
 * Cancels any previously scheduled zen-routine / zen-countdown notifications first.
 */
export const scheduleRoutineNotifications = async (
  routines: RoutineItem[]
): Promise<void> => {
  if (Platform.OS === "web") return;
  try {
    await cancelAllRoutineNotifications();

    // Respect user's notification setting
    try {
      const storedSettings = await AsyncStorage.getItem(SETTINGS_STORAGE_KEY);
      if (storedSettings) {
        const parsed = JSON.parse(storedSettings);
        if (parsed?.notifications?.taskReminders === false) {
          return;
        }
      }
    } catch {}

    const hasPermission = await requestNotificationPermissions();
    if (!hasPermission) return;

    const countdownModule = getTaskCountdownModule();
    const useNativeAndroidCountdown =
      Platform.OS === "android" && typeof countdownModule?.scheduleCountdown === "function";

    for (const item of routines) {
      if (item.isSkipped) continue;

      const { hours, minutes: mins, isValid } = parseTime(item.time);
      if (!isValid) continue;

      const emoji = getTaskEmoji(item.imageKey);
      const title = `${item.task} starts now ${emoji}`;
      const body = item.description || "Time to begin your scheduled task.";
      const countdownTitle = `${item.task} starts in 5 min ${emoji}`;
      const countdownBody = `Get ready — starting at ${item.time}`;
      const shifted = subtractFiveMinutes(hours, mins);

      try {
        // Case 1: Specific one-off date ("YYYY-MM-DD")
        if (item.date) {
          const targetTimeMs = getNextTargetTimestamp(hours, mins, item.date);
          if (targetTimeMs > Date.now()) {
            await Notifications.scheduleNotificationAsync({
              identifier: `${NOTIFICATION_ID_PREFIX}${item.id}`,
              content: {
                title,
                body,
                sound: "default",
              },
              trigger: {
                type: Notifications.SchedulableTriggerInputTypes.DATE,
                date: new Date(targetTimeMs),
                channelId: CHANNEL_ID,
              },
            });

            const triggerAtMs = targetTimeMs - FIVE_MINUTES_MS;
            if (useNativeAndroidCountdown) {
              await countdownModule!.scheduleCountdown(
                `${COUNTDOWN_ID_PREFIX}${item.id}`,
                item.task,
                emoji,
                triggerAtMs,
                targetTimeMs,
                "once"
              );
            } else if (triggerAtMs > Date.now()) {
              await Notifications.scheduleNotificationAsync({
                identifier: `${COUNTDOWN_ID_PREFIX}${item.id}`,
                content: {
                  title: countdownTitle,
                  body: countdownBody,
                  sound: "default",
                },
                trigger: {
                  type: Notifications.SchedulableTriggerInputTypes.DATE,
                  date: new Date(triggerAtMs),
                  channelId: COUNTDOWN_CHANNEL_ID,
                },
              });
            }
          }
          continue;
        }

        // Case 2: Specific days of week (daysOfWeek: 0 = Sun, 1 = Mon ... 6 = Sat)
        if (item.daysOfWeek && item.daysOfWeek.length > 0 && item.daysOfWeek.length < 7) {
          for (const day of item.daysOfWeek) {
            const weekday = day + 1; // expo-notifications: 1 (Sun) .. 7 (Sat)
            await Notifications.scheduleNotificationAsync({
              identifier: `${NOTIFICATION_ID_PREFIX}${item.id}_${day}`,
              content: {
                title,
                body,
                sound: "default",
              },
              trigger: {
                type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
                weekday,
                hour: hours,
                minute: mins,
                channelId: CHANNEL_ID,
              },
            });

            if (useNativeAndroidCountdown) {
              const targetTimeMs = getNextTargetTimestamp(hours, mins, undefined, day);
              await countdownModule!.scheduleCountdown(
                `${COUNTDOWN_ID_PREFIX}${item.id}_${day}`,
                item.task,
                emoji,
                targetTimeMs - FIVE_MINUTES_MS,
                targetTimeMs,
                "weekly"
              );
            } else {
              const shiftedDay = (day + shifted.dayShift + 7) % 7;
              await Notifications.scheduleNotificationAsync({
                identifier: `${COUNTDOWN_ID_PREFIX}${item.id}_${day}`,
                content: {
                  title: countdownTitle,
                  body: countdownBody,
                  sound: "default",
                },
                trigger: {
                  type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
                  weekday: shiftedDay + 1,
                  hour: shifted.hour,
                  minute: shifted.minute,
                  channelId: COUNTDOWN_CHANNEL_ID,
                },
              });
            }
          }
          continue;
        }

        // Case 3: Daily repeating routine
        await Notifications.scheduleNotificationAsync({
          identifier: `${NOTIFICATION_ID_PREFIX}${item.id}`,
          content: {
            title,
            body,
            sound: "default",
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            hour: hours,
            minute: mins,
            channelId: CHANNEL_ID,
          },
        });

        if (useNativeAndroidCountdown) {
          const targetTimeMs = getNextTargetTimestamp(hours, mins);
          await countdownModule!.scheduleCountdown(
            `${COUNTDOWN_ID_PREFIX}${item.id}`,
            item.task,
            emoji,
            targetTimeMs - FIVE_MINUTES_MS,
            targetTimeMs,
            "daily"
          );
        } else {
          await Notifications.scheduleNotificationAsync({
            identifier: `${COUNTDOWN_ID_PREFIX}${item.id}`,
            content: {
              title: countdownTitle,
              body: countdownBody,
              sound: "default",
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DAILY,
              hour: shifted.hour,
              minute: shifted.minute,
              channelId: COUNTDOWN_CHANNEL_ID,
            },
          });
        }
      } catch (itemError) {
        console.warn(`Failed to schedule notification for item ${item.task}:`, itemError);
      }
    }
  } catch (e) {
    console.warn("Failed to schedule routine notifications:", e);
  }
};

/**
 * Cancel all previously scheduled routine and countdown notifications.
 */
export const cancelAllRoutineNotifications = async (): Promise<void> => {
  if (Platform.OS === "web") return;
  try {
    const countdownModule = getTaskCountdownModule();
    if (Platform.OS === "android" && typeof countdownModule?.cancelAllCountdowns === "function") {
      await countdownModule.cancelAllCountdowns().catch(() => {});
    }

    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    const routineNotifs = scheduled.filter(
      (n) =>
        n.identifier?.startsWith(NOTIFICATION_ID_PREFIX) ||
        n.identifier?.startsWith(COUNTDOWN_ID_PREFIX)
    );
    await Promise.all(
      routineNotifs.map((n) =>
        Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => {})
      )
    );
  } catch (e) {
    console.warn("Failed to cancel routine notifications:", e);
  }
};

/**
 * Schedule a high-priority alarm notification for the end of a focus timer.
 */
export const scheduleFocusTimerAlarm = async (
  title: string,
  body: string,
  seconds: number
): Promise<void> => {
  if (Platform.OS === "web" || seconds <= 0) return;
  try {
    await cancelFocusTimerAlarm();
    await Notifications.scheduleNotificationAsync({
      identifier: FOCUS_NOTIFICATION_ID,
      content: {
        title,
        body,
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.max(1, Math.round(seconds)),
        channelId: FOCUS_CHANNEL_ID,
      },
    });
  } catch (e) {
    console.error("Failed to schedule focus timer notification", e);
  }
};

/**
 * Cancel any scheduled focus timer alarm notification.
 */
export const cancelFocusTimerAlarm = async (): Promise<void> => {
  if (Platform.OS === "web") return;
  try {
    await Notifications.cancelScheduledNotificationAsync(FOCUS_NOTIFICATION_ID);
  } catch {
    // ignore cancellation failure
  }
};
