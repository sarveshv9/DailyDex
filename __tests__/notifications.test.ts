import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { NativeModules, Platform } from "react-native";
import {
  CHANNEL_ID,
  COUNTDOWN_CHANNEL_ID,
  cancelAllRoutineNotifications,
  requestNotificationPermissions,
  scheduleRoutineNotifications,
} from "../utils/notifications";
import { RoutineItem } from "../utils/utils";

jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock")
);

jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn().mockResolvedValue(undefined),
  getPermissionsAsync: jest.fn().mockResolvedValue({ status: "granted" }),
  requestPermissionsAsync: jest.fn().mockResolvedValue({ status: "granted" }),
  getAllScheduledNotificationsAsync: jest.fn().mockResolvedValue([]),
  scheduleNotificationAsync: jest.fn().mockResolvedValue("mock-id"),
  cancelScheduledNotificationAsync: jest.fn().mockResolvedValue(undefined),
  AndroidImportance: {
    DEFAULT: 3,
    HIGH: 4,
    MAX: 5,
  },
  AndroidNotificationVisibility: {
    PUBLIC: 1,
  },
  SchedulableTriggerInputTypes: {
    DATE: "date",
    WEEKLY: "weekly",
    DAILY: "daily",
    TIME_INTERVAL: "timeInterval",
  },
}));

describe("notifications", () => {
  const originalOS = Platform.OS;

  beforeEach(() => {
    jest.clearAllMocks();
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
    Object.defineProperty(Platform, "OS", { value: "android", configurable: true });
  });

  afterEach(() => {
    Object.defineProperty(Platform, "OS", { value: originalOS, configurable: true });
    delete NativeModules.TaskCountdownModule;
  });

  it("configures normal task reminder and countdown channels without alarm sound", async () => {
    const granted = await requestNotificationPermissions();
    expect(granted).toBe(true);

    expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledWith(
      CHANNEL_ID,
      expect.objectContaining({
        name: "Task Reminders",
        importance: AndroidImportance.HIGH,
      })
    );
    expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledWith(
      COUNTDOWN_CHANNEL_ID,
      expect.objectContaining({
        name: "Upcoming Task Countdown",
        importance: AndroidImportance.HIGH,
        showBadge: false,
      })
    );

    const routineChannelCall = (Notifications.setNotificationChannelAsync as jest.Mock).mock.calls.find(
      ([id]) => id === CHANNEL_ID
    );
    expect(routineChannelCall[1].sound).toBeUndefined();
    expect(routineChannelCall[1].vibrationPattern).toBeUndefined();
  });

  it("schedules normal task notification and 5-min-before fallback countdown when native module is absent", async () => {
    const item: RoutineItem = {
      id: "task-1",
      time: "09:00",
      task: "Morning Yoga",
      description: "Stretch",
      imageKey: "yoga",
    };

    await scheduleRoutineNotifications([item]);

    const calls = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls.map(([c]) => c);
    expect(calls).toHaveLength(2);

    const taskNotif = calls.find((c) => c.identifier === "zen-routine-task-1");
    expect(taskNotif.content.sound).toBe("default");
    expect(taskNotif.trigger).toEqual(
      expect.objectContaining({
        type: "daily",
        hour: 9,
        minute: 0,
        channelId: CHANNEL_ID,
      })
    );

    const countdownNotif = calls.find((c) => c.identifier === "zen-countdown-task-1");
    expect(countdownNotif.content.sound).toBe("default");
    expect(countdownNotif.trigger).toEqual(
      expect.objectContaining({
        type: "daily",
        hour: 8,
        minute: 55,
        channelId: COUNTDOWN_CHANNEL_ID,
      })
    );
  });

  it("handles midnight wraparound for 5-min-before weekly fallback notifications", async () => {
    Object.defineProperty(Platform, "OS", { value: "ios", configurable: true });
    const item: RoutineItem = {
      id: "task-midnight",
      time: "00:02",
      task: "Late Check",
      description: "",
      daysOfWeek: [0], // Sunday 00:02 -> Saturday (6) 23:57
    };

    await scheduleRoutineNotifications([item]);

    const calls = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls.map(([c]) => c);
    const countdownNotif = calls.find((c) => c.identifier === "zen-countdown-task-midnight_0");
    expect(countdownNotif.trigger).toEqual(
      expect.objectContaining({
        type: "weekly",
        weekday: 7, // Saturday (6 + 1)
        hour: 23,
        minute: 57,
      })
    );
  });

  it("uses native TaskCountdownModule on Android when available", async () => {
    const scheduleCountdown = jest.fn().mockResolvedValue(true);
    const cancelAllCountdowns = jest.fn().mockResolvedValue(true);
    NativeModules.TaskCountdownModule = { scheduleCountdown, cancelAllCountdowns };

    const item: RoutineItem = {
      id: "task-2",
      time: "14:30",
      task: "Deep Work",
      description: "",
      imageKey: "study",
    };

    await scheduleRoutineNotifications([item]);

    expect(cancelAllCountdowns).toHaveBeenCalledTimes(1);
    expect(scheduleCountdown).toHaveBeenCalledWith(
      "zen-countdown-task-2",
      "Deep Work",
      "📚",
      expect.any(Number),
      expect.any(Number),
      "daily"
    );

    const [, , , triggerAtMs, targetTimeMs] = scheduleCountdown.mock.calls[0];
    expect(targetTimeMs - triggerAtMs).toBe(5 * 60 * 1000);
  });

  it("skips skipped tasks and cancels both routine and countdown notifications", async () => {
    (Notifications.getAllScheduledNotificationsAsync as jest.Mock).mockResolvedValue([
      { identifier: "zen-routine-a" },
      { identifier: "zen-countdown-a" },
      { identifier: "zen-focus-timer" },
    ]);

    await cancelAllRoutineNotifications();

    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith("zen-routine-a");
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith("zen-countdown-a");
    expect(Notifications.cancelScheduledNotificationAsync).not.toHaveBeenCalledWith("zen-focus-timer");

    jest.clearAllMocks();
    await scheduleRoutineNotifications([
      { id: "skipped", time: "10:00", task: "Skip me", description: "", isSkipped: true },
    ]);
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
});
