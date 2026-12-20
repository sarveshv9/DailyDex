/* eslint-disable @typescript-eslint/no-require-imports, import/first */
import React from "react";
import renderer, { act } from "react-test-renderer";

jest.mock("@react-native-async-storage/async-storage", () =>
    require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);

jest.mock("@expo/vector-icons", () => {
    const { View } = require("react-native");
    return {
        Ionicons: (props: any) => <View {...props} testID={props.name} />,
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

jest.mock("react-native-gesture-handler", () => {
    const { View } = require("react-native");
    const createGestureChain = () => {
        const chain: any = {};
        chain.activeOffsetY = () => chain;
        chain.onUpdate = () => chain;
        chain.onEnd = () => chain;
        return chain;
    };
    return {
        GestureHandlerRootView: View,
        GestureDetector: ({ children }: any) => children,
        Gesture: { Pan: createGestureChain },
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
        useSharedValue: (init: any) => ({ value: init }),
        useAnimatedStyle: () => ({}),
        useReducedMotion: () => false,
        withTiming: (val: any) => val,
        withSpring: (val: any) => val,
        runOnJS: (fn: any) => fn,
        Easing: {
            out: () => () => {},
            in: () => () => {},
            bezier: () => () => {},
            quad: () => {},
        },
    };
});

jest.mock("react-native-safe-area-context", () => ({
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
    SafeAreaProvider: ({ children }: any) => children,
}));

jest.mock("expo-notifications", () => ({
    setNotificationHandler: jest.fn(),
    setNotificationChannelAsync: jest.fn(),
    AndroidImportance: { MAX: 5 },
}));

import { ThemeProvider } from "../context/ThemeContext";
import { useThemeStore } from "../stores/themeStore";
import { CustomHabitSheet } from "../components/setup/stepPick/CustomHabitSheet";

describe("CustomHabitSheet", () => {
    beforeEach(() => {
        act(() => {
            useThemeStore.setState({ isLoaded: true, isDarkMode: false });
        });
    });

    it("does not render inner content when visible is false", () => {
        let tree: renderer.ReactTestRenderer;
        act(() => {
            tree = renderer.create(
                <ThemeProvider>
                    <CustomHabitSheet
                        visible={false}
                        initialCategory="morning"
                        existingTemplates={[]}
                        onClose={jest.fn()}
                        onSaveNew={jest.fn()}
                        onSelectExisting={jest.fn()}
                    />
                </ThemeProvider>
            );
        });

        // The sheet card with drag handle is only inside CustomHabitContent
        const textInputs = tree!.root.findAllByType("TextInput" as any);
        expect(textInputs.length).toBe(0);
    });

    it("renders form content and saves new habit when visible is true", () => {
        const onSaveNew = jest.fn();
        const onClose = jest.fn();
        let tree: renderer.ReactTestRenderer;

        act(() => {
            tree = renderer.create(
                <ThemeProvider>
                    <CustomHabitSheet
                        visible={true}
                        initialCategory="morning"
                        initialName="Stretching"
                        existingTemplates={[]}
                        onClose={onClose}
                        onSaveNew={onSaveNew}
                        onSelectExisting={jest.fn()}
                    />
                </ThemeProvider>
            );
        });

        const textInput = tree!.root.findByType("TextInput" as any);
        expect(textInput.props.value).toBe("Stretching");

        // Find save button (accessibilityLabel="Add Habit")
        const saveBtn = tree!.root.find(
            (node) => node.props.accessibilityLabel === "Add Habit"
        );
        act(() => {
            saveBtn.props.onPress();
        });

        expect(onSaveNew).toHaveBeenCalledWith(
            expect.objectContaining({
                task: "Stretching",
                category: "morning",
            })
        );
        expect(onClose).toHaveBeenCalled();
    });

    it("resets form state when closed and reopened without render-phase state mutations", () => {
        let tree: renderer.ReactTestRenderer;
        act(() => {
            tree = renderer.create(
                <ThemeProvider>
                    <CustomHabitSheet
                        visible={true}
                        initialCategory="morning"
                        initialName="Draft Habit"
                        existingTemplates={[]}
                        onClose={jest.fn()}
                        onSaveNew={jest.fn()}
                        onSelectExisting={jest.fn()}
                    />
                </ThemeProvider>
            );
        });

        let textInput = tree!.root.findByType("TextInput" as any);
        expect(textInput.props.value).toBe("Draft Habit");

        // Close modal
        act(() => {
            tree.update(
                <ThemeProvider>
                    <CustomHabitSheet
                        visible={false}
                        initialCategory="morning"
                        initialName="Draft Habit"
                        existingTemplates={[]}
                        onClose={jest.fn()}
                        onSaveNew={jest.fn()}
                        onSelectExisting={jest.fn()}
                    />
                </ThemeProvider>
            );
        });

        expect(tree!.root.findAllByType("TextInput" as any).length).toBe(0);

        // Reopen modal with new initial values
        act(() => {
            tree.update(
                <ThemeProvider>
                    <CustomHabitSheet
                        visible={true}
                        initialCategory="evening"
                        initialName="Night Walk"
                        existingTemplates={[]}
                        onClose={jest.fn()}
                        onSaveNew={jest.fn()}
                        onSelectExisting={jest.fn()}
                    />
                </ThemeProvider>
            );
        });

        textInput = tree!.root.findByType("TextInput" as any);
        expect(textInput.props.value).toBe("Night Walk");
    });
});
