/* eslint-disable @typescript-eslint/no-require-imports, import/first */
import React from "react";
import renderer, { act } from "react-test-renderer";

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);

jest.mock("lucide-react-native", () => ({}));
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
    default: { View, Text, createAnimatedComponent: (c: any) => c },
    View,
    Text,
    useSharedValue: (init: any) => ({ value: init }),
    useAnimatedStyle: () => ({}),
    useReducedMotion: () => false,
    withTiming: (toVal: any) => toVal,
    interpolate: () => 0,
    interpolateColor: () => "transparent",
    runOnJS: (fn: any) => fn,
  };
});

jest.mock("../utils/haptics", () => ({
  selectionAsync: jest.fn(),
  impactAsync: jest.fn().mockResolvedValue(undefined),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: "light", Medium: "medium", Heavy: "heavy" },
  NotificationFeedbackType: { Success: "success", Warning: "warning", Error: "error" },
}));

import { useThemeStore } from "../stores/themeStore";
import { ThemeProvider } from "../context/ThemeContext";
jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  AndroidImportance: { MAX: 5 },
}));

import { InteractiveTimeCard } from "../components/SetupTimeSteps";

describe("InteractiveTimeCard Theme Adaptation (UIUX-01)", () => {
  beforeEach(() => {
    act(() => {
      useThemeStore.setState({ isLoaded: true, isDarkMode: false });
    });
  });

  it("applies theme-aware text color when isEmbedded is true in dark mode", () => {
    act(() => {
      useThemeStore.setState({ isDarkMode: true });
    });

    let testRenderer: renderer.ReactTestRenderer;
    act(() => {
      testRenderer = renderer.create(
        <ThemeProvider>
          <InteractiveTimeCard
            time="09:00 AM"
            onChange={jest.fn()}
            isSleepStep={false}
            isEmbedded={true}
          />
        </ThemeProvider>
      );
    });

    const root = testRenderer!.root;
    const textNodes = root.findAllByType("Text" as any);

    // Find the hour and minute digit text nodes (09 and 00)
    const hourDigitNode = textNodes.find((t) => t.props.children === "09");
    const minuteDigitNode = textNodes.find((t) => t.props.children === "00");
    const colonNode = textNodes.find((t) => t.props.children === ":");

    expect(hourDigitNode).toBeDefined();
    expect(minuteDigitNode).toBeDefined();
    expect(colonNode).toBeDefined();

    // In dark mode, digit style should flatten to active theme text color (not light #1B1917 / #0F172A)
    const { computeTheme } = require("../stores/themeStore");
    const darkText = computeTheme(useThemeStore.getState().themeName, true).colors.text;
    const flattenedHourStyle = Array.isArray(hourDigitNode!.props.style)
      ? Object.assign({}, ...hourDigitNode!.props.style)
      : hourDigitNode!.props.style;

    expect(flattenedHourStyle.color).not.toBe("#1B1917");
    expect(flattenedHourStyle.color).toBe(darkText);

    const flattenedColonStyle = Array.isArray(colonNode!.props.style)
      ? Object.assign({}, ...colonNode!.props.style)
      : colonNode!.props.style;

    expect(flattenedColonStyle.color).toBe(darkText);
  });

  it("applies theme-aware text color when isEmbedded is true in light mode", () => {
    act(() => {
      useThemeStore.setState({ isDarkMode: false });
    });

    let testRenderer: renderer.ReactTestRenderer;
    act(() => {
      testRenderer = renderer.create(
        <ThemeProvider>
          <InteractiveTimeCard
            time="02:30 PM"
            onChange={jest.fn()}
            isSleepStep={false}
            isEmbedded={true}
          />
        </ThemeProvider>
      );
    });

    const root = testRenderer!.root;
    const textNodes = root.findAllByType("Text" as any);

    const hourDigitNode = textNodes.find((t) => t.props.children === "02");
    expect(hourDigitNode).toBeDefined();

    const { computeTheme } = require("../stores/themeStore");
    const lightText = computeTheme(useThemeStore.getState().themeName, false).colors.text;
    const flattenedHourStyle = Array.isArray(hourDigitNode!.props.style)
      ? Object.assign({}, ...hourDigitNode!.props.style)
      : hourDigitNode!.props.style;

    expect(flattenedHourStyle.color).toBe(lightText);
  });

  it("preserves daytime sky card styling when isEmbedded is false (Step 1)", () => {
    useThemeStore.setState({ isDarkMode: false });

    let testRenderer: renderer.ReactTestRenderer;
    act(() => {
      testRenderer = renderer.create(
        <ThemeProvider>
          <InteractiveTimeCard
            time="07:00 AM"
            onChange={jest.fn()}
            isSleepStep={false}
            isEmbedded={false}
          />
        </ThemeProvider>
      );
    });

    const root = testRenderer!.root;
    const textNodes = root.findAllByType("Text" as any);
    const hourDigitNode = textNodes.find((t) => t.props.children === "07");
    expect(hourDigitNode).toBeDefined();

    const flattenedHourStyle = Array.isArray(hourDigitNode!.props.style)
      ? Object.assign({}, ...hourDigitNode!.props.style)
      : hourDigitNode!.props.style;

    expect(flattenedHourStyle.color).toBe("#0F172A");
  });

  it("preserves nighttime sky card styling when isSleepStep is true (Step 2)", () => {
    let testRenderer: renderer.ReactTestRenderer;
    act(() => {
      testRenderer = renderer.create(
        <ThemeProvider>
          <InteractiveTimeCard
            time="10:30 PM"
            onChange={jest.fn()}
            isSleepStep={true}
            isEmbedded={false}
          />
        </ThemeProvider>
      );
    });

    const root = testRenderer!.root;
    const textNodes = root.findAllByType("Text" as any);
    const hourDigitNode = textNodes.find((t) => t.props.children === "10");
    expect(hourDigitNode).toBeDefined();

    const flattenedHourStyle = Array.isArray(hourDigitNode!.props.style)
      ? Object.assign({}, ...hourDigitNode!.props.style)
      : hourDigitNode!.props.style;

    expect(flattenedHourStyle.color).toBe("#FFFFFF");
  });
});
