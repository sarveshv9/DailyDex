import React from "react";
import { View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { render, act } from "@testing-library/react-native";
import RootLayout from "../app/_layout";
import {
  useSettingsStore,
  DEFAULT_SETTINGS,
  _resetUserChangedSettings,
  useHapticsEnabled,
  useMusicPreference,
  useTaskReminders,
} from "../stores/settingsStore";
import { useThemeStore } from "../stores/themeStore";
import {
  SETTINGS_STORAGE_KEY,
  THEME_STORAGE_KEY,
  DARK_MODE_STORAGE_KEY,
  AUTO_THEME_STORAGE_KEY,
  STORAGE_KEYS,
  SETUP_STORAGE_KEY,
} from "../constants/storageKeys";

jest.mock("lucide-react-native", () => ({}));

jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock")
);

jest.mock("../utils/notifications", () => ({
  cancelAllRoutineNotifications: jest.fn(),
  scheduleRoutineNotifications: jest.fn(),
  requestNotificationPermissions: jest.fn(),
}));

jest.mock("expo-splash-screen", () => ({
  preventAutoHideAsync: jest.fn().mockResolvedValue(true),
  hideAsync: jest.fn().mockResolvedValue(true),
}));

jest.mock("expo-font", () => ({
  useFonts: () => [true, null],
}));

jest.mock("expo-router", () => {
  const mockReact = jest.requireActual("react");
  const mockRN = jest.requireActual("react-native");
  const Stack: any = ({ children }: any) =>
    mockReact.createElement(mockRN.View, { testID: "root-layout-stack" }, children);
  const StackScreen = () => null;
  StackScreen.displayName = "StackScreen";
  Stack.Screen = StackScreen;
  return {
    Stack,
    useRouter: () => ({
      push: jest.fn(),
      replace: jest.fn(),
      back: jest.fn(),
      setParams: jest.fn(),
    }),
    useSegments: () => ["(tabs)"],
  };
});

jest.mock("expo-status-bar", () => ({
  StatusBar: () => null,
}));

jest.mock("expo-blur", () => ({
  BlurView: "BlurView",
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
    interpolate: (val: number) => val,
    interpolateColor: (_val: number, _input: number[], output: string[]) => output[0],
    runOnJS: (fn: any) => fn,
    Easing: {
      out: () => () => {},
      in: () => () => {},
      bezier: () => () => {},
      quad: () => {},
    },
  };
});

