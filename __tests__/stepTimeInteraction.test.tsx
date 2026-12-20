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
    MaterialCommunityIcons: (props: any) => <View {...props} testID={props.name} />,
    FontAwesome5: (props: any) => <View {...props} testID={props.name} />,
  };
});

jest.mock("react-native-worklets", () => ({}));
jest.mock("react-native-reanimated", () => {
  const { View, Text } = require("react-native");
  const ReanimatedMock = {
    View,
    Text,
    createAnimatedComponent: (c: any) => c,
  };
  return {
    __esModule: true,
    default: ReanimatedMock,
    View,
    Text,
    createAnimatedComponent: (c: any) => c,
    useSharedValue: (init: any) => ({ value: init }),
    useAnimatedStyle: () => ({}),
    useAnimatedProps: () => ({}),
    useReducedMotion: () => false,
    withTiming: (toVal: any, _config?: any, cb?: (fin: boolean) => void) => {
      if (cb) setTimeout(() => cb(true), 0);
      return toVal;
    },
    withSpring: (toVal: any) => toVal,
    withRepeat: (anim: any) => anim,
    withSequence: (...anims: any[]) => anims[0],
    withDelay: (_delayMs: any, anim: any) => anim,
    Easing: {
      linear: () => {},
      ease: () => {},
      bezier: () => () => {},
      inOut: (fn?: any) => fn,
      out: (fn?: any) => fn,
      in: (fn?: any) => fn,
      quad: () => {},
      cubic: () => {},
      sin: () => {},
    },
    interpolate: () => 0,
    interpolateColor: () => "transparent",
    runOnJS: (fn: any) => fn,
    runOnUI: (fn: any) => fn,
  };
});

jest.mock("../utils/haptics", () => ({
  selectionAsync: jest.fn(),
  impactAsync: jest.fn().mockResolvedValue(undefined),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: {
    Light: "light",
    Medium: "medium",
    Heavy: "heavy",
  },
  NotificationFeedbackType: {
    Success: "success",
    Warning: "warning",
    Error: "error",
  },
}));

import { useThemeStore } from "../stores/themeStore";
import { ThemeProvider } from "../context/ThemeContext";
jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  AndroidImportance: { MAX: 5 },
}));

import { StepTime } from "../components/SetupTimeSteps";

