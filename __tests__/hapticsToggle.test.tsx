import React from "react";
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { AppSwitch } from "../components/ui/AppSwitch";
import { SettingsSection } from "../components/profile/SettingsSection";
import { DEFAULT_SETTINGS, useSettingsStore } from "../stores/settingsStore";
import { createTheme } from "../styles/shared";
import * as Haptics from "../utils/haptics";

jest.mock("@expo/vector-icons", () => {
  const React = require("react");
  const { View } = require("react-native");
  return {
    Ionicons: (props: any) => React.createElement(View, { ...props, testID: props.name }),
  };
});

jest.mock("react-native-reanimated", () => {
  const { View, Text } = require("react-native");
  return {
    __esModule: true,
    default: {
      View,
      Text,
      createAnimatedComponent: (c: any) => c,
    },
    useSharedValue: (v: any) => ({ value: v }),
    useAnimatedStyle: () => ({}),
    useReducedMotion: () => false,
    withSpring: (v: any) => v,
    withTiming: (v: any) => v,
    interpolate: (v: any) => v,
    interpolateColor: (_v: any, _i: any, o: any[]) => o[0],
    Easing: { bezier: () => () => 0 },
  };
});

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));

jest.mock("../context/ThemeContext", () => {
  const { createTheme: mockCreateTheme } = require("../styles/shared");
  return {
    useTheme: () => ({
      theme: mockCreateTheme("#6366f1", "light"),
      isDarkMode: false,
    }),
  };
});

jest.mock("../utils/notifications", () => ({
  cancelAllRoutineNotifications: jest.fn(),
  scheduleRoutineNotifications: jest.fn(),
  requestNotificationPermissions: jest.fn().mockResolvedValue(true),
}));

jest.mock("../utils/haptics", () => ({
  selectionAsync: jest.fn(),
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: {
    Light: "Light",
    Medium: "Medium",
    Heavy: "Heavy",
  },
  NotificationFeedbackType: {
    Success: "Success",
    Warning: "Warning",
    Error: "Error",
  },
}));

describe("Haptics toggle behavior", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useSettingsStore.setState({
      settings: { ...DEFAULT_SETTINGS, hapticsEnabled: true },
      isLoading: false,
    });
  });

  it("AppSwitch triggers selection haptic by default and suppresses it when haptic={false}", async () => {
    const onValueChange = jest.fn();

    const { getByRole, rerender } = await render(
      <AppSwitch
        value={true}
        onValueChange={onValueChange}
        accessibilityLabel="Test switch"
      />
    );

    await fireEvent.press(getByRole("switch"));
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith(false);

    jest.clearAllMocks();

    await rerender(
      <AppSwitch
        value={true}
        onValueChange={onValueChange}
        haptic={false}
        accessibilityLabel="Test switch"
      />
    );

    await fireEvent.press(getByRole("switch"));
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
    expect(onValueChange).toHaveBeenCalledWith(false);
  });

  it("SettingsSection does not trigger haptics when turning Haptic Feedback off, and triggers Light impact when turning on", async () => {
    const theme = createTheme("#6366f1", "light");
    const { getByText } = await render(
      <SettingsSection
        theme={theme}
        handleBackup={jest.fn()}
        handleResetTasks={jest.fn()}
      />
    );

    const hapticsRow = getByText("Haptic Feedback");
    await fireEvent.press(hapticsRow);

    await waitFor(() => {
      expect(useSettingsStore.getState().settings.hapticsEnabled).toBe(false);
    });
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();

    await fireEvent.press(hapticsRow);

    await waitFor(() => {
      expect(useSettingsStore.getState().settings.hapticsEnabled).toBe(true);
    });
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenCalledWith("Light");
  });
});
