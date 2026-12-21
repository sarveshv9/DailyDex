import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { ROUTINE_STORAGE_KEY, SETUP_STORAGE_KEY } from "../constants/storageKeys";
import type { ActivityTemplate } from "../components/setup/stepPick/types";
import { createEmptyDraft, SetupDraft } from "../utils/setupDraft";

export const SETUP_DRAFT_STORAGE_KEY = "zen_setup_draft_v2";

interface SetupState {
  isSetupComplete: boolean | null;
  setIsSetupComplete: (complete: boolean) => void;
  checkSetup: () => Promise<boolean>;

  draft: SetupDraft;
  setDraft: (updater: SetupDraft | ((prev: SetupDraft) => SetupDraft)) => void;
  loadPersistedDraft: () => Promise<SetupDraft | null>;
  clearPersistedDraft: () => Promise<void>;

  customActivities: ActivityTemplate[];
  addCustomActivity: (activity: ActivityTemplate) => void;
  resetDraft: () => void;
}

function persistDraftAsync(draft: SetupDraft) {
  AsyncStorage.setItem(SETUP_DRAFT_STORAGE_KEY, JSON.stringify(draft)).catch((err) => {
    console.warn("Failed to persist setup draft:", err);
  });
}

export const useSetupStore = create<SetupState>((set) => ({
  isSetupComplete: null,
  setIsSetupComplete: (complete: boolean) => set({ isSetupComplete: complete }),
  checkSetup: async () => {
    try {
      const setup = await AsyncStorage.getItem(SETUP_STORAGE_KEY);
      const routines = await AsyncStorage.getItem(ROUTINE_STORAGE_KEY);
      const isComplete = setup === "true" || Boolean(routines && routines !== "[]");
      set({ isSetupComplete: isComplete });
      return isComplete;
    } catch {
      set({ isSetupComplete: false });
      return false;
    }
  },

  draft: createEmptyDraft(),
  setDraft: (updater) =>
    set((state) => {
      const next = typeof updater === "function" ? updater(state.draft) : updater;
      persistDraftAsync(next);
      return { draft: next };
    }),
  loadPersistedDraft: async () => {
    try {
      const raw = await AsyncStorage.getItem(SETUP_DRAFT_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as SetupDraft;
      if (parsed && parsed.dayProfile && Array.isArray(parsed.activities)) {
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  },
  clearPersistedDraft: async () => {
    try {
      await AsyncStorage.removeItem(SETUP_DRAFT_STORAGE_KEY);
    } catch {}
    set({ draft: createEmptyDraft() });
  },

  customActivities: [],
  addCustomActivity: (activity: ActivityTemplate) =>
    set((state) => ({
      customActivities: [...state.customActivities, activity],
    })),
  resetDraft: () => {
    AsyncStorage.removeItem(SETUP_DRAFT_STORAGE_KEY).catch(() => {});
    set({
      draft: createEmptyDraft(),
      customActivities: [],
    });
  },
}));