describe("StepTime Navigation Buttons", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    useThemeStore.setState({ isLoaded: true });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("fires onNext and onBack on Step 2 (mode=night) without being blocked by busy state", () => {
    const onNext = jest.fn();
    const onBack = jest.fn();
    const onUpdateWake = jest.fn();
    const onUpdateSleep = jest.fn();
    const onSkip = jest.fn();
    const skyProgress = { value: 0 };

    let testRenderer: renderer.ReactTestRenderer;
    act(() => {
      testRenderer = renderer.create(
        <ThemeProvider>
          <StepTime
            mode="day"
            wakeTime="07:00 AM"
            sleepTime="10:30 PM"
            onUpdateWake={onUpdateWake}
            onUpdateSleep={onUpdateSleep}
            onNext={onNext}
            onBack={onBack}
            onSkip={onSkip}
            skyProgress={skyProgress as any}
          />
        </ThemeProvider>
      );
    });

    // Re-render into step 2 (mode="night")
    act(() => {
      testRenderer.update(
        <ThemeProvider>
          <StepTime
            mode="night"
            wakeTime="07:00 AM"
            sleepTime="10:30 PM"
            onUpdateWake={onUpdateWake}
            onUpdateSleep={onUpdateSleep}
            onNext={onNext}
            onBack={onBack}
            onSkip={onSkip}
            skyProgress={skyProgress as any}
          />
        </ThemeProvider>
      );
    });

    // Fast-forward animation timers (safety timeout & completion callbacks)
    act(() => {
      jest.advanceTimersByTime(3000);
    });

    const root = testRenderer!.root;
    const pressableNodes = root.findAll((node) => typeof node.props.onPress === "function");

    const backBtn = pressableNodes.find((node) => {
      const textNodes = node.findAllByType("Text" as any);
      return textNodes.some((t) => typeof t.props.children === "string" && t.props.children.includes("Back"));
    });

    const nextBtn = pressableNodes.find((node) => {
      const textNodes = node.findAllByType("Text" as any);
      return textNodes.some((t) => typeof t.props.children === "string" && t.props.children.includes("Next Step"));
    });

    expect(nextBtn).toBeDefined();
    expect(backBtn).toBeDefined();

    // Verify Next button works on Step 2
    act(() => {
      nextBtn!.props.onPress();
    });
    expect(onNext).toHaveBeenCalledTimes(1);

    // Verify Back button works on Step 2
    act(() => {
      backBtn!.props.onPress();
    });
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("allows immediate back navigation without waiting for transition timer (FLOW-02)", () => {
    const onNext = jest.fn();
    const onBack = jest.fn();
    const skyProgress = { value: 0 };

    let testRenderer: renderer.ReactTestRenderer;
    act(() => {
      testRenderer = renderer.create(
        <ThemeProvider>
          <StepTime
            mode="day"
            wakeTime="07:00 AM"
            sleepTime="10:30 PM"
            onUpdateWake={jest.fn()}
            onUpdateSleep={jest.fn()}
            onNext={onNext}
            onBack={onBack}
            onSkip={jest.fn()}
            skyProgress={skyProgress as any}
          />
        </ThemeProvider>
      );
    });

    // Re-render into step 2 (mode="night")
    act(() => {
      testRenderer.update(
        <ThemeProvider>
          <StepTime
            mode="night"
            wakeTime="07:00 AM"
            sleepTime="10:30 PM"
            onUpdateWake={jest.fn()}
            onUpdateSleep={jest.fn()}
            onNext={onNext}
            onBack={onBack}
            onSkip={jest.fn()}
            skyProgress={skyProgress as any}
          />
        </ThemeProvider>
      );
    });

    // Back button must respond immediately without needing jest.advanceTimersByTime(3000)
    const root = testRenderer!.root;
    const pressableNodes = root.findAll((node) => typeof node.props.onPress === "function");
    const backBtn = pressableNodes.find((node) => {
      const textNodes = node.findAllByType("Text" as any);
      return textNodes.some((t) => typeof t.props.children === "string" && t.props.children.includes("Back"));
    });

    expect(backBtn).toBeDefined();
    act(() => {
      backBtn!.props.onPress();
    });
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("renders next and back buttons with unified pill geometry (52px minHeight, 999px border radius)", () => {
    let testRenderer: renderer.ReactTestRenderer;
    act(() => {
      testRenderer = renderer.create(
        <ThemeProvider>
          <StepTime
            mode="day"
            wakeTime="07:00 AM"
            sleepTime="10:30 PM"
            onUpdateWake={jest.fn()}
            onUpdateSleep={jest.fn()}
            onNext={jest.fn()}
            onBack={jest.fn()}
            onSkip={jest.fn()}
            skyProgress={{ value: 0 } as any}
          />
        </ThemeProvider>
      );
    });

    const root = testRenderer!.root;
    const pressableNodes = root.findAll((node) => typeof node.props.onPress === "function");
    const nextBtn = pressableNodes.find((node) => {
      const textNodes = node.findAllByType("Text" as any);
      return textNodes.some((t) => typeof t.props.children === "string" && t.props.children.includes("Next Step"));
    });
    const backBtn = pressableNodes.find((node) => {
      const textNodes = node.findAllByType("Text" as any);
      return textNodes.some((t) => typeof t.props.children === "string" && t.props.children.includes("Back"));
    });

    const flatNextStyle = Object.assign({}, ...[nextBtn?.props.style].flat().filter(Boolean));
    const flatBackStyle = Object.assign({}, ...[backBtn?.props.style].flat().filter(Boolean));

    expect(flatNextStyle.minHeight).toBe(52);
    expect(flatNextStyle.borderRadius).toBe(999);
    expect(flatBackStyle.minHeight).toBe(52);
    expect(flatBackStyle.borderRadius).toBe(999);
  });

  it("switches active layer interactivity and accessibility cleanly across Day -> Night -> Day", () => {
    const onUpdateWake = jest.fn();
    const onUpdateSleep = jest.fn();
    const onNext = jest.fn();
    const onBack = jest.fn();
    const skyProgress = { value: 0 };

    let testRenderer: renderer.ReactTestRenderer;
    act(() => {
      testRenderer = renderer.create(
        <ThemeProvider>
          <StepTime
            mode="day"
            wakeTime="07:00 AM"
            sleepTime="10:30 PM"
            onUpdateWake={onUpdateWake}
            onUpdateSleep={onUpdateSleep}
            onNext={onNext}
            onBack={onBack}
            onSkip={jest.fn()}
            skyProgress={skyProgress as any}
          />
        </ThemeProvider>
      );
    });

    const findLayerForTitle = (titleText: string) => {
      const textNode = testRenderer!.root
        .findAllByType("Text" as any)
        .find((t) => t.props.children === titleText);
      let cur = textNode?.parent ?? null;
      while (cur && cur.props.accessibilityElementsHidden === undefined) {
        cur = cur.parent;
      }
      return cur;
    };

    // Initially in Day mode
    expect(findLayerForTitle("When do you\nwake up?")?.props.pointerEvents).toBe("auto");
    expect(findLayerForTitle("When do you\nwake up?")?.props.accessibilityElementsHidden).toBe(false);
    expect(findLayerForTitle("When do you\nsleep?")?.props.pointerEvents).toBe("none");
    expect(findLayerForTitle("When do you\nsleep?")?.props.accessibilityElementsHidden).toBe(true);

    // Transition to Night mode
    act(() => {
      testRenderer.update(
        <ThemeProvider>
          <StepTime
            mode="night"
            wakeTime="07:00 AM"
            sleepTime="10:30 PM"
            onUpdateWake={onUpdateWake}
            onUpdateSleep={onUpdateSleep}
            onNext={onNext}
            onBack={onBack}
            onSkip={jest.fn()}
            skyProgress={skyProgress as any}
          />
        </ThemeProvider>
      );
    });

    expect(findLayerForTitle("When do you\nwake up?")?.props.pointerEvents).toBe("none");
    expect(findLayerForTitle("When do you\nwake up?")?.props.accessibilityElementsHidden).toBe(true);
    expect(findLayerForTitle("When do you\nsleep?")?.props.pointerEvents).toBe("auto");
    expect(findLayerForTitle("When do you\nsleep?")?.props.accessibilityElementsHidden).toBe(false);

    // Next Step is immediately responsive without waiting on any busy timer
    const pressableNodes = testRenderer!.root.findAll((n) => typeof n.props.onPress === "function");
    const nextBtn = pressableNodes.find((node) =>
      node.findAllByType("Text" as any).some((t) => typeof t.props.children === "string" && t.props.children.includes("Next Step"))
    );
    act(() => {
      nextBtn!.props.onPress();
    });
    expect(onNext).toHaveBeenCalledTimes(1);

    // Select a night preset while in Night mode
    const nightPreset = testRenderer!.root.findByProps({ accessibilityLabel: "Quick select 11:00 PM" });
    act(() => {
      nightPreset.props.onPress();
    });
    expect(onUpdateSleep).toHaveBeenCalledWith("11:00 PM");

    // Transition back to Day mode immediately (simulating mid-transition Back)
    act(() => {
      testRenderer.update(
        <ThemeProvider>
          <StepTime
            mode="day"
            wakeTime="07:00 AM"
            sleepTime="11:00 PM"
            onUpdateWake={onUpdateWake}
            onUpdateSleep={onUpdateSleep}
            onNext={onNext}
            onBack={onBack}
            onSkip={jest.fn()}
            skyProgress={skyProgress as any}
          />
        </ThemeProvider>
      );
    });

    expect(findLayerForTitle("When do you\nwake up?")?.props.pointerEvents).toBe("auto");
    expect(findLayerForTitle("When do you\nsleep?")?.props.pointerEvents).toBe("none");

    const dayPreset = testRenderer!.root.findByProps({ accessibilityLabel: "Quick select 06:30 AM" });
    act(() => {
      dayPreset.props.onPress();
    });
    expect(onUpdateWake).toHaveBeenCalledWith("06:30 AM");
  });
});
