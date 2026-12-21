jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);

import { useSetupStore } from "../stores/setupStore";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ROUTINE_STORAGE_KEY, SETUP_STORAGE_KEY } from "../constants/storageKeys";

describe("SetupStore Draft & Setup Completion", () => {
  beforeEach(() => {
    useSetupStore.getState().resetDraft();
  });

  it("initializes with default empty draft and customActivities", () => {
    const state = useSetupStore.getState();
    expect(state.draft.dayProfile.default.wake).toBe(420);
    expect(state.draft.dayProfile.default.sleep).toBe(1380);
    expect(state.draft.activities).toEqual([]);
    expect(state.customActivities).toEqual([]);
  });

  it("updates draft via setDraft", () => {
    useSetupStore.getState().setDraft((prev) => ({
      ...prev,
      dayProfile: {
        ...prev.dayProfile,
        default: {
          wake: 360,
          sleep: 1380,
        },
      },
    }));

    const state = useSetupStore.getState();
    expect(state.draft.dayProfile.default.wake).toBe(360);
    expect(state.draft.dayProfile.default.sleep).toBe(1380);
  });

  it("adds custom activities to customActivities", () => {
    useSetupStore.getState().addCustomActivity({
      task: "Guitar practice",
      description: "Scales and chords",
      imageKey: "star",
      defaultTime: "05:00 PM",
      category: "creative",
      minutes: 30,
    });

    const state = useSetupStore.getState();
    expect(state.customActivities).toHaveLength(1);
    expect(state.customActivities[0].task).toBe("Guitar practice");
  });

  it("resets draft state completely when resetDraft is called", () => {
    useSetupStore.getState().setDraft((prev) => ({
      ...prev,
      dayProfile: {
        ...prev.dayProfile,
        default: {
          wake: 480,
          sleep: 1380,
        },
      },
    }));
    useSetupStore.getState().addCustomActivity({
      task: "Guitar practice",
      description: "Scales and chords",
      imageKey: "star",
      defaultTime: "05:00 PM",
      category: "creative",
      minutes: 30,
    });

    useSetupStore.getState().resetDraft();

    const state = useSetupStore.getState();
    expect(state.draft.dayProfile.default.wake).toBe(420);
    expect(state.draft.dayProfile.default.sleep).toBe(1380);
    expect(state.customActivities).toEqual([]);
  });

  describe("checkSetup single source of truth", () => {
    beforeEach(async () => {
      await AsyncStorage.clear();
      useSetupStore.setState({ isSetupComplete: null });
    });

    it("returns false and sets isSetupComplete(false) when both setup flag and routines are empty", async () => {
      const isComplete = await useSetupStore.getState().checkSetup();
      expect(isComplete).toBe(false);
      expect(useSetupStore.getState().isSetupComplete).toBe(false);
    });

    it("returns true when SETUP_STORAGE_KEY is 'true'", async () => {
      await AsyncStorage.setItem(SETUP_STORAGE_KEY, "true");
      const isComplete = await useSetupStore.getState().checkSetup();
      expect(isComplete).toBe(true);
      expect(useSetupStore.getState().isSetupComplete).toBe(true);
    });

    it("returns true when ROUTINE_STORAGE_KEY has valid routines even if SETUP_STORAGE_KEY is missing", async () => {
      await AsyncStorage.setItem(
        ROUTINE_STORAGE_KEY,
        JSON.stringify([{ id: "1", task: "Wake Up", time: "07:00 AM" }])
      );
      const isComplete = await useSetupStore.getState().checkSetup();
      expect(isComplete).toBe(true);
      expect(useSetupStore.getState().isSetupComplete).toBe(true);
    });
  });
});
