/* eslint-disable @typescript-eslint/no-require-imports, import/first */
import React from "react";
import renderer, { act } from "react-test-renderer";

jest.mock("@react-native-async-storage/async-storage", () =>
    require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);

jest.mock("lucide-react-native", () => ({}));
jest.mock("react-native-worklets", () => ({}));
jest.mock("react-native-reanimated", () => {
    const { View, Text } = require("react-native");
    return {
        __esModule: true,
        default: { View, Text, createAnimatedComponent: (component: any) => component },
        View,
        Text,
        createAnimatedComponent: (component: any) => component,
        useSharedValue: (initial: any) => ({ value: initial }),
        useAnimatedStyle: () => ({}),
        useReducedMotion: () => false,
    };
});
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
    ImpactFeedbackStyle: {
        Light: "light",
        Medium: "medium",
        Heavy: "heavy",
    },
}));

import { ThemeProvider } from "../context/ThemeContext";
import { useThemeStore } from "../stores/themeStore";
import { PokemonWelcome } from "../components/setup/PokemonWelcome";

describe("PokemonWelcome Screen", () => {
    beforeEach(() => {
        act(() => {
            useThemeStore.setState({ isLoaded: true, isDarkMode: false });
        });
    });

    afterEach(() => {
        act(() => {
            useThemeStore.setState({ isLoaded: true, isDarkMode: false });
        });
    });

    it("renders headline, static Pokémon mascots, and action buttons", () => {
        const onStart = jest.fn();
        const onSkip = jest.fn();

        let testRenderer: renderer.ReactTestRenderer;
        act(() => {
            testRenderer = renderer.create(
                <ThemeProvider>
                    <PokemonWelcome onStart={onStart} onSkip={onSkip} />
                </ThemeProvider>
            );
        });

        // 6 Pokémon mascot accessibility labels
        expect(testRenderer!.root.findByProps({ accessibilityLabel: "Pikachu mascot bubble" })).toBeTruthy();
        expect(testRenderer!.root.findByProps({ accessibilityLabel: "Charizard mascot bubble" })).toBeTruthy();
        expect(testRenderer!.root.findByProps({ accessibilityLabel: "Bulbasaur mascot bubble" })).toBeTruthy();
        expect(testRenderer!.root.findByProps({ accessibilityLabel: "Squirtle mascot bubble" })).toBeTruthy();
        expect(testRenderer!.root.findByProps({ accessibilityLabel: "Snorlax mascot bubble" })).toBeTruthy();
        expect(testRenderer!.root.findByProps({ accessibilityLabel: "Gengar mascot bubble" })).toBeTruthy();

        // Action button check
        const startBtn = testRenderer!.root.findByProps({ accessibilityLabel: "Get Started" });
        expect(startBtn).toBeTruthy();
        act(() => {
            startBtn.props.onPress();
        });
        expect(onStart).toHaveBeenCalledTimes(1);

        // Skip button check
        const skipBtn = testRenderer!.root.findByProps({ accessibilityLabel: "Skip welcome" });
        expect(skipBtn).toBeTruthy();
        act(() => {
            skipBtn.props.onPress();
        });
        expect(onSkip).toHaveBeenCalledTimes(1);
    });

    it("adapts background and bubble surface colors in dark mode (UIUX-02)", () => {
        act(() => {
            useThemeStore.setState({ isLoaded: true, isDarkMode: true });
        });

        let testRenderer: renderer.ReactTestRenderer;
        act(() => {
            testRenderer = renderer.create(
                <ThemeProvider>
                    <PokemonWelcome onStart={jest.fn()} onSkip={jest.fn()} />
                </ThemeProvider>
            );
        });

        const pikachuBubble = testRenderer!.root.findByProps({
            accessibilityLabel: "Pikachu mascot bubble",
        });
        expect(pikachuBubble.props.style).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    shadowColor: "#000000",
                }),
            ])
        );
    });

    it("falls back to sprite then offline badge if remote images fail to load (TECH-03)", () => {
        let testRenderer: renderer.ReactTestRenderer;
        act(() => {
            testRenderer = renderer.create(
                <ThemeProvider>
                    <PokemonWelcome onStart={jest.fn()} onSkip={jest.fn()} />
                </ThemeProvider>
            );
        });

        const pikachuBubble = testRenderer!.root.findByProps({
            accessibilityLabel: "Pikachu mascot bubble",
        });

        const image = pikachuBubble.findByType("Image" as any);
        expect(image.props.source.uri).toContain("official-artwork/25.png");

        // Simulate artwork network error -> switches to sprite
        act(() => {
            image.props.onError();
        });

        const spriteImage = pikachuBubble.findByType("Image" as any);
        expect(spriteImage.props.source.uri).toContain("sprites/pokemon/25.png");

        // Simulate sprite network error (offline) -> switches to fallback badge
        act(() => {
            spriteImage.props.onError();
        });

        expect(
            testRenderer!.root.findByProps({
                accessibilityLabel: "Pikachu fallback badge",
            })
        ).toBeTruthy();
    });
});
