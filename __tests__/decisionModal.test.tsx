/* eslint-disable @typescript-eslint/no-require-imports, import/first */
import React from "react";
import { render, fireEvent, act } from "@testing-library/react-native";

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);

jest.mock("../utils/notifications", () => ({
  requestNotificationPermissions: jest.fn().mockResolvedValue(true),
  scheduleRoutineNotifications: jest.fn().mockResolvedValue(undefined),
  cancelAllRoutineNotifications: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("@expo/vector-icons", () => {
  const { View } = require("react-native");
  return {
    Ionicons: (props: any) => <View {...props} testID={props.name} />,
  };
});

jest.mock("react-native-worklets", () => ({}));
jest.mock("react-native-reanimated", () => {
  const { View, Text } = require("react-native");
  return {
    __esModule: true,
    default: {
      View,
      Text,
      createAnimatedComponent: (c: any) => c,
    },
    useSharedValue: (init: any) => ({ value: init }),
    useAnimatedStyle: () => ({}),
    useReducedMotion: () => false,
    withTiming: (toVal: any, _cfg?: any, cb?: (fin: boolean) => void) => {
      if (cb) cb(true);
      return toVal;
    },
    withSpring: (toVal: any) => toVal,
    runOnJS: (fn: any) => fn,
    Easing: {
      out: () => () => {},
      in: () => () => {},
      bezier: () => () => {},
      quad: () => {},
    },
  };
});

jest.mock("../utils/haptics", () => ({
  impactAsync: jest.fn().mockResolvedValue(undefined),
  notificationAsync: jest.fn(),
  selectionAsync: jest.fn(),
  softAsync: jest.fn(),
  rigidAsync: jest.fn(),
  successAsync: jest.fn(),
  warningAsync: jest.fn(),
  errorAsync: jest.fn(),
  celebrateAsync: jest.fn(),
  ImpactFeedbackStyle: {
    Light: "light",
    Medium: "medium",
    Heavy: "heavy",
    Soft: "soft",
    Rigid: "rigid",
  },
  NotificationFeedbackType: {
    Success: "success",
    Warning: "warning",
    Error: "error",
  },
}));

import { ThemeProvider } from "../context/ThemeContext";
import { DecisionModalHost } from "../components/ui/DecisionModal";
import { hideDialog, showDialog, useDialogStore } from "../stores/dialogStore";
import { useThemeStore } from "../stores/themeStore";

describe("DecisionModalHost & dialogStore", () => {
  beforeEach(async () => {
    await act(async () => {
      useThemeStore.setState({ isLoaded: true, isDarkMode: false });
      useDialogStore.setState({
        visible: false,
        options: null,
        hostStack: [],
      });
    });
  });

  it("renders nothing when no dialog is active", async () => {
    const { queryByTestId } = await render(
      <ThemeProvider>
        <DecisionModalHost />
      </ThemeProvider>
    );
    expect(queryByTestId("decision-modal-card")).toBeNull();
  });

  it("renders title, message, and buttons when showDialog is called", async () => {
    const onConfirm = jest.fn();
    const { getByText, getByTestId } = await render(
      <ThemeProvider>
        <DecisionModalHost />
      </ThemeProvider>
    );

    await act(async () => {
      showDialog({
        title: "Delete Routine",
        message: "Are you sure you want to delete Morning Stretch?",
        tone: "danger",
        buttons: [
          { text: "Cancel", style: "cancel" },
          { text: "Delete", style: "destructive", onPress: onConfirm },
        ],
      });
    });

    expect(getByTestId("decision-modal-card")).toBeTruthy();
    expect(getByText("Delete Routine")).toBeTruthy();
    expect(
      getByText("Are you sure you want to delete Morning Stretch?")
    ).toBeTruthy();

    await fireEvent.press(getByText("Delete"));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(useDialogStore.getState().visible).toBe(false);
  });

  it("supports chained sequential dialogs from button onPress", async () => {
    const finalAction = jest.fn();
    const { getByText } = await render(
      <ThemeProvider>
        <DecisionModalHost />
      </ThemeProvider>
    );

    await act(async () => {
      showDialog({
        title: "Reset All Tasks",
        message: "Step 1 confirmation",
        buttons: [
          { text: "Cancel", style: "cancel" },
          {
            text: "Yes, Reset",
            style: "destructive",
            onPress: () => {
              showDialog({
                title: "Final Confirmation",
                message: "Step 2 confirmation",
                buttons: [
                  { text: "Cancel", style: "cancel" },
                  {
                    text: "Reset Everything",
                    style: "destructive",
                    onPress: finalAction,
                  },
                ],
              });
            },
          },
        ],
      });
    });

    await fireEvent.press(getByText("Yes, Reset"));
    expect(useDialogStore.getState().visible).toBe(true);
    expect(getByText("Final Confirmation")).toBeTruthy();

    await fireEvent.press(getByText("Reset Everything"));
    expect(finalAction).toHaveBeenCalledTimes(1);
    expect(useDialogStore.getState().visible).toBe(false);
  });

  it("renders only on the topmost mounted DecisionModalHost", async () => {
    const { getAllByTestId, rerender } = await render(
      <ThemeProvider>
        <DecisionModalHost />
        <DecisionModalHost />
      </ThemeProvider>
    );

    await act(async () => {
      showDialog({
        title: "Layered Alert",
        message: "Should only render once in the top host",
      });
    });

    expect(getAllByTestId("decision-modal-card")).toHaveLength(1);

    await act(async () => {
      hideDialog();
    });

    await rerender(
      <ThemeProvider>
        <DecisionModalHost />
      </ThemeProvider>
    );
    expect(useDialogStore.getState().hostStack).toHaveLength(1);
  });
});
