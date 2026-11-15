/* eslint-disable @typescript-eslint/no-require-imports, import/first */
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);

import { useSetupStore } from "../stores/setupStore";
import { OUTCOME_PACKS } from "../components/setup/stepPick/outcomeData";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ROUTINE_STORAGE_KEY, SETUP_STORAGE_KEY } from "../constants/storageKeys";

describe("SetupStore In-Memory Draft & Derived Pack Selections (Phase 2)", () => {
  beforeEach(() => {
    useSetupStore.getState().resetDraft();
  });

  it("initializes with default anchor times and empty selections", () => {
    const state = useSetupStore.getState();
    expect(state.wakeTime).toBe("07:00 AM");
    expect(state.sleepTime).toBe("10:30 PM");
    expect(state.selectedTasks).toEqual([]);
    expect(state.routines).toEqual([]);
    expect(state.customActivities).toEqual([]);
  });

  it("updates wake and sleep times in memory", () => {
    useSetupStore.getState().setWakeTime("06:00 AM");
    useSetupStore.getState().setSleepTime("11:00 PM");

    expect(useSetupStore.getState().wakeTime).toBe("06:00 AM");
    expect(useSetupStore.getState().sleepTime).toBe("11:00 PM");
  });

  it("toggles tasks in and out of selectedTasks", () => {
    useSetupStore.getState().toggleTask("Drink water");
    expect(useSetupStore.getState().selectedTasks).toEqual(["Drink water"]);

    useSetupStore.getState().toggleTask("Drink water");
    expect(useSetupStore.getState().selectedTasks).toEqual([]);
  });

  it("adds custom activities to both customActivities and selectedTasks", () => {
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
    expect(state.selectedTasks).toContain("Guitar practice");
  });

  it("derives pack selections accurately from selectedTasks", () => {
    const selected = ["Drink water", "Breakfast", "Lunch"];
    const selectedLower = new Set(selected.map((s) => s.toLowerCase()));

    const essentialsPack = OUTCOME_PACKS.find((p) => p.id === "daily_essentials")!;
    const checked = essentialsPack.habits.filter((h) => selectedLower.has(h.toLowerCase()));

    // 3 out of 4 habits checked
    expect(checked).toEqual(["Drink water", "Breakfast", "Lunch"]);
    expect(checked.length).toBe(3);
    expect(checked.length === essentialsPack.habits.length).toBe(false);

    // Add Dinner
    const allEssentials = [...selected, "Dinner"];
    const allEssentialsLower = new Set(allEssentials.map((s) => s.toLowerCase()));
    const allChecked = essentialsPack.habits.filter((h) => allEssentialsLower.has(h.toLowerCase()));
    expect(allChecked.length === essentialsPack.habits.length).toBe(true);
  });

  it("resets draft state completely when resetDraft is called", () => {
    useSetupStore.getState().setWakeTime("08:00 AM");
    useSetupStore.getState().setSelectedTasks(["Drink water", "Meditate"]);
    useSetupStore.getState().setRoutines([
      { id: "1", task: "Drink water", time: "08:15 AM", duration: 15 },
    ]);

    useSetupStore.getState().resetDraft();

    const state = useSetupStore.getState();
    expect(state.wakeTime).toBe("07:00 AM");
    expect(state.sleepTime).toBe("10:30 PM");
    expect(state.selectedTasks).toEqual([]);
    expect(state.routines).toEqual([]);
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