jest.mock("expo-audio", () => ({
  createAudioPlayer: () => ({
    play: jest.fn(),
    pause: jest.fn(),
    remove: jest.fn(),
    seekTo: jest.fn(),
  }),
  setAudioModeAsync: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("react-native-safe-area-context", () => {
  const actual = jest.requireActual("react-native-safe-area-context/jest/mock").default;
  const mockReact = jest.requireActual("react");
  const mockRN = jest.requireActual("react-native");
  return {
    ...actual,
    SafeAreaProvider: ({ children }: any) =>
      mockReact.createElement(mockRN.View, null, children),
    SafeAreaView: ({ children, style }: any) =>
      mockReact.createElement(mockRN.View, { style }, children),
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

describe("Store Hydration from Legacy Storage Shapes", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
    _resetUserChangedSettings();
    useSettingsStore.setState({ settings: DEFAULT_SETTINGS, isLoading: true });
    useThemeStore.setState({
      themeName: "default",
      isDarkMode: true,
      isAutoTheme: false,
      isLoaded: false,
      customThemes: {},
    });
  });

  describe("SettingsStore Hydration", () => {
    it("hydrates successfully from real old-format persisted payload under @zen_user_settings_v2 and verifies via selectors", async () => {
      expect(SETTINGS_STORAGE_KEY).toBe("@zen_user_settings_v2");

      const realOldPayload = {
        notifications: {
          taskReminders: false,
        },
        hapticsEnabled: false,
        musicPreference: 2,
      };

      await AsyncStorage.setItem(
        "@zen_user_settings_v2",
        JSON.stringify(realOldPayload)
      );

      await useSettingsStore.getState().loadSettings();

      const state = useSettingsStore.getState();
      expect(state.isLoading).toBe(false);
      expect(state.settings.hapticsEnabled).toBe(false);
      expect(state.settings.musicPreference).toBe(2);
      expect(state.settings.notifications.taskReminders).toBe(false);

      const captured: { haptics?: boolean; music?: number; reminders?: boolean } = {};

      const Consumer = () => {
        captured.haptics = useHapticsEnabled();
        captured.music = useMusicPreference();
        captured.reminders = useTaskReminders();
        return <View />;
      };

      await act(async () => {
        render(<Consumer />);
      });

      expect(captured.haptics).toBe(false);
      expect(captured.music).toBe(2);
      expect(captured.reminders).toBe(false);
    });

    it("falls back to DEFAULT_SETTINGS when storage is empty", async () => {
      await useSettingsStore.getState().loadSettings();

      const state = useSettingsStore.getState();
      expect(state.isLoading).toBe(false);
      expect(state.settings).toEqual(DEFAULT_SETTINGS);
    });

    it("forces hydration to reject and asserts real RootLayout renders content without a blank screen", async () => {
      await AsyncStorage.setItem(SETUP_STORAGE_KEY, "true");
      const originalLoadTheme = useThemeStore.getState().loadTheme;
      const originalLoadSettings = useSettingsStore.getState().loadSettings;
      useThemeStore.setState({
        loadTheme: jest.fn().mockRejectedValue(new Error("AsyncStorage read error")),
      });
      useSettingsStore.setState({
        loadSettings: jest.fn().mockRejectedValue(new Error("Storage disk error")),
      });
      const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});

      try {
        let screenResult: any;
        await act(async () => {
          screenResult = await render(<RootLayout />);
        });

        const stack = await screenResult.findByTestId("root-layout-stack");
        expect(stack).toBeTruthy();

        expect(warnSpy).toHaveBeenCalledWith(
          "Hydration failed, using fallback theme/settings:",
          expect.any(Error)
        );
      } finally {
        useThemeStore.setState({ loadTheme: originalLoadTheme });
        useSettingsStore.setState({ loadSettings: originalLoadSettings });
        warnSpy.mockRestore();
      }
    });

    it("guarantees that a delayed hydration cannot overwrite in-flight user changes and preserves untouched saved keys", async () => {
      const savedDiskPayload = {
        notifications: { taskReminders: false },
        hapticsEnabled: false,
        musicPreference: 3,
      };

      let resolveDiskRead!: (val: string | null) => void;
      const delayedDiskPromise = new Promise<string | null>((resolve) => {
        resolveDiskRead = resolve;
      });

      jest.spyOn(AsyncStorage, "getItem").mockImplementationOnce(() => delayedDiskPromise);

      const loadPromise = useSettingsStore.getState().loadSettings();

      await useSettingsStore.getState().setHapticsEnabled(true);

      resolveDiskRead(JSON.stringify(savedDiskPayload));
      await loadPromise;

      const state = useSettingsStore.getState();
      expect(state.settings.hapticsEnabled).toBe(true);
      expect(state.settings.musicPreference).toBe(3);
      expect(state.settings.notifications.taskReminders).toBe(false);
    });

    it("deep-merges the nested notifications object preserving defaults for untouched keys and user changes for modified keys", async () => {
      const partialDiskPayload = {
        notifications: {},
        hapticsEnabled: true,
        musicPreference: 1,
      };

      let resolveDiskRead!: (val: string | null) => void;
      const delayedDiskPromise = new Promise<string | null>((resolve) => {
        resolveDiskRead = resolve;
      });

      jest.spyOn(AsyncStorage, "getItem").mockImplementationOnce(() => delayedDiskPromise);

      const loadPromise = useSettingsStore.getState().loadSettings();

      await useSettingsStore.getState().toggleNotification("taskReminders");

      resolveDiskRead(JSON.stringify(partialDiskPayload));
      await loadPromise;

      const state = useSettingsStore.getState();
      expect(state.isLoading).toBe(false);
      expect(state.settings.notifications.taskReminders).toBe(false);
    });

    it("falls back to defaults and sets isLoading: false when storage contains corrupted JSON", async () => {
      const errSpy = jest.spyOn(console, "error").mockImplementation(() => {});
      await AsyncStorage.setItem(SETTINGS_STORAGE_KEY, "INVALID_CORRUPTED_JSON_{{[}");

      await useSettingsStore.getState().loadSettings();

      const state = useSettingsStore.getState();
      expect(state.isLoading).toBe(false);
      expect(state.settings).toEqual(DEFAULT_SETTINGS);
      expect(errSpy).toHaveBeenCalledWith(
        "Corrupted settings JSON in storage, resetting to defaults",
        expect.any(SyntaxError)
      );
      errSpy.mockRestore();
    });

    it("clears userChangedSettings on hydrate completion so a second hydrate after a restore loads new disk values cleanly", async () => {
      let resolveFirstDiskRead!: (val: string | null) => void;
      const firstDiskPromise = new Promise<string | null>((resolve) => {
        resolveFirstDiskRead = resolve;
      });
      jest.spyOn(AsyncStorage, "getItem").mockImplementationOnce(() => firstDiskPromise);

      const firstLoad = useSettingsStore.getState().loadSettings();
      await useSettingsStore.getState().setHapticsEnabled(false);
      resolveFirstDiskRead(JSON.stringify({ hapticsEnabled: true, musicPreference: 1 }));
      await firstLoad;

      expect(useSettingsStore.getState().settings.hapticsEnabled).toBe(false);

      const restoredPayload = {
        notifications: { taskReminders: false },
        hapticsEnabled: true, // Should be true now from restore
        musicPreference: 5,
      };
      await AsyncStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(restoredPayload));

      await useSettingsStore.getState().loadSettings();

      const finalState = useSettingsStore.getState();
      expect(finalState.isLoading).toBe(false);
      expect(finalState.settings.hapticsEnabled).toBe(true);
      expect(finalState.settings.musicPreference).toBe(5);
      expect(finalState.settings.notifications.taskReminders).toBe(false);
    });
  });

  describe("ThemeStore Hydration & Zero Theme Flash Guard", () => {
    it("hydrates successfully from legacy 'light-' prefixed theme strings", async () => {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, "light-gengar");
      await AsyncStorage.setItem(DARK_MODE_STORAGE_KEY, "false");
      await AsyncStorage.setItem(AUTO_THEME_STORAGE_KEY, "true");

      await useThemeStore.getState().loadTheme();

      const state = useThemeStore.getState();
      expect(state.isLoaded).toBe(true);
      expect(state.themeName).toBe("gengar");
      expect(state.isDarkMode).toBe(false);
      expect(state.isAutoTheme).toBe(true);
    });

    it("migrates legacy single custom theme into customThemes dictionary", async () => {
      const legacyCustom = {
        pokemonId: "25",
        primaryColor: "#FFCC00",
        name: "Pikachu Special",
      };

      await AsyncStorage.setItem(
        STORAGE_KEYS.LEGACY_CUSTOM_THEME,
        JSON.stringify(legacyCustom)
      );

      await useThemeStore.getState().loadTheme();

      const state = useThemeStore.getState();
      expect(state.isLoaded).toBe(true);
      expect(state.customThemes["25"]).toBeDefined();
      expect(state.customThemes["25"].name).toBe("Pikachu Special");
      expect(state.customThemes["25"].primaryColor).toBe("#FFCC00");
    });

    it("holds isLoaded as true after hydration completes to prevent splash flash", async () => {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, "charizard");
      await AsyncStorage.setItem(DARK_MODE_STORAGE_KEY, "true");

      await useThemeStore.getState().loadTheme();

      const state = useThemeStore.getState();
      expect(state.isLoaded).toBe(true);
      expect(state.themeName).toBe("charizard");
      expect(state.isDarkMode).toBe(true);
    });

    it("hydrates from legacy storage with full color palettes, recomputes theme fresh, and normalizes custom themes", async () => {
      const legacyStoredTheme = {
        staleMarker: "DO_NOT_RESTORE_RAW_THEME",
        colors: {
          primary: "#123456",
          card: "#999999",
          white: "#000000",
        },
      };
      await AsyncStorage.setItem(
        "@zen_theme_object_legacy",
        JSON.stringify(legacyStoredTheme)
      );

      const legacyCustomThemesPayload = {
        "custom-99": {
          id: "custom-99",
          pokemonId: "99",
          name: "Kingler Splash",
          primaryColor: "#FF5722",
          colors: {
            primary: "#FF5722",
            card: "#333333",
            background: "#111111",
            text: "#FFFFFF",
          },
        },
      };
      await AsyncStorage.setItem(
        STORAGE_KEYS.CUSTOM_THEMES,
        JSON.stringify(legacyCustomThemesPayload)
      );
      await AsyncStorage.setItem(THEME_STORAGE_KEY, "custom_custom-99");
      await AsyncStorage.setItem(DARK_MODE_STORAGE_KEY, "true");

      await useThemeStore.getState().loadTheme();

      const state = useThemeStore.getState();
      expect(state.isLoaded).toBe(true);

      const { createTheme } = require("../constants/themeGenerator");
      const expectedDark = createTheme("#FF5722", "dark");
      expect((state.theme as any).staleMarker).toBeUndefined();
      expect(state.theme.colors.background).toBe(expectedDark.colors.background);
      expect(state.theme.colors.surface).toBe(expectedDark.colors.surface);
      expect(state.theme.colors.primary).toBeDefined();

      const customTheme = state.customThemes["custom-99"];
      expect(customTheme).toBeDefined();
      expect(customTheme.id).toBe("custom-99");
      expect(customTheme.pokemonId).toBe("99");
      expect(customTheme.accentHex).toBe("#FF5722");
      expect(customTheme.name).toBe("Kingler Splash");

      await act(async () => {
        await useThemeStore.getState().setIsDarkMode(false);
      });

      const updatedState = useThemeStore.getState();
      const expectedLight = createTheme("#FF5722", "light");
      expect(updatedState.isDarkMode).toBe(false);
      expect(updatedState.theme.colors.background).toBe(expectedLight.colors.background);
      expect(updatedState.theme.colors.surface).toBe(expectedLight.colors.surface);
      expect(updatedState.theme.colors.primarySoft).toBeDefined();
      expect(updatedState.theme.colors.onPrimary).toBeDefined();
    });

    it("proves extensibility with near-white, near-black, mid-saturation accents and pure white custom theme", () => {
      const { createTheme } = require("../constants/themeGenerator");
      const { contrastRatio } = require("../utils/color");

      const testAccents = [
        { name: "near-white", hex: "#F8F9FA" },
        { name: "near-black", hex: "#111111" },
        { name: "mid-saturation", hex: "#4A90E2" },
        { name: "pure-white", hex: "#FFFFFF" },
      ];

      for (const { hex } of testAccents) {
        for (const mode of ["light", "dark"] as const) {
          const generated = createTheme(hex, mode);

          const fillRatio = contrastRatio(generated.colors.primary, generated.colors.background);
          const minFill = mode === "dark" ? 2.95 : 1.95;
          expect(fillRatio).toBeGreaterThanOrEqual(minFill);

          const onPrimaryRatio = contrastRatio(generated.colors.onPrimary, generated.colors.primary);
          expect(onPrimaryRatio).toBeGreaterThanOrEqual(4.45);

          const textRatio = contrastRatio(generated.colors.primaryText, generated.colors.surface);
          expect(textRatio).toBeGreaterThanOrEqual(4.45);
        }
      }
    });
  });
});
